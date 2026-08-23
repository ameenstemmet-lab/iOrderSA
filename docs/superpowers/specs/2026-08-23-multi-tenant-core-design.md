# iOrderSA — Phase 1 Design: Multi-Tenant Core (Restaurants + Branches)

## Scope

iOrderSA (iordersa.co.za) turns the single-restaurant ordering system built
for The Braai Joint into a platform where multiple restaurants — each with
one or more physical branches — get their own ordering page and admin back
office, with a platform administrator (the owner of iOrderSA) able to see
and manage everything.

This is **Phase 1 of iOrderSA**: the multi-tenant data model, access
control, and customer-facing branch selection. It does **not** cover
per-branch option-group management in the admin UI (still seed-SQL, same
limitation Braai Joint has today), platform-admin console UI, billing/
subscriptions, or a public marketing/signup site — those are later phases,
each getting its own spec once Phase 1 is live and proven against real
tenants.

**Starting point:** copied from the working Braai Joint Phase 1 codebase
(commit `c5580b1`), which supplies the entire ordering engine this phase
reuses unchanged: collection-slot generation, the advance-order-day rule,
basket/checkout, pricing, and the order status lifecycle (all in
`src/lib/ordering/*`, framework-agnostic and requiring no changes for
multi-tenancy).

**Launch tenants** (both real, both used to validate the design):
- **The Braai Joint** — one branch (Kenwyn), the existing menu.
- **A pizza business** — two branches (Surrey Estate, Lansdowne), a larger
  and more customization-heavy menu than Braai Joint's.

## Data Model

Every table below either is new or gains a tenant-scoping column relative
to the Braai Joint schema (`supabase/migrations/0001_schema.sql`).

- `restaurants` (id, name, slug unique, logo_url, brand_primary_color,
  brand_accent_color, whatsapp_number, subscription_status default
  `'active'`) — the brand. `slug` drives the URL: `/[slug]`.
- `branches` (id, restaurant_id, name, address, phone, is_active) — a
  physical location. Braai Joint gets exactly one row here; the pizza
  business gets two.

  **Decision:** branch, not restaurant, is the true "one kitchen, one
  queue" unit — hours, orders, and settings all belong to a branch. A
  single-branch restaurant like Braai Joint doesn't need special-casing
  anywhere in the schema or API; it's just a restaurant with one branch
  row, and the branch-picker step in the customer flow is skipped
  automatically when a restaurant has only one active branch (see
  Customer Flow below) rather than being a schema-level distinction.

- `menu_categories` / `menu_items` / `menu_option_groups` / `menu_options`
  — add `restaurant_id`. Structure, columns, and semantics otherwise
  unchanged from Braai Joint — this is exactly the reusable, already-proven
  part validated against a real "larger, more customization-heavy" menu
  (the pizza business) as well as Braai Joint's.
- `branch_item_availability` (branch_id, menu_item_id, is_available) — new.
  A menu item is available at a branch unless a row here says otherwise;
  no row means available. This is how "shared menu, per-branch exceptions"
  works without duplicating the menu per branch.
- `business_hours` / `date_overrides` / `business_settings` — change
  `restaurant_id` scoping (as originally sketched) to `branch_id`. Each
  branch runs its own weekly schedule, closed dates, slot duration, and
  order-number counter. `business_settings.order_prefix` becomes
  branch-specific by convention (e.g. `PZ-SE`, `PZ-LD`) so order numbers
  stay unique per branch without cross-branch coordination.
- `orders` / `order_items` / `order_item_options` / `order_status_history`
  — add `branch_id` (not `restaurant_id` — a branch is the unit an order
  belongs to; the restaurant is derivable via `branches.restaurant_id`
  when needed, e.g. for platform-admin cross-branch views).
- `admins` — add `restaurant_id` (nullable) and `role`
  (`'platform_admin' | 'restaurant_owner'`). A platform admin has
  `restaurant_id = null`; a restaurant owner's `restaurant_id` grants
  access to **all** branches under that restaurant — no separate
  per-branch staff account in this phase (see Out of Scope).

## Access Model

Same service-role-server-route pattern as Braai Joint: the browser only
ever talks to Supabase directly for public, non-sensitive reads; every
write and any read that could leak another tenant's data goes through a
Next.js Route Handler using the service-role key.

- Public reads (anon key, RLS): `restaurants` (public columns only, via a
  view — for the branch picker and branding), `branches` (active only),
  `menu_categories`/`items`/`option_groups`/`options` (scoped to the
  requesting restaurant), `branch_item_availability`, `business_hours`,
  `date_overrides` (scoped to the requesting branch).
- RLS policies move from "is this user an admin" to "is this user a
  platform admin, OR a restaurant owner whose `restaurant_id` matches this
  row's restaurant" — applied via a `branches.restaurant_id` join for
  branch-scoped tables (orders, hours, settings) and directly for
  restaurant-scoped tables (menu). One extra clause per policy, applied
  consistently; the underlying pattern is unchanged from Braai Joint.
- `orders` and everything under it: RLS enabled, no anon policies at all
  — reachable only via service-role server routes, exactly as in Braai
  Joint. Customer order-status lookup still requires order number +
  matching phone.

## Customer Flow

**Decision:** the branch lives in the URL, not a cookie or client-side
session. A cookie-based "selected branch" has real problems here — two
tabs open to different branches would fight over one cookie, and a
customer can't bookmark or share a direct link to "order from the
Lansdowne branch." A URL segment avoids both for free and fits Next.js's
file-based routing directly.

1. `/[restaurant-slug]` — restaurant landing page (branding pulled from
   `restaurants`). If the restaurant has more than one active branch,
   show a branch picker (name + address) that links to
   `/[restaurant-slug]/[branch-slug]`; if it has exactly one, redirect
   straight there.
2. `/[restaurant-slug]/[branch-slug]/order` behaves exactly like Braai
   Joint's `/order` today: menu (filtered by `branch_item_availability`),
   basket, checkout — all unchanged logic, now reading the branch from
   the URL params instead of assuming a single global business.
3. Collection slots, the advance-order-day rule, checkout, confirmation,
   and status tracking are all the existing Braai Joint flow verbatim,
   parameterized by `branch_id` (resolved from the URL) instead of
   hardcoded to one business.

## Admin

- Branch-scoped pages — dashboard, orders, kitchen, hours, settings —
  live at `/[restaurant-slug]/[branch-slug]/admin/*`, the same URL-in-path
  approach as the customer flow and for the same reason: a kitchen tablet
  fixed at the Lansdowne branch should be bookmarked permanently to that
  branch's kitchen view, not rely on remembering a UI toggle. The admin
  nav includes a branch switcher (a link, not client state) for owners
  managing more than one branch.
- Menu management is restaurant-wide (matching `menu_items.restaurant_id`,
  not branch), so it lives at `/[restaurant-slug]/admin/menu` — no branch
  segment — with the per-branch availability toggle (via
  `branch_item_availability`) exposed as a per-branch checkbox next to
  each item rather than the page itself being branch-scoped.
- RLS (not the URL) is what actually enforces access — the URL segment is
  routing convenience, never trusted as an authorization boundary; every
  admin route handler still checks the logged-in admin's `restaurant_id`
  independently of what the URL claims.
- Platform admin: reuses the same page components where possible, but
  reachable outside any restaurant's path (e.g. `/platform/admin`) and not
  scoped to a single restaurant. A full platform-admin **console** (create
  restaurant, view cross-tenant activity) is explicitly out of scope for
  this phase — Phase 1 only needs the `role`/`restaurant_id` columns and
  RLS to exist; the platform admin manages restaurant/branch rows directly
  via SQL until Phase 3 builds the console, the same bootstrapping
  approach Braai Joint's README already uses for creating the first admin
  user.

## Error Handling

Everything Braai Joint already handles (full slot, closed business,
unavailable item, advance-order-day violation, invalid phone, empty
basket, duplicate submission, network failure) carries over unchanged,
now scoped per-branch. One new case: a restaurant slug or branch that
doesn't exist/isn't active returns a clear "not found" page rather than a
generic error.

## Testing

- The existing pure-logic unit tests (`test/ordering/*`) need no changes
  — slot generation, the advance-order-day rule, and pricing are already
  branch/restaurant-agnostic (they take hours/settings/basket data as
  plain arguments, never reach into a global business assumption).
- New unit-testable surface: `branch_item_availability` resolution (given
  a branch and the restaurant's full menu, which items are actually
  orderable) and RLS policy logic are the two genuinely new pieces of
  business logic this phase introduces.
- Same manual verification approach as Braai Joint (no live Supabase
  project available in this environment): a checklist covering both
  launch tenants — placing an order at each of the pizza business's two
  branches and confirming Braai Joint's single-branch flow still skips
  the picker correctly.

## Out of Scope (Phase 1)

Per-branch staff accounts (distinct from the restaurant-owner-manages-all-
branches model above), admin UI for creating/editing menu option groups
(still seed-SQL, same as Braai Joint today), platform-admin console UI,
billing/subscriptions, public marketing/signup site, custom domains per
restaurant (path-based routing only), and the AI ordering assistant /
WhatsApp integration originally scoped for Braai Joint's later phases.
