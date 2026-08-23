-- 0001_schema.sql
create extension if not exists "pgcrypto";

-- ── Tenancy ──────────────────────────────────────────────────────────────

create table restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  logo_url text,
  brand_primary_color text,
  brand_accent_color text,
  whatsapp_number text not null,
  subscription_status text not null default 'active'
);

create table branches (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  name text not null,
  slug text not null,
  address text not null,
  phone text not null,
  is_active boolean not null default true,
  unique (restaurant_id, slug)
);

-- ── Menu (restaurant-scoped; shared across a restaurant's branches) ───────

create table menu_categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  name text not null,
  sort_order int not null default 0,
  is_active boolean not null default true
);

create table menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  category_id uuid not null references menu_categories(id) on delete cascade,
  name text not null,
  description text not null default '',
  price numeric(10,2) not null,
  image_url text,
  is_available boolean not null default true,
  advance_order_days int not null default 0,
  sort_order int not null default 0
);

create table menu_option_groups (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  menu_item_id uuid not null references menu_items(id) on delete cascade,
  name text not null,
  selection_type text not null check (selection_type in ('single','multi')),
  is_required boolean not null default false,
  sort_order int not null default 0
);

create table menu_options (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  option_group_id uuid not null references menu_option_groups(id) on delete cascade,
  label text not null,
  price_delta numeric(10,2) not null default 0,
  sort_order int not null default 0
);

-- Which restaurant-wide menu items are orderable at a given branch.
-- A menu item is available at a branch unless a row here says otherwise —
-- no row means available (see resolveAvailableItems in src/lib/ordering/availability.ts).
create table branch_item_availability (
  branch_id uuid not null references branches(id) on delete cascade,
  menu_item_id uuid not null references menu_items(id) on delete cascade,
  is_available boolean not null default false,
  primary key (branch_id, menu_item_id)
);

-- Tenant-consistency FKs: these menu tables' FKs (category_id, menu_item_id,
-- option_group_id) are independent of each row's own restaurant_id, and RLS
-- only checks a row's own restaurant_id — so without these, an admin for
-- restaurant A could file a row under restaurant B's parent (RLS and the
-- plain FK would both pass), silently mixing tenants' data and exposing it
-- to the wrong restaurant's cascade deletes. Tying restaurant_id through the
-- FK closes that off.
alter table menu_categories add unique (restaurant_id, id);
alter table menu_items add constraint menu_items_category_same_restaurant
  foreign key (restaurant_id, category_id)
  references menu_categories (restaurant_id, id) on delete cascade;

alter table menu_items add unique (restaurant_id, id);
alter table menu_option_groups add constraint menu_option_groups_item_same_restaurant
  foreign key (restaurant_id, menu_item_id)
  references menu_items (restaurant_id, id) on delete cascade;

alter table menu_option_groups add unique (restaurant_id, id);
alter table menu_options add constraint menu_options_group_same_restaurant
  foreign key (restaurant_id, option_group_id)
  references menu_option_groups (restaurant_id, id) on delete cascade;

-- ── Branch operations ──────────────────────────────────────────────────────

create table business_hours (
  branch_id uuid not null references branches(id) on delete cascade,
  day_of_week int not null check (day_of_week between 0 and 6),
  open_time time,
  close_time time,
  is_open boolean not null default false,
  primary key (branch_id, day_of_week)
);

create table date_overrides (
  branch_id uuid not null references branches(id) on delete cascade,
  date date not null,
  is_closed boolean not null default true,
  open_time time,
  close_time time,
  note text,
  primary key (branch_id, date)
);

-- business_name/phone/whatsapp_number/address were dropped from here — that
-- identity data now lives on restaurants (name, whatsapp_number) and
-- branches (address, phone), which didn't exist when this table's original
-- single-tenant shape was designed.
create table business_settings (
  branch_id uuid primary key references branches(id) on delete cascade,
  slot_duration_minutes int not null default 15,
  max_orders_per_slot int not null default 4,
  order_prefix text not null unique,
  order_number_next int not null default 1001,
  accepting_orders boolean not null default true
);

-- ── Orders ──────────────────────────────────────────────────────────────

create table orders (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id),
  order_number text not null unique,
  customer_name text not null,
  customer_phone text not null,
  collection_date date not null,
  collection_time time not null,
  status text not null default 'received'
    check (status in ('received','accepted','preparing','ready','collected','rejected','cancelled')),
  notes text not null default '',
  subtotal numeric(10,2) not null,
  total numeric(10,2) not null,
  payment_method text not null default 'pay_on_collection',
  created_at timestamptz not null default now()
);
create index orders_branch_collection_idx on orders (branch_id, collection_date, collection_time);
create index orders_phone_idx on orders (customer_phone);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  menu_item_id uuid references menu_items(id) on delete set null,
  item_name text not null,
  unit_price numeric(10,2) not null,
  quantity int not null check (quantity > 0),
  line_total numeric(10,2) not null
);

create table order_item_options (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references order_items(id) on delete cascade,
  group_name text not null,
  option_label text not null,
  price_delta numeric(10,2) not null default 0
);

create table order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  status text not null,
  changed_at timestamptz not null default now(),
  changed_by text
);

-- ── Admins ──────────────────────────────────────────────────────────────

-- restaurant_id is null for a platform admin (sees/manages everything).
-- A restaurant_owner's restaurant_id grants access to all branches under
-- that restaurant — no separate per-branch staff account in this phase.
create table admins (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  restaurant_id uuid references restaurants(id) on delete cascade,
  role text not null default 'restaurant_owner' check (role in ('platform_admin','restaurant_owner'))
);

-- ── RLS ─────────────────────────────────────────────────────────────────

alter table restaurants enable row level security;
alter table branches enable row level security;
alter table menu_categories enable row level security;
alter table menu_items enable row level security;
alter table menu_option_groups enable row level security;
alter table menu_options enable row level security;
alter table branch_item_availability enable row level security;
alter table business_hours enable row level security;
alter table date_overrides enable row level security;
alter table business_settings enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table order_item_options enable row level security;
alter table order_status_history enable row level security;
alter table admins enable row level security;

-- True if the current user is a platform admin, or a restaurant_owner whose
-- restaurant_id matches target_restaurant_id. security definer so it can be
-- called from policies on tables an ordinary user can't read admins from
-- directly, without opening admins itself up further than the policy below does.
create or replace function is_admin_for_restaurant(target_restaurant_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from admins
    where admins.id = auth.uid()
      and (admins.role = 'platform_admin' or admins.restaurant_id = target_restaurant_id)
  )
$$;

-- Separate from is_admin_for_restaurant so the "admins read own scope"
-- policy below doesn't have to reference admins recursively from within its
-- own policy predicate — SECURITY DEFINER here means this runs outside RLS.
create or replace function is_platform_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (select 1 from admins where admins.id = auth.uid() and admins.role = 'platform_admin')
$$;

-- Public reads. Same shape as Braai Joint's original policies — restaurant_id
-- is just a column the client filters its query by, not an RLS concern, so
-- these stay exactly as unscoped as they were pre-multi-tenant.
create policy "public read active categories" on menu_categories
  for select using (is_active = true);
create policy "public read available items" on menu_items
  for select using (is_available = true);
create policy "public read option groups" on menu_option_groups
  for select using (true);
create policy "public read options" on menu_options
  for select using (true);
create policy "public read branch item availability" on branch_item_availability
  for select using (true);
create policy "public read active branches" on branches
  for select using (is_active = true);
create policy "public read hours" on business_hours
  for select using (true);
create policy "public read overrides" on date_overrides
  for select using (true);
create policy "public read settings" on business_settings
  for select using (true);

-- restaurants: the base table is admin-only (subscription_status etc. isn't
-- public); a view exposes just the branding/picker columns for anon reads,
-- per the design spec's "restaurants (public columns only, via a view)".
create policy "admins manage restaurants" on restaurants
  for all using (is_admin_for_restaurant(id));
create view restaurant_public as
  select id, name, slug, logo_url, brand_primary_color, brand_accent_color
  from restaurants;
grant select on restaurant_public to anon, authenticated;

-- Admin writes on restaurant-scoped tables: one extra clause vs. Braai
-- Joint's original "any admin" policies, applied consistently.
create policy "admins manage categories" on menu_categories
  for all using (is_admin_for_restaurant(restaurant_id));
create policy "admins manage items" on menu_items
  for all using (is_admin_for_restaurant(restaurant_id));
create policy "admins manage option groups" on menu_option_groups
  for all using (is_admin_for_restaurant(restaurant_id));
create policy "admins manage options" on menu_options
  for all using (is_admin_for_restaurant(restaurant_id));
create policy "admins manage branches" on branches
  for all using (is_admin_for_restaurant(restaurant_id));
create policy "admins manage branch item availability" on branch_item_availability
  for all using (exists (select 1 from branches b where b.id = branch_id and is_admin_for_restaurant(b.restaurant_id)));

-- Admin writes on branch-scoped tables: join through branches to reach
-- restaurant_id, as the design spec's Access Model section describes.
create policy "admins manage hours" on business_hours
  for all using (exists (select 1 from branches b where b.id = branch_id and is_admin_for_restaurant(b.restaurant_id)));
create policy "admins manage overrides" on date_overrides
  for all using (exists (select 1 from branches b where b.id = branch_id and is_admin_for_restaurant(b.restaurant_id)));
create policy "admins manage settings" on business_settings
  for all using (exists (select 1 from branches b where b.id = branch_id and is_admin_for_restaurant(b.restaurant_id)));
create policy "admins manage orders" on orders
  for all using (exists (select 1 from branches b where b.id = branch_id and is_admin_for_restaurant(b.restaurant_id)));
create policy "admins manage order_items" on order_items
  for all using (exists (select 1 from orders o join branches b on b.id = o.branch_id where o.id = order_id and is_admin_for_restaurant(b.restaurant_id)));
create policy "admins manage order_item_options" on order_item_options
  for all using (exists (select 1 from order_items oi join orders o on o.id = oi.order_id join branches b on b.id = o.branch_id where oi.id = order_item_id and is_admin_for_restaurant(b.restaurant_id)));
create policy "admins manage order_status_history" on order_status_history
  for all using (exists (select 1 from orders o join branches b on b.id = o.branch_id where o.id = order_id and is_admin_for_restaurant(b.restaurant_id)));
-- No anon policies on orders/order_items/order_item_options/order_status_history:
-- customer-facing create/read goes through service-role Route Handlers only.

-- admins: you can always read your own row; platform admins can read everyone's.
-- (Braai Joint's original policy let any admin read every admin row — a
-- cross-tenant leak once a second restaurant owner exists — this tightens it.)
create policy "admins read own scope" on admins
  for select using (id = auth.uid() or is_platform_admin());

-- Storage bucket for menu item images (public read, admin write). Unchanged
-- from Braai Joint — scoping uploads per restaurant isn't in this phase's
-- scope (see the design spec's Out of Scope section).
insert into storage.buckets (id, name, public) values ('menu-images', 'menu-images', true)
  on conflict (id) do nothing;
create policy "public read menu images" on storage.objects
  for select using (bucket_id = 'menu-images');
create policy "admins write menu images" on storage.objects
  for all using (bucket_id = 'menu-images' and exists (select 1 from admins where admins.id = auth.uid()));
