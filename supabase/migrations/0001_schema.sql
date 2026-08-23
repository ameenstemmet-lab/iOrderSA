-- 0001_schema.sql
create extension if not exists "pgcrypto";

create table menu_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort_order int not null default 0,
  is_active boolean not null default true
);

create table menu_items (
  id uuid primary key default gen_random_uuid(),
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
  menu_item_id uuid not null references menu_items(id) on delete cascade,
  name text not null,
  selection_type text not null check (selection_type in ('single','multi')),
  is_required boolean not null default false,
  sort_order int not null default 0
);

create table menu_options (
  id uuid primary key default gen_random_uuid(),
  option_group_id uuid not null references menu_option_groups(id) on delete cascade,
  label text not null,
  price_delta numeric(10,2) not null default 0,
  sort_order int not null default 0
);

create table business_hours (
  day_of_week int primary key check (day_of_week between 0 and 6),
  open_time time,
  close_time time,
  is_open boolean not null default false
);

create table date_overrides (
  date date primary key,
  is_closed boolean not null default true,
  open_time time,
  close_time time,
  note text
);

create table business_settings (
  id boolean primary key default true check (id),
  business_name text not null default 'The Braai Joint',
  phone text not null default '065 216 8747',
  whatsapp_number text not null default '065 216 8747',
  address text not null default 'Kenwyn, Cape Town',
  slot_duration_minutes int not null default 15,
  max_orders_per_slot int not null default 4,
  order_prefix text not null default 'BJ',
  order_number_next int not null default 1001,
  accepting_orders boolean not null default true
);
insert into business_settings (id) values (true);

create table orders (
  id uuid primary key default gen_random_uuid(),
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
create index orders_collection_idx on orders (collection_date, collection_time);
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

create table admins (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null
);

-- RLS
alter table menu_categories enable row level security;
alter table menu_items enable row level security;
alter table menu_option_groups enable row level security;
alter table menu_options enable row level security;
alter table business_hours enable row level security;
alter table date_overrides enable row level security;
alter table business_settings enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table order_item_options enable row level security;
alter table order_status_history enable row level security;
alter table admins enable row level security;

create policy "public read active categories" on menu_categories
  for select using (is_active = true);
create policy "public read available items" on menu_items
  for select using (is_available = true);
create policy "public read option groups" on menu_option_groups
  for select using (true);
create policy "public read options" on menu_options
  for select using (true);
create policy "public read hours" on business_hours
  for select using (true);
create policy "public read overrides" on date_overrides
  for select using (true);
create policy "public read settings" on business_settings
  for select using (true);

create policy "admins manage categories" on menu_categories
  for all using (exists (select 1 from admins where admins.id = auth.uid()));
create policy "admins manage items" on menu_items
  for all using (exists (select 1 from admins where admins.id = auth.uid()));
create policy "admins manage option groups" on menu_option_groups
  for all using (exists (select 1 from admins where admins.id = auth.uid()));
create policy "admins manage options" on menu_options
  for all using (exists (select 1 from admins where admins.id = auth.uid()));
create policy "admins manage hours" on business_hours
  for all using (exists (select 1 from admins where admins.id = auth.uid()));
create policy "admins manage overrides" on date_overrides
  for all using (exists (select 1 from admins where admins.id = auth.uid()));
create policy "admins manage settings" on business_settings
  for all using (exists (select 1 from admins where admins.id = auth.uid()));
create policy "admins read admins" on admins
  for select using (exists (select 1 from admins a2 where a2.id = auth.uid()));

create policy "admins manage orders" on orders
  for all using (exists (select 1 from admins where admins.id = auth.uid()));
create policy "admins manage order_items" on order_items
  for all using (exists (select 1 from admins where admins.id = auth.uid()));
create policy "admins manage order_item_options" on order_item_options
  for all using (exists (select 1 from admins where admins.id = auth.uid()));
create policy "admins manage order_status_history" on order_status_history
  for all using (exists (select 1 from admins where admins.id = auth.uid()));
-- No anon policies on orders/order_items/order_item_options/order_status_history:
-- customer-facing create/read goes through service-role Route Handlers only.

-- Storage bucket for menu item images (public read, admin write)
insert into storage.buckets (id, name, public) values ('menu-images', 'menu-images', true)
  on conflict (id) do nothing;
create policy "public read menu images" on storage.objects
  for select using (bucket_id = 'menu-images');
create policy "admins write menu images" on storage.objects
  for all using (bucket_id = 'menu-images' and exists (select 1 from admins where admins.id = auth.uid()));
