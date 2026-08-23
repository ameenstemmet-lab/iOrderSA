-- supabase/seed.sql
insert into business_hours (day_of_week, open_time, close_time, is_open) values
  (0, null, null, false), -- Sunday
  (1, null, null, false),
  (2, null, null, false),
  (3, null, null, false),
  (4, null, null, false),
  (5, '17:00', '21:00', true), -- Friday
  (6, '13:00', '20:00', true)  -- Saturday
on conflict (day_of_week) do update set
  open_time = excluded.open_time, close_time = excluded.close_time, is_open = excluded.is_open;

-- Categories
insert into menu_categories (name, sort_order) values
  ('Snoek', 1), ('Tikka Chicken', 2), ('Chicken Bhotr', 3),
  ('Wings', 4), ('Boerewors Rolls', 5), ('Sandwiches', 6), ('Extras', 7);

-- Snoek
insert into menu_items (category_id, name, description, price, advance_order_days, sort_order)
select id, 'Half Snoek', 'Flame-grilled half snoek.', 235, 2, 1 from menu_categories where name = 'Snoek';
insert into menu_items (category_id, name, description, price, advance_order_days, sort_order)
select id, 'Whole Snoek', 'Flame-grilled whole snoek.', 340, 2, 2 from menu_categories where name = 'Snoek';
insert into menu_items (category_id, name, description, price, advance_order_days, sort_order)
select id, 'Snoek Combo 1', '1 Half Snoek, 1 French Garlic Loaf, 1 Pasta OR Greek Salad, 1 Mini Garlic Potatoes, 1 Blatjang Sauce.', 350, 2, 3 from menu_categories where name = 'Snoek';
insert into menu_items (category_id, name, description, price, advance_order_days, sort_order)
select id, 'Snoek Combo 2', '1 Whole Snoek, 2 French Garlic Loaves, 2 Pasta OR Greek Salads, 2 Mini Garlic Potatoes, 2 Blatjang Sauces.', 550, 2, 4 from menu_categories where name = 'Snoek';

-- Mild/Hot option group for the two standalone snoek items
insert into menu_option_groups (menu_item_id, name, selection_type, is_required, sort_order)
select id, 'Spice Level', 'single', true, 1 from menu_items where name in ('Half Snoek', 'Whole Snoek');
insert into menu_options (option_group_id, label, sort_order)
select g.id, opt.label, opt.sort_order
from menu_option_groups g
join menu_items i on i.id = g.menu_item_id and i.name in ('Half Snoek','Whole Snoek')
cross join (values ('Mild',1), ('Hot',2)) as opt(label, sort_order);

-- Tikka Chicken
insert into menu_items (category_id, name, description, price, sort_order)
select id, 'Quarter Chicken Only + Garlic Naan', 'Leg or breast, mild or hot. Served with salad.', 70, 1 from menu_categories where name = 'Tikka Chicken';
insert into menu_items (category_id, name, description, price, sort_order)
select id, 'Quarter Chicken and Chips + Naan', 'Leg or breast, mild or hot. Served with salad.', 80, 2 from menu_categories where name = 'Tikka Chicken';
insert into menu_option_groups (menu_item_id, name, selection_type, is_required, sort_order)
select id, 'Cut', 'single', true, 1 from menu_items where category_id = (select id from menu_categories where name = 'Tikka Chicken');
insert into menu_options (option_group_id, label, sort_order)
select g.id, opt.label, opt.sort_order
from menu_option_groups g
join menu_items i on i.id = g.menu_item_id and i.category_id = (select id from menu_categories where name = 'Tikka Chicken') and g.name = 'Cut'
cross join (values ('Leg',1), ('Breast',2)) as opt(label, sort_order);
insert into menu_option_groups (menu_item_id, name, selection_type, is_required, sort_order)
select id, 'Spice Level', 'single', true, 2 from menu_items where category_id = (select id from menu_categories where name = 'Tikka Chicken');
insert into menu_options (option_group_id, label, sort_order)
select g.id, opt.label, opt.sort_order
from menu_option_groups g
join menu_items i on i.id = g.menu_item_id and i.category_id = (select id from menu_categories where name = 'Tikka Chicken') and g.name = 'Spice Level'
cross join (values ('Mild',1), ('Hot',2)) as opt(label, sort_order);

-- Chicken Bhotr
insert into menu_items (category_id, name, description, price, sort_order)
select id, 'Chicken Skewers with Salad + Naan', 'Chicken cubes.', 70, 1 from menu_categories where name = 'Chicken Bhotr';
insert into menu_items (category_id, name, description, price, sort_order)
select id, 'Chicken Skewers with Chips + Naan', 'Chicken cubes.', 85, 2 from menu_categories where name = 'Chicken Bhotr';

-- Wings
insert into menu_items (category_id, name, description, price, sort_order)
select id, '6 Wings + 1 Ranch Dip', 'Choose your basting sauce.', 50, 1 from menu_categories where name = 'Wings';
insert into menu_items (category_id, name, description, price, sort_order)
select id, '12 Wings + 2 Ranch Dips', 'Choose your basting sauce.', 100, 2 from menu_categories where name = 'Wings';
insert into menu_option_groups (menu_item_id, name, selection_type, is_required, sort_order)
select id, 'Basting Sauce', 'single', true, 1 from menu_items where category_id = (select id from menu_categories where name = 'Wings');
insert into menu_options (option_group_id, label, sort_order)
select g.id, opt.label, opt.sort_order
from menu_option_groups g
join menu_items i on i.id = g.menu_item_id and i.category_id = (select id from menu_categories where name = 'Wings')
cross join (values ('Tangy Sticky BBQ',1), ('Chilli Lemon',2)) as opt(label, sort_order);

-- Boerewors Rolls
insert into menu_items (category_id, name, description, price, sort_order)
select id, 'Boerewors Roll', '', 30, 1 from menu_categories where name = 'Boerewors Rolls';
insert into menu_items (category_id, name, description, price, sort_order)
select id, 'Boerewors Roll and Chips', '', 45, 2 from menu_categories where name = 'Boerewors Rolls';
insert into menu_items (category_id, name, description, price, sort_order)
select id, 'Chip Roll', '', 25, 3 from menu_categories where name = 'Boerewors Rolls';
insert into menu_option_groups (menu_item_id, name, selection_type, is_required, sort_order)
select id, 'Caramelised Onions', 'single', false, 1 from menu_items where category_id = (select id from menu_categories where name = 'Boerewors Rolls');
insert into menu_options (option_group_id, label, sort_order)
select g.id, opt.label, opt.sort_order
from menu_option_groups g
join menu_items i on i.id = g.menu_item_id and i.category_id = (select id from menu_categories where name = 'Boerewors Rolls') and g.name = 'Caramelised Onions'
cross join (values ('Add Caramelised Onions',1)) as opt(label, sort_order);
insert into menu_option_groups (menu_item_id, name, selection_type, is_required, sort_order)
select id, 'Sauce', 'single', false, 2 from menu_items where category_id = (select id from menu_categories where name = 'Boerewors Rolls');
insert into menu_options (option_group_id, label, sort_order)
select g.id, opt.label, opt.sort_order
from menu_option_groups g
join menu_items i on i.id = g.menu_item_id and i.category_id = (select id from menu_categories where name = 'Boerewors Rolls') and g.name = 'Sauce'
cross join (values ('Chilli',1), ('Tikka Sauce',2), ('Mustard',3), ('Daniya Chilli',4), ('Tomato',5)) as opt(label, sort_order);

-- Sandwiches
insert into menu_items (category_id, name, description, price, sort_order)
select id, 'Masala Steak Sandwich (Without Egg)', '', 80, 1 from menu_categories where name = 'Sandwiches';
insert into menu_items (category_id, name, description, price, sort_order)
select id, 'Masala Steak Sandwich (With Egg)', '', 85, 2 from menu_categories where name = 'Sandwiches';

-- Extras
insert into menu_items (category_id, name, description, price, sort_order)
select id, 'Pasta Salad', '', 40, 1 from menu_categories where name = 'Extras';
insert into menu_items (category_id, name, description, price, sort_order)
select id, 'Greek Salad', '', 50, 2 from menu_categories where name = 'Extras';
insert into menu_items (category_id, name, description, price, sort_order)
select id, 'Mini Garlic Potatoes', '', 40, 3 from menu_categories where name = 'Extras';
insert into menu_items (category_id, name, description, price, sort_order)
select id, 'Blatjang Sauce', '', 20, 4 from menu_categories where name = 'Extras';
insert into menu_items (category_id, name, description, price, sort_order)
select id, 'French Garlic Loaf', '', 30, 5 from menu_categories where name = 'Extras';
insert into menu_items (category_id, name, description, price, sort_order)
select id, 'Extra Garlic Naan', '', 15, 6 from menu_categories where name = 'Extras';
