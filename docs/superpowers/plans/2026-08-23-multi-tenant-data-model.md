# Multi-Tenant Data Model Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the schema, types, and seed data as the multi-tenant foundation (restaurants + branches) described in the Phase 1 design spec, for both real launch tenants — The Braai Joint (1 branch) and Pizza on Taurus (2 branches) — without breaking the currently-working single-tenant preview (`MOCK_MODE`) app.

**Architecture:** This is the first of three sequential plans implementing the Phase 1 design spec:
1. **This plan** — data model, types, RLS, seed data for both real tenants. The app keeps behaving exactly as it does today (Braai Joint only, `MOCK_MODE` preview); nothing customer- or admin-facing changes yet.
2. **Next plan** (not yet written) — customer-facing multi-tenant routing: `/[restaurant-slug]/[branch-slug]/...`, branch picker, and wiring Pizza on Taurus's menu (seeded here in SQL) into the live mock store so it becomes actually orderable in preview.
3. **Final plan** (not yet written) — admin multi-tenant routing, RLS-backed auth checks, branch switcher.

Splitting this way means each plan ends in something concrete and verifiable, rather than one enormous plan spanning schema-to-UI. This plan deliberately does **not** touch any route or page — it only touches files under `supabase/`, `src/lib/supabase/`, `src/lib/ordering/`, and `src/lib/mock/` (plus two small, unavoidable admin-form edits forced by a schema field removal — see Task 6).

**Tech Stack:** Next.js 16 (App Router), TypeScript, Supabase (Postgres + Auth + Storage), Vitest.

**Spec:** `docs/superpowers/specs/2026-08-23-multi-tenant-core-design.md`

## Global Constraints

- Branch, not restaurant, is the true "one kitchen, one queue" unit — hours, orders, and settings all belong to a branch (spec: Data Model).
- `orders` and everything under it: RLS enabled, no anon policies at all — reachable only via service-role server routes (spec: Access Model).
- RLS policies check "is this user a platform admin, OR a restaurant owner whose `restaurant_id` matches this row's restaurant" (spec: Access Model).
- No live Supabase project is available in this environment (confirmed in `README.md`) — SQL changes are verified by careful review, not by running them; `MOCK_MODE` (the file-backed mock store) is what actually gets exercised by `npm run dev`/`npm test` here, and must keep working throughout.
- This is greenfield: `supabase/migrations/0001_schema.sql` has never run against a real project (per the design spec, iOrderSA is a fresh start copied from the Braai Joint codebase). It is rewritten in place rather than layered with a second migration — there's no deployed schema to preserve compatibility with.

---

## File Structure

| File | Change |
|---|---|
| `supabase/migrations/0001_schema.sql` | Rewritten: `restaurants`, `branches`, `branch_item_availability` tables; `restaurant_id`/`branch_id` scoping added to existing tables; RLS policies updated to the restaurant/branch-aware pattern. |
| `supabase/seed.sql` | Rewritten: seeds both real launch tenants — The Braai Joint (Kenwyn) and Pizza on Taurus (Surrey Estate + Lansdowne) — with their real menus. |
| `src/lib/supabase/types.ts` | New `RestaurantRow`, `BranchRow`, `BranchItemAvailabilityRow`, `AdminRow` types; existing Row types gain the new scoping columns. |
| `src/lib/ordering/availability.ts` | New. Pure function resolving which menu items are orderable at a given branch. |
| `test/ordering/availability.test.ts` | New. TDD coverage for the above. |
| `src/lib/mock/store.ts` | `buildInitialStore()` re-tagged with real restaurant/branch IDs for The Braai Joint; new `restaurants`, `branches`, `branchItemAvailability`, `admins` arrays added to `MockStore`. |
| `src/lib/mock/persistence.ts` | Temp-file name bumped so a stale single-tenant-shaped cache file can't collide with the new store shape. |
| `src/lib/mock/repo.ts` | `mockCreateOrder` and `mockCreateMenuItem` gain required tenant-id fields; new `mockGetPrimaryRestaurant()` helper. |
| `src/app/api/orders/route.ts` | Pass `branch_id` through to order creation (mock and real). |
| `src/app/api/admin/menu/items/route.ts` | Pass `restaurant_id` through to item creation (mock and real). |
| `src/app/admin/settings/SettingsForm.tsx` | Drop the "WhatsApp Number" and "Address" fields — those columns move to `restaurants`/`branches` and are no longer part of `business_settings` (see Task 6). |
| `src/app/api/admin/settings/route.ts`, `src/app/admin/hours/page.tsx`, `src/app/api/admin/hours/route.ts`, `src/app/admin/settings/page.tsx` | One-line `// TODO(multi-tenant)` comments marking the real-Supabase queries that need branch scoping once URL-based branch resolution exists (next plan) — unreachable in this dev environment today (`MOCK_MODE` is always on), so not fixed here. |

---

## Task 1: Rewrite the schema migration

**Files:**
- Modify: `supabase/migrations/0001_schema.sql`

**Interfaces:**
- Produces: the `restaurants`, `branches`, `branch_item_availability` tables and the `restaurant_id`/`branch_id` columns every later task depends on.

- [ ] **Step 1: Replace the file contents**

```sql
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
  order_prefix text not null,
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
```

- [ ] **Step 2: Manual review — no live Supabase project in this environment**

Re-read the file against the design spec's "Data Model" and "Access Model" sections and confirm every table/column named there exists with the right scoping. There's no automated way to verify SQL syntax against a real Postgres instance here (see Global Constraints); this is corrected the first time it's run against a real Supabase project, same as the rest of Braai Joint's schema was.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/0001_schema.sql
git commit -m "Rewrite schema for multi-tenant core (restaurants, branches, branch_item_availability)"
```

---

## Task 2: Seed both real launch tenants

**Files:**
- Modify: `supabase/seed.sql`
- Already present: `public/pizza-on-taurus-logo.jpg` (the real Pizza on Taurus logo — already added to this worktree's `public/` directory before this task was dispatched; just `git add` and commit it alongside `seed.sql`, don't recreate it).

**Interfaces:**
- Consumes: the schema from Task 1.
- Produces: two restaurants (`the-braai-joint`, `pizza-on-taurus`) with real branches, menus, hours, and settings — this is the real-Supabase content the next plan wires the mock store to match for Pizza on Taurus.

- [ ] **Step 1: Replace the file contents**

```sql
-- supabase/seed.sql

-- ── Restaurants & branches ─────────────────────────────────────────────

insert into restaurants (name, slug, whatsapp_number, brand_primary_color, brand_accent_color, logo_url) values
  ('The Braai Joint', 'the-braai-joint', '065 216 8747', '#7A1E1E', '#D4A017', null),
  ('Pizza on Taurus', 'pizza-on-taurus', '083 634 4245', '#B91C1C', '#F59E0B', '/pizza-on-taurus-logo.jpg')
on conflict (slug) do nothing;
-- The Braai Joint's logo_url is left null — no exported asset file for it
-- yet. Set it once one exists: update restaurants set logo_url = '<url>'
-- where slug = 'the-braai-joint';
--
-- Pizza on Taurus's points at public/pizza-on-taurus-logo.jpg (added in
-- Task 5 below) — a Next.js public-folder path, the same pattern the
-- current single-tenant app already uses for its own logo
-- (public/braaijointlogo.jpg, referenced directly from Header.tsx/Hero.tsx).
-- That's a real file path once this seed reaches a live Supabase project
-- serving from the same Next.js app; if a live project is ever pointed at
-- from elsewhere, re-host the file and update this URL to match.

insert into branches (restaurant_id, name, slug, address, phone)
select r.id, 'Kenwyn', 'kenwyn', 'Kenwyn, Cape Town', '065 216 8747'
from restaurants r where r.slug = 'the-braai-joint'
on conflict (restaurant_id, slug) do nothing;

insert into branches (restaurant_id, name, slug, address, phone)
select r.id, 'Surrey Estate', 'surrey-estate', '47 Comet Rd, Shop 2, Surrey Estate, Cape Town', '083 634 4245'
from restaurants r where r.slug = 'pizza-on-taurus'
on conflict (restaurant_id, slug) do nothing;

insert into branches (restaurant_id, name, slug, address, phone)
select r.id, 'Lansdowne', 'lansdowne', '644 Lansdowne Rd, Yorkshire Estate, Cape Town, 7780', '082 209 0830'
from restaurants r where r.slug = 'pizza-on-taurus'
on conflict (restaurant_id, slug) do nothing;

-- ── The Braai Joint: hours + settings (Kenwyn) ─────────────────────────

insert into business_hours (branch_id, day_of_week, open_time, close_time, is_open)
select b.id, v.day_of_week, v.open_time, v.close_time, v.is_open
from branches b
join restaurants r on r.id = b.restaurant_id and r.slug = 'the-braai-joint'
cross join (values
  (0, null::time, null::time, false),
  (1, null::time, null::time, false),
  (2, null::time, null::time, false),
  (3, null::time, null::time, false),
  (4, null::time, null::time, false),
  (5, '17:00'::time, '21:00'::time, true),
  (6, '13:00'::time, '20:00'::time, true)
) as v(day_of_week, open_time, close_time, is_open)
where b.slug = 'kenwyn'
on conflict (branch_id, day_of_week) do update set
  open_time = excluded.open_time, close_time = excluded.close_time, is_open = excluded.is_open;

insert into business_settings (branch_id, order_prefix)
select b.id, 'BJ'
from branches b
join restaurants r on r.id = b.restaurant_id and r.slug = 'the-braai-joint'
where b.slug = 'kenwyn'
on conflict (branch_id) do nothing;

-- ── The Braai Joint: menu (unchanged from the original single-tenant seed,
-- now scoped to its restaurant_id) ─────────────────────────────────────

insert into menu_categories (restaurant_id, name, sort_order)
select r.id, v.name, v.sort_order
from restaurants r
cross join (values
  ('Snoek',1), ('Tikka Chicken',2), ('Chicken Bhotr',3),
  ('Wings',4), ('Boerewors Rolls',5), ('Sandwiches',6), ('Extras',7)
) as v(name, sort_order)
where r.slug = 'the-braai-joint';

insert into menu_items (restaurant_id, category_id, name, description, price, advance_order_days, sort_order)
select r.id, c.id, 'Half Snoek', 'Flame-grilled half snoek.', 235, 2, 1
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Snoek'
where r.slug = 'the-braai-joint';
insert into menu_items (restaurant_id, category_id, name, description, price, advance_order_days, sort_order)
select r.id, c.id, 'Whole Snoek', 'Flame-grilled whole snoek.', 340, 2, 2
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Snoek'
where r.slug = 'the-braai-joint';
insert into menu_items (restaurant_id, category_id, name, description, price, advance_order_days, sort_order)
select r.id, c.id, 'Snoek Combo 1', '1 Half Snoek, 1 French Garlic Loaf, 1 Pasta OR Greek Salad, 1 Mini Garlic Potatoes, 1 Blatjang Sauce.', 350, 2, 3
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Snoek'
where r.slug = 'the-braai-joint';
insert into menu_items (restaurant_id, category_id, name, description, price, advance_order_days, sort_order)
select r.id, c.id, 'Snoek Combo 2', '1 Whole Snoek, 2 French Garlic Loaves, 2 Pasta OR Greek Salads, 2 Mini Garlic Potatoes, 2 Blatjang Sauces.', 550, 2, 4
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Snoek'
where r.slug = 'the-braai-joint';

insert into menu_option_groups (restaurant_id, menu_item_id, name, selection_type, is_required, sort_order)
select r.id, i.id, 'Spice Level', 'single', true, 1
from restaurants r
join menu_items i on i.restaurant_id = r.id and i.name in ('Half Snoek', 'Whole Snoek')
where r.slug = 'the-braai-joint';
insert into menu_options (restaurant_id, option_group_id, label, sort_order)
select r.id, g.id, opt.label, opt.sort_order
from restaurants r
join menu_option_groups g on g.restaurant_id = r.id
join menu_items i on i.id = g.menu_item_id and i.name in ('Half Snoek','Whole Snoek')
cross join (values ('Mild',1), ('Hot',2)) as opt(label, sort_order)
where r.slug = 'the-braai-joint';

insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, 'Quarter Chicken Only + Garlic Naan', 'Leg or breast, mild or hot. Served with salad.', 70, 1
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Tikka Chicken'
where r.slug = 'the-braai-joint';
insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, 'Quarter Chicken and Chips + Naan', 'Leg or breast, mild or hot. Served with salad.', 80, 2
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Tikka Chicken'
where r.slug = 'the-braai-joint';
insert into menu_option_groups (restaurant_id, menu_item_id, name, selection_type, is_required, sort_order)
select r.id, i.id, 'Cut', 'single', true, 1
from restaurants r join menu_items i on i.restaurant_id = r.id
join menu_categories c on c.id = i.category_id and c.name = 'Tikka Chicken'
where r.slug = 'the-braai-joint';
insert into menu_options (restaurant_id, option_group_id, label, sort_order)
select r.id, g.id, opt.label, opt.sort_order
from restaurants r
join menu_option_groups g on g.restaurant_id = r.id and g.name = 'Cut'
join menu_items i on i.id = g.menu_item_id
join menu_categories c on c.id = i.category_id and c.name = 'Tikka Chicken'
cross join (values ('Leg',1), ('Breast',2)) as opt(label, sort_order)
where r.slug = 'the-braai-joint';
insert into menu_option_groups (restaurant_id, menu_item_id, name, selection_type, is_required, sort_order)
select r.id, i.id, 'Spice Level', 'single', true, 2
from restaurants r join menu_items i on i.restaurant_id = r.id
join menu_categories c on c.id = i.category_id and c.name = 'Tikka Chicken'
where r.slug = 'the-braai-joint';
insert into menu_options (restaurant_id, option_group_id, label, sort_order)
select r.id, g.id, opt.label, opt.sort_order
from restaurants r
join menu_option_groups g on g.restaurant_id = r.id and g.name = 'Spice Level'
join menu_items i on i.id = g.menu_item_id
join menu_categories c on c.id = i.category_id and c.name = 'Tikka Chicken'
cross join (values ('Mild',1), ('Hot',2)) as opt(label, sort_order)
where r.slug = 'the-braai-joint';

insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, 'Chicken Skewers with Salad + Naan', 'Chicken cubes.', 70, 1
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Chicken Bhotr'
where r.slug = 'the-braai-joint';
insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, 'Chicken Skewers with Chips + Naan', 'Chicken cubes.', 85, 2
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Chicken Bhotr'
where r.slug = 'the-braai-joint';

insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, '6 Wings + 1 Ranch Dip', 'Choose your basting sauce.', 50, 1
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Wings'
where r.slug = 'the-braai-joint';
insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, '12 Wings + 2 Ranch Dips', 'Choose your basting sauce.', 100, 2
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Wings'
where r.slug = 'the-braai-joint';
insert into menu_option_groups (restaurant_id, menu_item_id, name, selection_type, is_required, sort_order)
select r.id, i.id, 'Basting Sauce', 'single', true, 1
from restaurants r join menu_items i on i.restaurant_id = r.id
join menu_categories c on c.id = i.category_id and c.name = 'Wings'
where r.slug = 'the-braai-joint';
insert into menu_options (restaurant_id, option_group_id, label, sort_order)
select r.id, g.id, opt.label, opt.sort_order
from restaurants r
join menu_option_groups g on g.restaurant_id = r.id and g.name = 'Basting Sauce'
join menu_items i on i.id = g.menu_item_id
join menu_categories c on c.id = i.category_id and c.name = 'Wings'
cross join (values ('Tangy Sticky BBQ',1), ('Chilli Lemon',2)) as opt(label, sort_order)
where r.slug = 'the-braai-joint';

insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, 'Boerewors Roll', '', 30, 1
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Boerewors Rolls'
where r.slug = 'the-braai-joint';
insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, 'Boerewors Roll and Chips', '', 45, 2
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Boerewors Rolls'
where r.slug = 'the-braai-joint';
insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, 'Chip Roll', '', 25, 3
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Boerewors Rolls'
where r.slug = 'the-braai-joint';
insert into menu_option_groups (restaurant_id, menu_item_id, name, selection_type, is_required, sort_order)
select r.id, i.id, 'Caramelised Onions', 'single', false, 1
from restaurants r join menu_items i on i.restaurant_id = r.id
join menu_categories c on c.id = i.category_id and c.name = 'Boerewors Rolls'
where r.slug = 'the-braai-joint';
insert into menu_options (restaurant_id, option_group_id, label, sort_order)
select r.id, g.id, opt.label, opt.sort_order
from restaurants r
join menu_option_groups g on g.restaurant_id = r.id and g.name = 'Caramelised Onions'
join menu_items i on i.id = g.menu_item_id
join menu_categories c on c.id = i.category_id and c.name = 'Boerewors Rolls'
cross join (values ('Add Caramelised Onions',1)) as opt(label, sort_order)
where r.slug = 'the-braai-joint';
insert into menu_option_groups (restaurant_id, menu_item_id, name, selection_type, is_required, sort_order)
select r.id, i.id, 'Sauce', 'single', false, 2
from restaurants r join menu_items i on i.restaurant_id = r.id
join menu_categories c on c.id = i.category_id and c.name = 'Boerewors Rolls'
where r.slug = 'the-braai-joint';
insert into menu_options (restaurant_id, option_group_id, label, sort_order)
select r.id, g.id, opt.label, opt.sort_order
from restaurants r
join menu_option_groups g on g.restaurant_id = r.id and g.name = 'Sauce'
join menu_items i on i.id = g.menu_item_id
join menu_categories c on c.id = i.category_id and c.name = 'Boerewors Rolls'
cross join (values ('Chilli',1), ('Tikka Sauce',2), ('Mustard',3), ('Daniya Chilli',4), ('Tomato',5)) as opt(label, sort_order)
where r.slug = 'the-braai-joint';

insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, v.name, '', v.price, v.sort_order
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Sandwiches'
cross join (values
  ('Masala Steak Sandwich (Without Egg)', 80, 1),
  ('Masala Steak Sandwich (With Egg)', 85, 2)
) as v(name, price, sort_order)
where r.slug = 'the-braai-joint';

insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, v.name, '', v.price, v.sort_order
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Extras'
cross join (values
  ('Pasta Salad', 40, 1),
  ('Greek Salad', 50, 2),
  ('Mini Garlic Potatoes', 40, 3),
  ('Blatjang Sauce', 20, 4),
  ('French Garlic Loaf', 30, 5),
  ('Extra Garlic Naan', 15, 6)
) as v(name, price, sort_order)
where r.slug = 'the-braai-joint';

-- ── Pizza on Taurus: hours + settings (both branches) ──────────────────
-- Real trading hours weren't in the source flyers — seeded as open daily
-- lunch-through-dinner; correct via the admin Hours page (or SQL) once known.

insert into business_hours (branch_id, day_of_week, open_time, close_time, is_open)
select b.id, v.day_of_week, '11:00'::time, '21:00'::time, true
from branches b
join restaurants r on r.id = b.restaurant_id and r.slug = 'pizza-on-taurus'
cross join (values (0),(1),(2),(3),(4),(5),(6)) as v(day_of_week)
on conflict (branch_id, day_of_week) do update set
  open_time = excluded.open_time, close_time = excluded.close_time, is_open = excluded.is_open;

insert into business_settings (branch_id, order_prefix)
select b.id, case b.slug when 'surrey-estate' then 'PZ-SE' else 'PZ-LD' end
from branches b
join restaurants r on r.id = b.restaurant_id and r.slug = 'pizza-on-taurus'
on conflict (branch_id) do nothing;

-- ── Pizza on Taurus: menu ───────────────────────────────────────────────
-- Sourced from the "Pizza on Taurus" menu flyers (shared across both
-- stores). Grills (ribs/wings) and the time-boxed flyer combo specials
-- (burger special, rib box, pizza promo, classic deal, gatsby deal) are
-- intentionally not seeded here — their prices were illegible in the
-- source photos or they're promotional bundles, not permanent catalog
-- items. Add them later via SQL once confirmed.

insert into menu_categories (restaurant_id, name, sort_order)
select r.id, v.name, v.sort_order
from restaurants r
cross join (values
  ('Pizzas — Classics',1), ('Pizzas — Gourmet',2), ('Calzones',3), ('Burgers',4),
  ('Gatsby',5), ('Chip Rolls',6), ('Sandwiches',7), ('Hotdogs',8),
  ('Vienna Parcels',9), ('Russian Parcels',10), ('Chips Only',11), ('Kiddies Meal',12)
) as v(name, sort_order)
where r.slug = 'pizza-on-taurus';

-- Classics: each priced independently per size (not a fixed delta across
-- pizzas), so price = the Large price and the Size group's deltas bring it
-- down to Small/Medium — the same mechanism as an option price_delta, just
-- with per-item deltas instead of a shared one.
insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, v.name, '', v.large_price, v.sort_order
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Pizzas — Classics'
cross join (values
  ('Garlic Pita', 50, 1),
  ('Garlic & Cheese', 95, 2),
  ('Veg Supreme', 150, 3),
  ('Hot Stuff (Pineapple & Jalapeño)', 140, 4),
  ('Margarita & Cheese', 120, 5),
  ('Margarita (Pineapple & Mushroom)', 140, 6),
  ('Chilli Buster Supreme', 150, 7)
) as v(name, large_price, sort_order)
where r.slug = 'pizza-on-taurus';

insert into menu_option_groups (restaurant_id, menu_item_id, name, selection_type, is_required, sort_order)
select r.id, i.id, 'Size', 'single', true, 1
from restaurants r join menu_items i on i.restaurant_id = r.id
join menu_categories c on c.id = i.category_id and c.name = 'Pizzas — Classics'
where r.slug = 'pizza-on-taurus';

insert into menu_options (restaurant_id, option_group_id, label, price_delta, sort_order)
select g.restaurant_id, g.id, v.label, v.delta, v.sort_order
from menu_option_groups g
join menu_items i on i.id = g.menu_item_id
join menu_categories c on c.id = i.category_id and c.name = 'Pizzas — Classics'
join restaurants r on r.id = i.restaurant_id and r.slug = 'pizza-on-taurus'
join (values
  ('Garlic Pita','Small',-30,1), ('Garlic Pita','Medium',-20,2), ('Garlic Pita','Large',0,3),
  ('Garlic & Cheese','Small',-35,1), ('Garlic & Cheese','Medium',-15,2), ('Garlic & Cheese','Large',0,3),
  ('Veg Supreme','Small',-50,1), ('Veg Supreme','Medium',-30,2), ('Veg Supreme','Large',0,3),
  ('Hot Stuff (Pineapple & Jalapeño)','Small',-40,1), ('Hot Stuff (Pineapple & Jalapeño)','Medium',-30,2), ('Hot Stuff (Pineapple & Jalapeño)','Large',0,3),
  ('Margarita & Cheese','Small',-40,1), ('Margarita & Cheese','Medium',-20,2), ('Margarita & Cheese','Large',0,3),
  ('Margarita (Pineapple & Mushroom)','Small',-40,1), ('Margarita (Pineapple & Mushroom)','Medium',-20,2), ('Margarita (Pineapple & Mushroom)','Large',0,3),
  ('Chilli Buster Supreme','Small',-40,1), ('Chilli Buster Supreme','Medium',-20,2), ('Chilli Buster Supreme','Large',0,3)
) as v(item_name, label, delta, sort_order) on v.item_name = i.name
where g.name = 'Size';

-- Gourmet: includes red onion, green pepper & pepper dews; choose 1 free topping.
insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, v.name, 'Includes red onion, green pepper & pepper dews.', v.large_price, v.sort_order
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Pizzas — Gourmet'
cross join (values
  ('Sweet Chilli Chicken', 190, 1),
  ('BBQ Chicken', 190, 2),
  ('Peri Chicken & Jalapeño', 190, 3),
  ('BBQ Steak', 210, 4),
  ('Masala Steak & Coriander', 210, 5),
  ('Pepper Steak', 210, 6),
  ('Vienna & Salami', 160, 7),
  ('Chilli Salami & Cheese', 150, 8),
  ('Pepperoni & Cheese', 160, 9),
  ('Seafood & Coriander', 210, 10),
  ('Prawn & Mussel', 250, 11)
) as v(name, large_price, sort_order)
where r.slug = 'pizza-on-taurus';

insert into menu_option_groups (restaurant_id, menu_item_id, name, selection_type, is_required, sort_order)
select r.id, i.id, 'Size', 'single', true, 1
from restaurants r join menu_items i on i.restaurant_id = r.id
join menu_categories c on c.id = i.category_id and c.name = 'Pizzas — Gourmet'
where r.slug = 'pizza-on-taurus';

insert into menu_options (restaurant_id, option_group_id, label, price_delta, sort_order)
select g.restaurant_id, g.id, v.label, v.delta, v.sort_order
from menu_option_groups g
join menu_items i on i.id = g.menu_item_id
join menu_categories c on c.id = i.category_id and c.name = 'Pizzas — Gourmet'
join restaurants r on r.id = i.restaurant_id and r.slug = 'pizza-on-taurus'
join (values
  ('Sweet Chilli Chicken','Small',-70,1), ('Sweet Chilli Chicken','Medium',-40,2), ('Sweet Chilli Chicken','Large',0,3),
  ('BBQ Chicken','Small',-70,1), ('BBQ Chicken','Medium',-40,2), ('BBQ Chicken','Large',0,3),
  ('Peri Chicken & Jalapeño','Small',-70,1), ('Peri Chicken & Jalapeño','Medium',-40,2), ('Peri Chicken & Jalapeño','Large',0,3),
  ('BBQ Steak','Small',-50,1), ('BBQ Steak','Medium',-20,2), ('BBQ Steak','Large',0,3),
  ('Masala Steak & Coriander','Small',-50,1), ('Masala Steak & Coriander','Medium',-20,2), ('Masala Steak & Coriander','Large',0,3),
  ('Pepper Steak','Small',-50,1), ('Pepper Steak','Medium',-20,2), ('Pepper Steak','Large',0,3),
  ('Vienna & Salami','Small',-50,1), ('Vienna & Salami','Medium',-20,2), ('Vienna & Salami','Large',0,3),
  ('Chilli Salami & Cheese','Small',-40,1), ('Chilli Salami & Cheese','Medium',-20,2), ('Chilli Salami & Cheese','Large',0,3),
  ('Pepperoni & Cheese','Small',-50,1), ('Pepperoni & Cheese','Medium',-30,2), ('Pepperoni & Cheese','Large',0,3),
  ('Seafood & Coriander','Small',-50,1), ('Seafood & Coriander','Medium',-20,2), ('Seafood & Coriander','Large',0,3),
  ('Prawn & Mussel','Small',-60,1), ('Prawn & Mussel','Medium',-30,2), ('Prawn & Mussel','Large',0,3)
) as v(item_name, label, delta, sort_order) on v.item_name = i.name
where g.name = 'Size';

insert into menu_option_groups (restaurant_id, menu_item_id, name, selection_type, is_required, sort_order)
select r.id, i.id, 'Free Topping', 'single', true, 2
from restaurants r join menu_items i on i.restaurant_id = r.id
join menu_categories c on c.id = i.category_id and c.name = 'Pizzas — Gourmet'
where r.slug = 'pizza-on-taurus';
insert into menu_options (restaurant_id, option_group_id, label, sort_order)
select r.id, g.id, opt.label, opt.sort_order
from restaurants r
join menu_option_groups g on g.restaurant_id = r.id and g.name = 'Free Topping'
join menu_items i on i.id = g.menu_item_id
join menu_categories c on c.id = i.category_id and c.name = 'Pizzas — Gourmet'
cross join (values ('Mushroom',1), ('Pineapple',2), ('Feta',3)) as opt(label, sort_order)
where r.slug = 'pizza-on-taurus';

-- Calzones: includes red onion & green pepper. Medium/Large sizing, plus an
-- optional "Add Chips" extra shared uniformly across all three.
insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, v.name, 'Includes red onion & green pepper.', v.large_price, v.sort_order
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Calzones'
cross join (values
  ('Chicken Calzone (Sweet Chilli, Peri & BBQ)', 160, 1),
  ('Steak Calzone (Masala, Pepper Steak)', 160, 2),
  ('Veg Supreme Calzone', 150, 3)
) as v(name, large_price, sort_order)
where r.slug = 'pizza-on-taurus';

insert into menu_option_groups (restaurant_id, menu_item_id, name, selection_type, is_required, sort_order)
select r.id, i.id, 'Size', 'single', true, 1
from restaurants r join menu_items i on i.restaurant_id = r.id
join menu_categories c on c.id = i.category_id and c.name = 'Calzones'
where r.slug = 'pizza-on-taurus';
insert into menu_options (restaurant_id, option_group_id, label, price_delta, sort_order)
select r.id, g.id, opt.label, opt.delta, opt.sort_order
from restaurants r
join menu_option_groups g on g.restaurant_id = r.id and g.name = 'Size'
join menu_items i on i.id = g.menu_item_id
join menu_categories c on c.id = i.category_id and c.name = 'Calzones'
cross join (values ('Medium',-30,1), ('Large',0,2)) as opt(label, delta, sort_order)
where r.slug = 'pizza-on-taurus';

insert into menu_option_groups (restaurant_id, menu_item_id, name, selection_type, is_required, sort_order)
select r.id, i.id, 'Extras', 'single', false, 2
from restaurants r join menu_items i on i.restaurant_id = r.id
join menu_categories c on c.id = i.category_id and c.name = 'Calzones'
where r.slug = 'pizza-on-taurus';
insert into menu_options (restaurant_id, option_group_id, label, price_delta, sort_order)
select r.id, g.id, opt.label, opt.delta, opt.sort_order
from restaurants r
join menu_option_groups g on g.restaurant_id = r.id and g.name = 'Extras'
join menu_items i on i.id = g.menu_item_id
join menu_categories c on c.id = i.category_id and c.name = 'Calzones'
cross join (values ('Add Chips',20,1)) as opt(label, delta, sort_order)
where r.slug = 'pizza-on-taurus';

-- Burgers: includes chips & garnish. Patty count priced as separate items
-- (deltas aren't uniform enough across flavours to share one option group).
insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, v.name, 'Includes chips & garnish.', v.price, v.sort_order
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Burgers'
cross join (values
  ('Flame Grilled Chicken Burger (BBQ or Peri) — Single', 80, 1),
  ('Flame Grilled Chicken Burger (BBQ or Peri) — Double', 100, 2),
  ('Flame Grilled Chicken Burger (BBQ or Peri) — Triple', 120, 3),
  ('Flame Grilled Beef Burger (180g) — Single', 90, 4),
  ('Flame Grilled Beef Burger (180g) — Double', 110, 5),
  ('Flame Grilled Beef Burger (180g) — Triple', 130, 6),
  ('Tenderised Steak Burger — Single', 100, 7),
  ('Tenderised Steak Burger — Double', 120, 8),
  ('Crumbed Chicken Burger — Single', 80, 9),
  ('Crumbed Chicken Burger — Double', 100, 10)
) as v(name, price, sort_order)
where r.slug = 'pizza-on-taurus';

-- Gatsby: includes garnish.
insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, v.name, 'Includes garnish.', v.price, v.sort_order
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Gatsby'
cross join (values
  ('Chip Gatsby — Half', 40, 1), ('Chip Gatsby — Full', 70, 2), ('Chip Gatsby — Family House', 110, 3),
  ('Polony Gatsby — Half', 50, 4), ('Polony Gatsby — Full', 90, 5), ('Polony Gatsby — Family House', 140, 6),
  ('Vienna Gatsby — Half', 70, 7), ('Vienna Gatsby — Full', 130, 8), ('Vienna Gatsby — Family House', 175, 9),
  ('Vienna & Polony Gatsby — Half', 80, 10), ('Vienna & Polony Gatsby — Full', 150, 11), ('Vienna & Polony Gatsby — Family House', 190, 12),
  ('Cheese Russian Gatsby — Half', 85, 13), ('Cheese Russian Gatsby — Full', 160, 14), ('Cheese Russian Gatsby — Family House', 200, 15),
  ('Vienna, Polony & Russian Gatsby — Half', 90, 16), ('Vienna, Polony & Russian Gatsby — Full', 170, 17), ('Vienna, Polony & Russian Gatsby — Family House', 210, 18),
  ('Grilled Chicken Gatsby (BBQ or Peri) — Half', 95, 19), ('Grilled Chicken Gatsby (BBQ or Peri) — Full', 190, 20), ('Grilled Chicken Gatsby (BBQ or Peri) — Family House', 220, 21),
  ('Masala Steak Gatsby — Half', 110, 22), ('Masala Steak Gatsby — Full', 205, 23), ('Masala Steak Gatsby — Family House', 245, 24),
  ('Grilled Beef Gatsby — Half', 95, 25), ('Grilled Beef Gatsby — Full', 180, 26), ('Grilled Beef Gatsby — Family House', 225, 27)
) as v(name, price, sort_order)
where r.slug = 'pizza-on-taurus';

insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, v.name, '', v.price, v.sort_order
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Chip Rolls'
cross join (values
  ('Chip Roll', 25, 1), ('Polony Chip Roll', 30, 2), ('Vienna Chip Roll', 50, 3), ('Russian Chip Roll', 60, 4)
) as v(name, price, sort_order)
where r.slug = 'pizza-on-taurus';

insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, v.name, '', v.price, v.sort_order
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Sandwiches'
cross join (values
  ('Cheese & Tomato Sandwich', 30, 1),
  ('Polony & Chips Sandwich', 35, 2),
  ('Vienna & Chips Sandwich', 45, 3),
  ('Vienna, Polony & Chips Sandwich', 50, 4),
  ('Vienna Full House Sandwich', 55, 5),
  ('Grilled Chicken Sandwich', 65, 6),
  ('Chicken Full House Sandwich', 75, 7),
  ('Masala Steak Sandwich', 80, 8),
  ('Steak Full House Sandwich', 90, 9)
) as v(name, price, sort_order)
where r.slug = 'pizza-on-taurus';

insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, v.name, '', v.price, v.sort_order
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Hotdogs'
cross join (values
  ('Single Hotdog', 40, 1), ('Double Hotdog', 50, 2), ('Boerewors Roll', 30, 3), ('Boerewors Roll with Chips', 40, 4)
) as v(name, price, sort_order)
where r.slug = 'pizza-on-taurus';

insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, v.name, '', v.price, v.sort_order
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Vienna Parcels'
cross join (values
  ('Small Vienna Parcel — 4 Viennas & Chips', 75, 1),
  ('Medium Vienna Parcel — 6 Viennas & Chips', 115, 2),
  ('Large Vienna Parcel — 8 Viennas & Chips', 145, 3),
  ('Jumbo Vienna Parcel — 10 Viennas & Chips', 165, 4)
) as v(name, price, sort_order)
where r.slug = 'pizza-on-taurus';

insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, v.name, '', v.price, v.sort_order
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Russian Parcels'
cross join (values
  ('Small Russian Parcel — 2 Russians & Chips', 70, 1),
  ('Medium Russian Parcel — 4 Russians & Chips', 85, 2),
  ('Large Russian Parcel — 6 Russians & Chips', 105, 3),
  ('Jumbo Russian Parcel — 8 Russians & Chips', 125, 4)
) as v(name, price, sort_order)
where r.slug = 'pizza-on-taurus';

-- Vienna & Russian Parcels share one free multi-select Sauce group — the
-- deltas are uniformly R0 regardless of parcel size, so (unlike the pizza
-- Size groups above) one cross-joined options insert covers every item.
insert into menu_option_groups (restaurant_id, menu_item_id, name, selection_type, is_required, sort_order)
select r.id, i.id, 'Sauce', 'multi', false, 1
from restaurants r join menu_items i on i.restaurant_id = r.id
join menu_categories c on c.id = i.category_id and c.name in ('Vienna Parcels', 'Russian Parcels')
where r.slug = 'pizza-on-taurus';
insert into menu_options (restaurant_id, option_group_id, label, sort_order)
select r.id, g.id, opt.label, opt.sort_order
from restaurants r
join menu_option_groups g on g.restaurant_id = r.id and g.name = 'Sauce'
join menu_items i on i.id = g.menu_item_id
join menu_categories c on c.id = i.category_id and c.name in ('Vienna Parcels', 'Russian Parcels')
cross join (values
  ('Salt & Vinegar',1), ('Tomato',2), ('Dhanya Chilli',3), ('Chutney',4), ('Chilli',5), ('BBQ',6), ('Perinaise',7)
) as opt(label, sort_order)
where r.slug = 'pizza-on-taurus';

insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, v.name, '', v.price, v.sort_order
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Chips Only'
cross join (values
  ('Small Chips', 40, 1), ('Medium Chips', 50, 2), ('Large Chips', 60, 3), ('Extra Large Chips', 70, 4)
) as v(name, price, sort_order)
where r.slug = 'pizza-on-taurus';

insert into menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, v.name, 'Includes a juice.', v.price, v.sort_order
from restaurants r join menu_categories c on c.restaurant_id = r.id and c.name = 'Kiddies Meal'
cross join (values
  ('Grilled Chicken Burger & Chips (Kids)', 60, 1),
  ('Cheezy Pizza (Kids)', 60, 2),
  ('2 Viennas & Chips (Kids)', 50, 3),
  ('Chicken Nuggets & Chips (Kids)', 50, 4)
) as v(name, price, sort_order)
where r.slug = 'pizza-on-taurus';

-- Demo of branch_item_availability: Prawn & Mussel isn't stocked at
-- Lansdowne (seafood only kept at the Surrey Estate store). Proves the
-- "no row means available" default plus the per-branch exception path.
insert into branch_item_availability (branch_id, menu_item_id, is_available)
select b.id, i.id, false
from branches b
join restaurants r on r.id = b.restaurant_id and r.slug = 'pizza-on-taurus' and b.slug = 'lansdowne'
join menu_items i on i.restaurant_id = r.id and i.name = 'Prawn & Mussel'
on conflict (branch_id, menu_item_id) do update set is_available = excluded.is_available;
```

- [ ] **Step 2: Manual review**

Cross-check item counts against the source flyers: 7 Classics, 11 Gourmet, 3 Calzones, 10 Burgers, 27 Gatsby, 4 Chip Rolls, 9 Sandwiches, 4 Hotdogs, 4 Vienna Parcels, 4 Russian Parcels, 4 Chips Only, 4 Kiddies Meal = 91 Pizza on Taurus items, plus Braai Joint's unchanged 17. Confirm every `where r.slug = '...'` clause is present (a missing one silently seeds into every restaurant via the cross join).

- [ ] **Step 3: Commit**

```bash
git add supabase/seed.sql public/pizza-on-taurus-logo.jpg
git commit -m "Seed both real launch tenants: The Braai Joint and Pizza on Taurus"
```

---

## Task 3: Update Supabase row types

**Files:**
- Modify: `src/lib/supabase/types.ts`

**Interfaces:**
- Consumes: the schema from Task 1.
- Produces: `RestaurantRow`, `BranchRow`, `BranchItemAvailabilityRow`, `AdminRow` — used by Task 4 (mock store) and the next plan's route/page work.

- [ ] **Step 1: Replace the file contents**

```ts
export type RestaurantRow = {
  id: string
  name: string
  slug: string
  logo_url: string | null
  brand_primary_color: string | null
  brand_accent_color: string | null
  whatsapp_number: string
  subscription_status: string
}
export type BranchRow = {
  id: string
  restaurant_id: string
  name: string
  slug: string
  address: string
  phone: string
  is_active: boolean
}
export type MenuCategoryRow = { id: string; restaurant_id: string; name: string; sort_order: number; is_active: boolean }
export type MenuItemRow = {
  id: string
  restaurant_id: string
  category_id: string
  name: string
  description: string
  price: number
  image_url: string | null
  is_available: boolean
  advance_order_days: number
  sort_order: number
}
export type MenuOptionGroupRow = {
  id: string
  restaurant_id: string
  menu_item_id: string
  name: string
  selection_type: 'single' | 'multi'
  is_required: boolean
  sort_order: number
}
export type MenuOptionRow = { id: string; restaurant_id: string; option_group_id: string; label: string; price_delta: number; sort_order: number }
export type BranchItemAvailabilityRow = { branch_id: string; menu_item_id: string; is_available: boolean }
export type BusinessHoursRow = { branch_id: string; day_of_week: number; open_time: string | null; close_time: string | null; is_open: boolean }
export type DateOverrideRow = { branch_id: string; date: string; is_closed: boolean; open_time: string | null; close_time: string | null; note: string | null }
export type BusinessSettingsRow = {
  branch_id: string
  slot_duration_minutes: number
  max_orders_per_slot: number
  order_prefix: string
  order_number_next: number
  accepting_orders: boolean
}
export type OrderStatus = 'received' | 'accepted' | 'preparing' | 'ready' | 'collected' | 'rejected' | 'cancelled'
export type OrderRow = {
  id: string
  branch_id: string
  order_number: string
  customer_name: string
  customer_phone: string
  collection_date: string
  collection_time: string
  status: OrderStatus
  notes: string
  subtotal: number
  total: number
  payment_method: 'pay_on_collection'
  created_at: string
}
export type OrderItemRow = { id: string; order_id: string; menu_item_id: string | null; item_name: string; unit_price: number; quantity: number; line_total: number }
export type OrderItemOptionRow = { id: string; order_item_id: string; group_name: string; option_label: string; price_delta: number }
export type AdminRow = { id: string; display_name: string; restaurant_id: string | null; role: 'platform_admin' | 'restaurant_owner' }
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: FAILS at this point — `src/lib/mock/store.ts`, `src/lib/mock/repo.ts`, and `src/app/admin/settings/SettingsForm.tsx` all construct or consume the old shapes. This is expected; Tasks 5 and 6 fix them. Don't fix those errors from inside this task — just confirm the failures are exactly in those three files and nowhere else (i.e. this task didn't touch anything unexpected).

- [ ] **Step 3: Commit**

```bash
git add src/lib/supabase/types.ts
git commit -m "Add multi-tenant row types (Restaurant, Branch, BranchItemAvailability, Admin)"
```

---

## Task 4: Branch item availability resolution (TDD)

**Files:**
- Create: `src/lib/ordering/availability.ts`
- Test: `test/ordering/availability.test.ts`

**Interfaces:**
- Consumes: `BranchItemAvailabilityRow` from Task 3.
- Produces: `resolveAvailableItems(items, availabilityRows, branchId)` — the next plan's customer-facing menu page filters through this instead of just `is_available`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { resolveAvailableItems } from '@/lib/ordering/availability'

describe('resolveAvailableItems', () => {
  const items = [
    { id: 'item-1', is_available: true },
    { id: 'item-2', is_available: true },
    { id: 'item-3', is_available: false },
  ]

  it('includes an item with no availability row for the branch (default available)', () => {
    const result = resolveAvailableItems(items, [], 'branch-a')
    expect(result.map((i) => i.id)).toEqual(['item-1', 'item-2'])
  })

  it('excludes an item a branch row marks unavailable', () => {
    const rows = [{ branch_id: 'branch-a', menu_item_id: 'item-1', is_available: false }]
    const result = resolveAvailableItems(items, rows, 'branch-a')
    expect(result.map((i) => i.id)).toEqual(['item-2'])
  })

  it('ignores rows for a different branch', () => {
    const rows = [{ branch_id: 'branch-b', menu_item_id: 'item-1', is_available: false }]
    const result = resolveAvailableItems(items, rows, 'branch-a')
    expect(result.map((i) => i.id)).toEqual(['item-1', 'item-2'])
  })

  it('never includes an item that is unavailable restaurant-wide, regardless of branch rows', () => {
    const rows = [{ branch_id: 'branch-a', menu_item_id: 'item-3', is_available: true }]
    const result = resolveAvailableItems(items, rows, 'branch-a')
    expect(result.map((i) => i.id)).toEqual(['item-1', 'item-2'])
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/ordering/availability.test.ts`
Expected: FAIL with "Failed to resolve import" / `resolveAvailableItems` not defined.

- [ ] **Step 3: Write the implementation**

Import `BranchItemAvailabilityRow` from `@/lib/supabase/types` — it's already defined there (Task 3); don't redeclare it here.

```ts
import type { BranchItemAvailabilityRow } from '@/lib/supabase/types'

// A menu item is available at a branch unless a row here says otherwise —
// no row means available (see supabase/migrations/0001_schema.sql).
export function resolveAvailableItems<T extends { id: string; is_available: boolean }>(
  items: T[],
  availabilityRows: BranchItemAvailabilityRow[],
  branchId: string,
): T[] {
  return items.filter((item) => {
    if (!item.is_available) return false
    const override = availabilityRows.find((r) => r.branch_id === branchId && r.menu_item_id === item.id)
    return override ? override.is_available : true
  })
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run test/ordering/availability.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/ordering/availability.ts test/ordering/availability.test.ts
git commit -m "Add branch item availability resolution logic"
```

---

## Task 5: Re-tag the mock store with real tenant IDs

**Files:**
- Modify: `src/lib/mock/store.ts`
- Modify: `src/lib/mock/persistence.ts`

**Interfaces:**
- Consumes: types from Task 3.
- Produces: `MockStore.restaurants`, `MockStore.branches`, `MockStore.branchItemAvailability`, `MockStore.admins` — new arrays the next plan populates with Pizza on Taurus and consumes for URL-based branch resolution.

This task deliberately keeps `buildInitialStore()` seeding **only** The Braai Joint (matching today's preview behavior exactly) — every row just now carries its real `restaurant_id`/`branch_id` instead of an implicit global scope. Pizza on Taurus's mock data is added in the next plan, alongside the routing that actually serves it.

- [ ] **Step 1: Replace the file contents**

```ts
// Seed data for the file-backed mock store (see persistence.ts), used only
// when MOCK_MODE is active (see enabled.ts). Row shapes mirror
// supabase/migrations/0001_schema.sql exactly so call sites can consume them
// identically to a real Supabase response.
//
// Only The Braai Joint is seeded here — same single-tenant preview behavior
// as before multi-tenancy, just with real restaurant_id/branch_id values on
// every row. Pizza on Taurus's mock data lands once the customer-facing
// routing that actually serves a second tenant exists.
import { randomUUID } from 'crypto'
import type {
  RestaurantRow,
  BranchRow,
  MenuCategoryRow,
  MenuItemRow,
  MenuOptionGroupRow,
  MenuOptionRow,
  BranchItemAvailabilityRow,
  BusinessHoursRow,
  DateOverrideRow,
  BusinessSettingsRow,
  OrderRow,
  OrderItemRow,
  OrderItemOptionRow,
  AdminRow,
} from '@/lib/supabase/types'

export type MockStore = {
  restaurants: RestaurantRow[]
  branches: BranchRow[]
  categories: MenuCategoryRow[]
  items: MenuItemRow[]
  optionGroups: MenuOptionGroupRow[]
  options: MenuOptionRow[]
  branchItemAvailability: BranchItemAvailabilityRow[]
  businessHours: BusinessHoursRow[]
  dateOverrides: DateOverrideRow[]
  businessSettings: BusinessSettingsRow
  orders: OrderRow[]
  orderItems: OrderItemRow[]
  orderItemOptions: OrderItemOptionRow[]
  admins: AdminRow[]
}

type GroupSpec = { name: string; isRequired: boolean; options: Array<{ label: string; priceDelta?: number }> }

export function buildInitialStore(): MockStore {
  const restaurantId = randomUUID()
  const branchId = randomUUID()

  const categories: MenuCategoryRow[] = []
  const items: MenuItemRow[] = []
  const optionGroups: MenuOptionGroupRow[] = []
  const options: MenuOptionRow[] = []

  function addCategory(name: string, sortOrder: number): string {
    const id = randomUUID()
    categories.push({ id, restaurant_id: restaurantId, name, sort_order: sortOrder, is_active: true })
    return id
  }

  function addItem(
    categoryId: string,
    name: string,
    description: string,
    price: number,
    sortOrder: number,
    opts: { advanceOrderDays?: number; groups?: GroupSpec[] } = {},
  ): string {
    const id = randomUUID()
    items.push({
      id,
      restaurant_id: restaurantId,
      category_id: categoryId,
      name,
      description,
      price,
      image_url: null,
      is_available: true,
      advance_order_days: opts.advanceOrderDays ?? 0,
      sort_order: sortOrder,
    })
    ;(opts.groups ?? []).forEach((g, gi) => {
      const groupId = randomUUID()
      optionGroups.push({
        id: groupId,
        restaurant_id: restaurantId,
        menu_item_id: id,
        name: g.name,
        selection_type: 'single',
        is_required: g.isRequired,
        sort_order: gi + 1,
      })
      g.options.forEach((o, oi) => {
        options.push({ id: randomUUID(), restaurant_id: restaurantId, option_group_id: groupId, label: o.label, price_delta: o.priceDelta ?? 0, sort_order: oi + 1 })
      })
    })
    return id
  }

  const spiceLevel: GroupSpec = { name: 'Spice Level', isRequired: true, options: [{ label: 'Mild' }, { label: 'Hot' }] }
  const cut: GroupSpec = { name: 'Cut', isRequired: true, options: [{ label: 'Leg' }, { label: 'Breast' }] }
  const bastingSauce: GroupSpec = { name: 'Basting Sauce', isRequired: true, options: [{ label: 'Tangy Sticky BBQ' }, { label: 'Chilli Lemon' }] }
  const caramelisedOnions: GroupSpec = { name: 'Caramelised Onions', isRequired: false, options: [{ label: 'Add Caramelised Onions' }] }
  const boerewersSauce: GroupSpec = {
    name: 'Sauce',
    isRequired: false,
    options: [{ label: 'Chilli' }, { label: 'Tikka Sauce' }, { label: 'Mustard' }, { label: 'Daniya Chilli' }, { label: 'Tomato' }],
  }

  const snoekId = addCategory('Snoek', 1)
  addItem(snoekId, 'Half Snoek', 'Flame-grilled half snoek.', 235, 1, { advanceOrderDays: 2, groups: [spiceLevel] })
  addItem(snoekId, 'Whole Snoek', 'Flame-grilled whole snoek.', 340, 2, { advanceOrderDays: 2, groups: [spiceLevel] })
  addItem(snoekId, 'Snoek Combo 1', '1 Half Snoek, 1 French Garlic Loaf, 1 Pasta OR Greek Salad, 1 Mini Garlic Potatoes, 1 Blatjang Sauce.', 350, 3, { advanceOrderDays: 2 })
  addItem(snoekId, 'Snoek Combo 2', '1 Whole Snoek, 2 French Garlic Loaves, 2 Pasta OR Greek Salads, 2 Mini Garlic Potatoes, 2 Blatjang Sauces.', 550, 4, { advanceOrderDays: 2 })

  const tikkaId = addCategory('Tikka Chicken', 2)
  addItem(tikkaId, 'Quarter Chicken Only + Garlic Naan', 'Leg or breast, mild or hot. Served with salad.', 70, 1, { groups: [cut, spiceLevel] })
  addItem(tikkaId, 'Quarter Chicken and Chips + Naan', 'Leg or breast, mild or hot. Served with salad.', 80, 2, { groups: [cut, spiceLevel] })

  const bhotrId = addCategory('Chicken Bhotr', 3)
  addItem(bhotrId, 'Chicken Skewers with Salad + Naan', 'Chicken cubes.', 70, 1)
  addItem(bhotrId, 'Chicken Skewers with Chips + Naan', 'Chicken cubes.', 85, 2)

  const wingsId = addCategory('Wings', 4)
  addItem(wingsId, '6 Wings + 1 Ranch Dip', 'Choose your basting sauce.', 50, 1, { groups: [bastingSauce] })
  addItem(wingsId, '12 Wings + 2 Ranch Dips', 'Choose your basting sauce.', 100, 2, { groups: [bastingSauce] })

  const boerewersId = addCategory('Boerewors Rolls', 5)
  addItem(boerewersId, 'Boerewors Roll', '', 30, 1, { groups: [caramelisedOnions, boerewersSauce] })
  addItem(boerewersId, 'Boerewors Roll and Chips', '', 45, 2, { groups: [caramelisedOnions, boerewersSauce] })
  addItem(boerewersId, 'Chip Roll', '', 25, 3, { groups: [caramelisedOnions, boerewersSauce] })

  const sandwichesId = addCategory('Sandwiches', 6)
  addItem(sandwichesId, 'Masala Steak Sandwich (Without Egg)', '', 80, 1)
  addItem(sandwichesId, 'Masala Steak Sandwich (With Egg)', '', 85, 2)

  const extrasId = addCategory('Extras', 7)
  addItem(extrasId, 'Pasta Salad', '', 40, 1)
  addItem(extrasId, 'Greek Salad', '', 50, 2)
  addItem(extrasId, 'Mini Garlic Potatoes', '', 40, 3)
  addItem(extrasId, 'Blatjang Sauce', '', 20, 4)
  addItem(extrasId, 'French Garlic Loaf', '', 30, 5)
  addItem(extrasId, 'Extra Garlic Naan', '', 15, 6)

  const businessHours: BusinessHoursRow[] = [
    { branch_id: branchId, day_of_week: 0, open_time: null, close_time: null, is_open: false },
    { branch_id: branchId, day_of_week: 1, open_time: null, close_time: null, is_open: false },
    { branch_id: branchId, day_of_week: 2, open_time: null, close_time: null, is_open: false },
    { branch_id: branchId, day_of_week: 3, open_time: null, close_time: null, is_open: false },
    { branch_id: branchId, day_of_week: 4, open_time: null, close_time: null, is_open: false },
    { branch_id: branchId, day_of_week: 5, open_time: '17:00', close_time: '21:00', is_open: true },
    { branch_id: branchId, day_of_week: 6, open_time: '13:00', close_time: '20:00', is_open: true },
  ]

  const businessSettings: BusinessSettingsRow = {
    branch_id: branchId,
    slot_duration_minutes: 15,
    max_orders_per_slot: 4,
    order_prefix: 'BJ',
    order_number_next: 1001,
    accepting_orders: true,
  }

  return {
    restaurants: [
      {
        id: restaurantId,
        name: 'The Braai Joint',
        slug: 'the-braai-joint',
        logo_url: null,
        brand_primary_color: '#7A1E1E',
        brand_accent_color: '#D4A017',
        whatsapp_number: '065 216 8747',
        subscription_status: 'active',
      },
    ],
    branches: [
      {
        id: branchId,
        restaurant_id: restaurantId,
        name: 'Kenwyn',
        slug: 'kenwyn',
        address: 'Kenwyn, Cape Town',
        phone: '065 216 8747',
        is_active: true,
      },
    ],
    categories,
    items,
    optionGroups,
    options,
    branchItemAvailability: [],
    businessHours,
    dateOverrides: [],
    businessSettings,
    orders: [],
    orderItems: [],
    orderItemOptions: [],
    admins: [{ id: randomUUID(), display_name: 'Owner', restaurant_id: restaurantId, role: 'restaurant_owner' }],
  }
}
```

- [ ] **Step 2: Bump the persistence temp-file name**

The old file name held the previous single-tenant-shaped `MockStore` (no `restaurants`/`branches`/`admins` arrays). Since `readStore()` only rebuilds on a JSON *parse* failure, not a shape mismatch, a stale file with the old shape would `JSON.parse` successfully and then crash wherever new code reads e.g. `store.restaurants[0]`. Renaming the file sidesteps that — a fresh file is built on first read.

In `src/lib/mock/persistence.ts`, change:

```ts
const STORE_FILE = path.join(tmpdir(), 'braai-joint-mock-store.json')
```

to:

```ts
const STORE_FILE = path.join(tmpdir(), 'iordersa-mock-store.json')
```

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: the errors in `src/lib/mock/store.ts` from Task 3 are gone. Remaining errors should now be confined to `src/lib/mock/repo.ts` and `src/app/admin/settings/SettingsForm.tsx` (fixed in Task 6).

- [ ] **Step 4: Commit**

```bash
git add src/lib/mock/store.ts src/lib/mock/persistence.ts
git commit -m "Re-tag mock store with real restaurant/branch IDs"
```

---

## Task 6: Fix the remaining call sites and verify the app still runs

**Files:**
- Modify: `src/lib/mock/repo.ts`
- Modify: `src/app/api/orders/route.ts`
- Modify: `src/app/api/admin/menu/items/route.ts`
- Modify: `src/app/admin/settings/SettingsForm.tsx`
- Modify: `src/app/api/admin/settings/route.ts`, `src/app/admin/settings/page.tsx`, `src/app/admin/hours/page.tsx`, `src/app/api/admin/hours/route.ts` (comment-only)

**Interfaces:**
- Consumes: everything from Tasks 1–5.
- Produces: a fully green `npm run build` / `npx tsc --noEmit` / `npm test`, with `MOCK_MODE` preview behaving identically to before this plan (still The Braai Joint only).

`mockGetActiveCategories`, `mockGetAvailableItems`, `mockGetBusinessSettings`, `mockGetBusinessHours`, etc. all stay **zero-argument** in this plan — the mock store still holds exactly one tenant (Task 5), so there's nothing to scope reads by yet. Only the two functions that **construct new rows** (`mockCreateOrder`, `mockCreateMenuItem`) need a tenant id, because the schema now makes `branch_id`/`restaurant_id` `not null` columns. Everything else here is either a required field addition or a one-line pointer for the next plan.

- [ ] **Step 1: Update `mockCreateOrder` and `mockCreateMenuItem` in `src/lib/mock/repo.ts`**

Add a `mockGetPrimaryRestaurant` helper near the top of the read-helpers section:

```ts
export function mockGetPrimaryRestaurant() {
  return readStore().restaurants[0]
}
```

Change `mockCreateOrder`'s signature and body — add `branchId` to the input type and use it when pushing the order:

```ts
export function mockCreateOrder(input: {
  branchId: string
  customerName: string
  customerPhone: string
  collectionDate: string
  collectionTime: string
  notes: string
  total: number
  lines: Array<{ itemId: string; itemName: string; unitPrice: number; quantity: number; lineTotal: number; options: Array<{ groupName: string; label: string; priceDelta: number }> }>
}) {
  const store = readStore()
  const settings = store.businessSettings
  const orderNumber = `${settings.order_prefix}-${settings.order_number_next}`
  settings.order_number_next += 1

  const orderId = randomUUID()
  store.orders.push({
    id: orderId,
    branch_id: input.branchId,
    order_number: orderNumber,
    customer_name: input.customerName,
    customer_phone: input.customerPhone,
    collection_date: input.collectionDate,
    collection_time: input.collectionTime,
    status: 'received',
    notes: input.notes,
    subtotal: input.total,
    total: input.total,
    payment_method: 'pay_on_collection',
    created_at: new Date().toISOString(),
  })

  for (const line of input.lines) {
    const orderItemId = randomUUID()
    store.orderItems.push({
      id: orderItemId,
      order_id: orderId,
      menu_item_id: line.itemId,
      item_name: line.itemName,
      unit_price: line.unitPrice,
      quantity: line.quantity,
      line_total: line.lineTotal,
    })
    for (const o of line.options) {
      store.orderItemOptions.push({
        id: randomUUID(),
        order_item_id: orderItemId,
        group_name: o.groupName,
        option_label: o.label,
        price_delta: o.priceDelta,
      })
    }
  }

  writeStore(store)
  return { orderNumber, total: input.total }
}
```

Change `mockCreateMenuItem`'s signature and body — add `restaurantId`:

```ts
export function mockCreateMenuItem(input: { restaurantId: string; categoryId: string; name: string; description: string; price: number; advanceOrderDays: number; sortOrder: number }) {
  const store = readStore()
  const item = {
    id: randomUUID(),
    restaurant_id: input.restaurantId,
    category_id: input.categoryId,
    name: input.name,
    description: input.description,
    price: input.price,
    image_url: null,
    is_available: true,
    advance_order_days: input.advanceOrderDays,
    sort_order: input.sortOrder,
  }
  store.items.push(item)
  writeStore(store)
  return item
}
```

(No other function in `repo.ts` changes — every other read/write operates on `id`, `order_id`, `option_group_id`, etc., none of which changed shape.)

- [ ] **Step 2: Update `src/app/api/orders/route.ts`**

The route already fetches `settings` before creating the order — thread its `branch_id` through to both the mock and real-Supabase paths.

In the `MOCK_MODE` branch, change the `mockCreateOrder` call:

```ts
  if (MOCK_MODE) {
    const { orderNumber } = mockCreateOrder({
      branchId: settings.branch_id,
      customerName: body.customerName,
      customerPhone: body.customerPhone,
      collectionDate: body.collectionDate,
      collectionTime: body.collectionTime,
      notes: body.notes,
      total,
      lines: pricedLines,
    })
    return NextResponse.json({ orderNumber, total }, { status: 201 })
  }
```

In the real-Supabase branch, add `branch_id` to the insert:

```ts
  const { data: order, error: orderError } = await supabase!
    .from('orders')
    .insert({
      branch_id: settings.branch_id,
      order_number: orderNumber,
      customer_name: body.customerName,
      customer_phone: body.customerPhone,
      collection_date: body.collectionDate,
      collection_time: body.collectionTime,
      notes: body.notes,
      subtotal: total,
      total,
      status: 'received',
    })
    .select()
    .single()
```

Also add this comment directly above the `settings = MOCK_MODE ? ... : (await supabase!.from('business_settings').select('*').single())...` line, since `business_settings` now has one row per branch instead of a global singleton:

```ts
  // TODO(multi-tenant): .single() only works while business_settings has
  // exactly one row (The Braai Joint's, seeded in Task 5/2 of the
  // multi-tenant-data-model plan). Scope this to a branch resolved from the
  // request URL once /[restaurant-slug]/[branch-slug] routing exists.
```

- [ ] **Step 3: Update `src/app/api/admin/menu/items/route.ts`**

```ts
import { NextRequest, NextResponse } from 'next/server'
import { createServerComponentClient, createServiceRoleClient } from '@/lib/supabase/server'
import { MOCK_MODE } from '@/lib/mock/enabled'
import { mockCreateMenuItem, mockGetPrimaryRestaurant } from '@/lib/mock/repo'

export async function POST(req: NextRequest) {
  const body = await req.json()

  if (MOCK_MODE) {
    const item = mockCreateMenuItem({
      restaurantId: mockGetPrimaryRestaurant().id,
      categoryId: body.categoryId,
      name: body.name,
      description: body.description ?? '',
      price: body.price,
      advanceOrderDays: body.advanceOrderDays ?? 0,
      sortOrder: body.sortOrder ?? 0,
    })
    return NextResponse.json(item, { status: 201 })
  }

  const authClient = await createServerComponentClient()
  const { data: { user } } = await authClient.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const supabase = createServiceRoleClient()
  // TODO(multi-tenant): resolves to The Braai Joint until admin routes carry
  // a restaurant slug (see the admin multi-tenant plan) — this whole route
  // moves under /[restaurant-slug]/admin/menu at that point anyway.
  const { data: restaurant } = await supabase.from('restaurants').select('id').eq('slug', 'the-braai-joint').single()
  const { data, error } = await supabase
    .from('menu_items')
    .insert({
      restaurant_id: restaurant?.id,
      category_id: body.categoryId,
      name: body.name,
      description: body.description ?? '',
      price: body.price,
      advance_order_days: body.advanceOrderDays ?? 0,
      sort_order: body.sortOrder ?? 0,
    })
    .select()
    .single()
  if (error) return NextResponse.json({ error: 'Could not create item' }, { status: 500 })
  return NextResponse.json(data, { status: 201 })
}
```

- [ ] **Step 4: Trim `src/app/admin/settings/SettingsForm.tsx`**

`business_settings` no longer has `whatsapp_number`/`address` — that data now lives on `restaurants`/`branches` (Task 1), which this page doesn't fetch. Remove the two form fields for them:

Remove these two blocks:

```tsx
      <label className="font-bold">WhatsApp Number
        <input value={settings.whatsapp_number} onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })} className="mt-1 w-full rounded border border-charcoal/20 p-2" />
      </label>
      <label className="font-bold">Address
        <input value={settings.address} onChange={(e) => setSettings({ ...settings, address: e.target.value })} className="mt-1 w-full rounded border border-charcoal/20 p-2" />
      </label>
```

Also update the stale comment above `save` (it referred to the old `id: true` singleton, which no longer exists):

```tsx
  const save = async () => {
    setSaving(true)
    setError(null)
    // branch_id is this row's primary key; sending it back is a harmless no-op.
    const res = await fetch('/api/admin/settings', {
```

- [ ] **Step 5: Mark the remaining real-Supabase gaps with TODOs**

These three files query `business_hours`/`business_settings` without a branch filter — harmless today because `MOCK_MODE` is always on in this environment (no live Supabase project, per Global Constraints) and their mock counterparts weren't touched in this task. Add a one-line comment so the gap isn't silently forgotten:

In `src/app/api/admin/settings/route.ts`, above `const { error } = await supabase.from('business_settings').update(body).eq('id', true)`:

```ts
  // TODO(multi-tenant): 'id' no longer exists on business_settings (its PK
  // is now branch_id) — this line needs branch resolution from the admin's
  // session/URL before it can run against a real multi-branch project.
```

In `src/app/admin/settings/page.tsx`, above `const settings = MOCK_MODE ? ... : (await createServiceRoleClient().from('business_settings').select('*').single()).data`:

```tsx
  // TODO(multi-tenant): .single() breaks once business_settings has more
  // than one row (it will, per Task 2's seed). Needs branch resolution —
  // see the admin multi-tenant plan.
```

In `src/app/admin/hours/page.tsx`, above the `hours = ... supabase.from('business_hours').select('*').order('day_of_week')` line:

```tsx
  // TODO(multi-tenant): unscoped — returns every branch's hours mixed
  // together once more than one branch exists in the real database. Needs
  // branch resolution — see the admin multi-tenant plan.
```

In `src/app/api/admin/hours/route.ts`, above the `PATCH` function's real-Supabase `business_hours`/`date_overrides` update loop:

```ts
  // TODO(multi-tenant): these updates aren't branch-scoped — eq('day_of_week', ...)
  // alone no longer identifies a unique row once more than one branch exists.
  // Needs branch resolution — see the admin multi-tenant plan.
```

- [ ] **Step 6: Full verification**

Run: `npx tsc --noEmit`
Expected: no errors.

Run: `npm test`
Expected: all tests pass, including the new `test/ordering/availability.test.ts`.

Run: `npm run lint`
Expected: no errors.

Run: `npm run build`
Expected: builds successfully.

Run: `npm run dev`, then manually check in a browser:
- `/order` still shows The Braai Joint's full menu.
- Placing an order through checkout still succeeds and reaches the confirmation page with a `BJ-####` order number.
- `/admin` (any email/password in `MOCK_MODE`) still shows the order in the dashboard, and status transitions (Accept → Preparing → Ready → Collected) still work.
- `/admin/menu` still lists all categories/items, and adding a new item via the form still works.
- `/admin/settings` no longer shows WhatsApp Number/Address fields; Slot Duration, Max Orders, Order Prefix, Accepting Orders still save correctly.

This is the same manual checklist style the original Braai Joint Phase 1 used (see `README.md`) — there's no live Supabase project to test the real-code-path branches against in this environment, so `MOCK_MODE` parity is what "working" means for this plan.

- [ ] **Step 7: Commit**

```bash
git add src/lib/mock/repo.ts src/app/api/orders/route.ts src/app/api/admin/menu/items/route.ts src/app/admin/settings/SettingsForm.tsx src/app/api/admin/settings/route.ts src/app/admin/settings/page.tsx src/app/admin/hours/page.tsx src/app/api/admin/hours/route.ts
git commit -m "Wire remaining call sites to the multi-tenant schema; keep MOCK_MODE preview working"
```

---

## Handoff to the next plan

At the end of this plan:
- The schema, RLS, and seed data for **both** real launch tenants exist and are ready for a live Supabase project.
- The app in `MOCK_MODE` preview behaves exactly as it did before this plan — still The Braai Joint only, still single-tenant routes (`/order`, `/admin`, etc.) — because the customer- and admin-facing routing restructure is explicitly out of scope here (see Architecture above).
- `resolveAvailableItems` exists and is tested, ready to be dropped into the customer-facing menu page.

The next plan's first task is porting Pizza on Taurus's menu (already fully written in `supabase/seed.sql`, Task 2) into `src/lib/mock/store.ts` alongside the `/[restaurant-slug]/[branch-slug]/...` routing that makes it actually reachable — at which point `mockGetActiveCategories()` etc. finally gain the `restaurantId`/`branchId` parameters this plan intentionally deferred.
