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
