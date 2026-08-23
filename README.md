# The Braai Joint — Online Ordering (Phase 1)

Mobile-first pay-on-collection ordering site for The Braai Joint, Kenwyn,
plus an admin/kitchen back office. Built with Next.js 16 (App Router),
TypeScript, Tailwind CSS v4, and Supabase (Postgres + Auth + Storage).

This is **Phase 1** only: menu browsing, basket, checkout, order creation,
order status tracking, and the full admin back office (dashboard, order
management, kitchen view, menu management, hours, settings). The AI
ordering assistant, WhatsApp Business API notifications, customer order
history/reorder, QR code generator, and analytics beyond the basic
dashboard cards are later phases — see
`docs/superpowers/specs/2026-08-22-phase1-ordering-design.md`.

## Preview without Supabase

`npm run dev` works immediately with **no setup at all**: if
`NEXT_PUBLIC_SUPABASE_URL` isn't set, the whole app (menu, checkout, order
creation, order status, and every admin page) automatically runs against a
temporary in-memory mock backend instead — a gold "PREVIEW MODE" banner
shows at the top of every page as a reminder. Admin login accepts any
email/password in this mode, and menu image "uploads" just preview locally
in the browser tab. Data is seeded with the full real menu and lives in a
file in the OS temp directory, so it survives across requests/pages but
resets whenever the dev server restarts.

This is throwaway scaffolding for local preview only — remove
`src/lib/mock/` and the `if (MOCK_MODE) ...` branches it's referenced from
once a real Supabase project is wired up, if you'd rather not carry it long
term.

## Setup (real Supabase backend)

1. Create a Supabase project at [supabase.com](https://supabase.com).
2. In the Supabase SQL editor, run `supabase/migrations/0001_schema.sql`,
   then `supabase/seed.sql`.
3. Create your first admin user: Supabase Dashboard → Authentication →
   Add User (email + password). Copy the new user's UUID, then in the SQL
   editor, create a platform admin (sees/manages every restaurant — a
   `restaurant_owner` row needs a matching `restaurant_id`, so it isn't a
   usable bootstrap for a brand-new project with no restaurant to scope it
   to yet):
   ```sql
   insert into admins (id, display_name, role, restaurant_id)
   values ('<user-uuid-from-dashboard>', 'Platform Admin', 'platform_admin', null);
   ```
4. Copy `.env.example` to `.env.local` and fill in (Supabase project
   settings → API):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` — the **service_role** secret key. Never
     commit this or prefix it `NEXT_PUBLIC_` — it must stay server-only.
5. Install dependencies and run the dev server:
   ```bash
   npm install
   npm run dev
   ```
   Visit `http://localhost:3000`.
6. Deploy to Vercel: import the repo, set the same three env vars in the
   Vercel project settings, deploy.

## Scripts

- `npm run dev` — start the dev server
- `npm run build` — production build
- `npm run start` — run the production build
- `npm run lint` — ESLint
- `npm run test` — Vitest unit tests (pure business logic; no database
  required)

## Manual verification checklist

Run this once against a live Supabase project — the unit tests cover the
pure business logic (slot generation, Snoek date rule, pricing), but
order creation, RLS, and admin flows need a real database, which this
build environment did not have access to.

**Customer**
- [ ] Browse menu, open an item, required options block "Add to Basket"
      until selected
- [ ] Add/remove/change quantity in basket; sticky bar total matches
- [ ] Checkout: invalid phone shows inline error; empty name blocks submit
- [ ] Pick a Friday/Saturday slot; confirm order; see BJ-#### confirmation
      with correct total
- [ ] Add a Snoek item; verify the earliest offered date is 2+ days out
      and the advance-notice message shows
- [ ] Track order via `/order/status` with correct number+phone; wrong
      phone shows "not found"

**Admin**
- [ ] Log in at `/admin/login`; a non-admin auth user is redirected back
      to login
- [ ] Dashboard counts match today's actual orders
- [ ] Accept → Preparing → Ready → Collected transitions persist and show
      in the Kitchen view
- [ ] Toggle a menu item unavailable; confirm it disappears from `/order`
- [ ] Upload a menu item image; confirm it's publicly visible
- [ ] Change slot duration/max-per-slot in Hours; confirm
      `/order/checkout` reflects it immediately
- [ ] Fill every slot on a given day/time; confirm it shows FULL and a
      10th order to that slot is rejected server-side even if attempted
      directly against the API
- [ ] Turn off "Accepting Orders"; confirm checkout shows the closed
      message

## Architecture notes

- **Collection slots are computed live**, not stored per-date — they're
  derived from `business_hours` + `date_overrides` + `slot_duration_minutes`
  at request time, so admin changes to hours take effect immediately.
- **All writes and any read that could leak customer data go through
  server-side Route Handlers** using the Supabase service-role key. The
  browser only talks to Supabase directly for public menu reads (RLS-scoped
  to available items) and for admin auth/session/Storage upload calls.
- **Order totals are always recomputed server-side** from the database at
  order creation — the client-submitted total is never trusted.
- See `docs/superpowers/specs/2026-08-22-phase1-ordering-design.md` for
  the full design rationale and `docs/superpowers/plans/2026-08-22-phase1-ordering.md`
  for the implementation plan this was built from.

## Known deviations from the original implementation plan

- **Next.js 16, not 14**: `create-next-app@latest` installed Next.js 16.
  Notable breaking changes handled: `middleware.ts` → `src/proxy.ts`
  (exported `proxy` function, not `middleware`); all `params`/`cookies()`
  access is `async`/`await`.
- **Tailwind v4, not v3**: the scaffold uses Tailwind's CSS-first config —
  there is no `tailwind.config.ts`. The brand palette (charcoal, cream,
  brand-red, brand-gold) is defined via `@theme` in `src/app/globals.css`.
- **shadcn/ui was not installed** — every component in this build is
  hand-written with Tailwind utility classes, so there was nothing for it
  to provide.
- **No RPC-based atomic order numbering** — `business_settings.order_number_next`
  is incremented with a plain read-then-update in the order-creation route.
  This is a deliberate simplification for a single-counter takeaway's order
  volume (see the comment in `src/app/api/orders/route.ts` / the design
  spec's order-numbering decision) rather than adding an untested stored
  procedure.
