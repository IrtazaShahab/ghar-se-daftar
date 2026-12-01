# Ordering, payments, kitchen and corporate platform

How ordering works end to end, how to set it up, and how to run it. For auth
emails see [`SUPABASE_AUTH_EMAILS.md`](SUPABASE_AUTH_EMAILS.md).

## How it fits together

- **Supabase Auth** handles sign-up, login and password reset (unchanged).
- **Supabase Postgres** is the source of truth for orders, payments, kitchens and
  corporate requests. The Next.js server reads and writes it through **Prisma**.
- **Authorization is enforced on the server.** Every admin/chef page calls a guard
  from `src/lib/auth/guards.ts`, and every server action checks the role again.
  Hiding links is only a convenience.
- **Row Level Security** is enabled on every table
  (`supabase/migrations/20260929120100_order_platform_security.sql`). It protects the
  same data if anyone queries it through the Supabase Data API with the publishable
  key: customers see only their own rows, chefs only their assigned orders, and
  nobody can change their own role. Prisma connects as the table owner, so RLS
  doesn't restrict server code.
- **Database triggers** reject invalid order-status jumps (e.g. `PENDING → DELIVERED`)
  and role changes by non-admins, even if application code had a bug.

### Order lifecycle

```
PENDING → CONFIRMED → PREPARING → READY → OUT_FOR_DELIVERY → DELIVERED
   └──────────┴───────────┴─────────┴──────────┴──→ CANCELLED (reason required)
```

| Step | Who |
| --- | --- |
| Confirm, assign chef/kitchen, out for delivery, delivered, cancel | Admin |
| Accept assignment, start preparation (`CONFIRMED → PREPARING`), mark ready | Assigned chef only |

Every change writes an `OrderStatusHistory` row (who, when, note). The rules live
in `src/lib/orders/status.ts` and the SQL trigger mirrors them.

### Pricing (server-side only)

`src/lib/orders/pricing.ts`: subtotal ≥ Rs. 500 → free delivery, otherwise Rs. 100.
`total = subtotal + delivery − discount`. The browser sends only menu item ids and
quantities. Names and prices come from `MenuOption` in the database
(`src/lib/orders/cart.ts`). Discounts are a hook that currently returns 0.

### Payments

| Method | Status today | Becomes `PAID` when |
| --- | --- | --- |
| Cash on Delivery | Live | Admin marks the order delivered with "cash collected", or records it in `/admin/payments` |
| Easypaisa / JazzCash | Coming soon (configuration required) | A verified provider webhook or server-side verification |
| Debit / Credit Card | Live through Safepay once its keys are set ([setup](#card-payments-safepay)) | The server asks Safepay and the transaction is paid for the exact order amount |
| Bank transfer, Invoice (corporate) | Live | Admin records the payment received |

Online payments can never be marked paid by hand, and a browser redirect is never
treated as proof of payment. An order paid online can be confirmed only after its
payment is `PAID`. A verified payment confirms a pending order automatically, so
a kitchen never cooks an unpaid card order. If money is captured for an order
that was already cancelled, the payment stays `PAID`, is flagged *Refund required*
in `/admin/payments`, and admins are alerted. See
[Card payments (Safepay)](#card-payments-safepay) and
[Connecting an online provider](#connecting-an-online-provider).

Payment rules by order type live in `src/lib/payments/policy.ts`. Standard orders
offer Easypaisa/JazzCash, COD and card. Corporate plans never offer COD. Set
`PREPAYMENT_REQUIRED_ABOVE_PKR` to force online payment for large orders.

### Notifications

`src/lib/notifications/`: each email is recorded in `Notification` with a unique
`dedupeKey`, so it is sent once. Customers get emails for order received,
confirmed, out for delivery, delivered, cancelled and payment received. Admins get
an in-app feed on `/admin`, plus email if `ADMIN_NOTIFICATION_EMAILS` is set. This
includes a *Refund required* alert when an online payment arrives for a cancelled
order (the customer gets no "payment received" email for it). When
`EMAIL_PROVIDER` is not configured, emails are recorded as `SKIPPED` and ordering
still works.

## Routes

| Route | Who | Purpose |
| --- | --- | --- |
| `/checkout` | Customer (login required) | Details → delivery → payment → place order |
| `/order/success?order=GSD-…` | Order owner | Confirmation with items, totals, payment, address |
| `/orders/GSD-…` | Order owner | Live tracking (auto-refreshes every 30 s) |
| `/dashboard/customer/orders` | Customer | Order history with status and payment |
| `/admin` | Admin | Today's orders, pipeline counts, revenue, COD to collect, activity |
| `/admin/orders`, `/admin/orders/[id]` | Admin | Search/filter, full detail and all actions |
| `/admin/payments` | Admin | All payment attempts, provider readiness, record offline payments, re-check online payments with the provider |
| `/admin/customers` | Admin | Customers, order counts, spend |
| `/admin/corporate`, `/admin/corporate/[id]` | Admin | Requests, notes, quotations, corporate payments |
| `/admin/chefs` | Admin | Create chefs from existing accounts, kitchens, activate/deactivate |
| `/chef`, `/chef/orders`, `/chef/orders/[id]` | Chef | Assigned orders only: New / Accepted / Preparing / Ready / Completed |
| `/corporate-order` | Public | Corporate lead form (no payment) |
| `/corporate/quote/<token>` | Company (private link) | Review, accept/decline, choose payment |
| `POST /api/webhooks/payments/<provider>` | Payment provider | Signed webhooks (503 until the provider is configured). Safepay: `/api/webhooks/payments/safepay` |
| `GET /api/payments/return/<provider>` | Customer browser | Re-verifies with the provider, then shows the order. The cancel link adds `&outcome=cancelled` |
| `GET /api/cron/reconcile-payments` | Scheduler (`Bearer CRON_SECRET`) | Re-checks unsettled card payments with the provider (503 until `CRON_SECRET` is set) |

`/dashboard/admin` and `/dashboard/chef` now redirect to `/admin` and `/chef`.

## Setup

### 1. Environment

Copy the new variable names from `.env.example` into `.env.local` and the
deployment environment. The minimum for ordering is the existing `DATABASE_URL`,
`DIRECT_URL`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
(the code now accepts the publishable key or the legacy anon key).

To send order emails with the same Gmail account Supabase uses:

```env
EMAIL_PROVIDER=smtp
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=gharsedaftar.support@gmail.com
SMTP_PASS=<16-character Gmail App Password>
EMAIL_FROM="Ghar Se Daftar <gharsedaftar.support@gmail.com>"
ADMIN_NOTIFICATION_EMAILS=you@example.com
```

Check it without placing an order (local CLI only, there is no web endpoint):

```bash
npm run email:test -- you@example.com --verify   # SMTP login only
npm run email:test -- you@example.com            # also sends 2 sample emails
```

Every email attempt is stored in the `Notification` table with status `SENT`,
`SKIPPED` (with the missing setting) or `FAILED` (with a reason such as an
authentication failure or a rejected recipient). Server logs show one
`[email] …` line per attempt; passwords are never logged.

Card payments need the `SAFEPAY_*` variables. See
[Card payments (Safepay)](#card-payments-safepay).

### 2. Database migrations

Back up the database first (Supabase → Database → Backups).

**If the app's tables already exist** (the database was set up from the previous
`prisma/schema.prisma`), run these in order in **Supabase → SQL Editor**:

1. `supabase/migrations/20260929120000_order_platform_schema.sql`
2. `supabase/migrations/20260929120100_order_platform_security.sql`
3. `supabase/migrations/20261006120000_delivery_riders_service_windows.sql`
   (riders, live tracking, map pins, delivery windows; see
   [DELIVERY_AND_RIDERS.md](DELIVERY_AND_RIDERS.md))

**If the database has none of the app tables yet:** run `npx prisma db push`
(with `DIRECT_URL` set), then run file 2 above.

Then, locally:

```bash
npx prisma generate
npm run seed   # idempotent: menu with stable ids + delivery zones
```

The seed creates menu rows whose ids match `src/data/menu.ts` (e.g.
`menu-monday-a`). Checkout prices come from these rows, so change prices in the
`MenuOption` table (Supabase Table Editor), not in the code. Re-running the seed
never overwrites prices.

Both SQL files were tested on PostgreSQL against the previous schema with
existing rows. Legacy `DRAFT` orders become `PENDING` and receive an order number.

### 3. Create the first admin

Admins can only be created with direct database access. There is no sign-up path
to admin, and the database blocks role changes made through the API.

1. Sign up normally at `/signup` and confirm the email.
2. In **Supabase → SQL Editor**, run:

   ```sql
   update public."User" set role = 'ADMIN' where email = 'you@example.com';
   ```

3. Log out and back in. You land on `/admin`.

To remove admin access later: `update public."User" set role = 'CUSTOMER' where email = '…';`

### 4. Create and assign a chef

1. The chef signs up at `/signup` with their own email and confirms it.
2. Admin → **Chefs & Kitchens** → *Add a chef*: enter that email, display name,
   area and specialty. The account becomes a chef with a first kitchen.
   (Add more kitchens from the chef's card.)
3. Open an order in **Admin → Orders**, confirm it, choose the chef/kitchen under
   *Kitchen & chef* and click **Assign chef**.
4. The chef logs in, lands on `/chef`, accepts the order, starts preparation and
   marks it ready. Admin then marks it out for delivery and delivered.

Deactivating a chef removes their kitchen access and hides them from assignment.

## Testing locally

```bash
npm install
npm run dev
```

Accounts needed: one customer, one admin (step 3), one chef (step 4). Use three
browsers or private windows.

**A. Signup:** `/signup` → confirmation email → click the link → you land on `/`
signed in (account menu visible). No email is sent on later logins.

**B. Returning user:** `/checkout` while logged out → "Log in to continue" →
after login you return to `/checkout`. Plain login → `/` (customers), `/admin`
(admins), `/chef` (chefs).

**C. COD order:** add one Rs. 350 meal → checkout shows Subtotal Rs. 350, Delivery
Rs. 100, Total Rs. 450. Add a second meal → Delivery FREE. Choose Cash on
Delivery → Place Order → confirmation page (Payment: Cash on Delivery, Pending,
amount to collect) → **Track Order**. As admin: the order is on `/admin` → confirm →
assign chef. As chef: accept → start preparation → mark ready. As admin: out for
delivery → *Mark delivered · cash collected* → payment becomes Paid. The customer's
tracking page shows every step.

**D. Card (Safepay sandbox):** with sandbox keys set
([setup](#card-payments-safepay)), choose Debit / Credit Card → Place Order →
Safepay's hosted page shows the same total → pay with one of Safepay's sandbox
test cards → you return to `/orders/GSD-…` with payment Paid and the order
Confirmed. Run it again and click cancel on Safepay's page: the order page says
the card payment was cancelled, the order stays Pending and unpaid, and admin
can't confirm it.

**E. Easypaisa and JazzCash:** they appear as "Coming soon" and can't be
selected. `/admin/payments` lists the missing configuration for each. Their
webhooks return 503.

**F. Corporate:** submit `/corporate-order` → reference shown → the request appears
in `/admin/corporate` → open it, set *Contacted*, create a quotation → **Send to
company** (emailed, and the link is shown on the page) → open the link → Accept →
choose Bank transfer → as admin, *Record payment received* → request shows
*Plan active*.

**G. Authorization:** as a customer, open `/admin` or `/chef` → Access denied. As a
chef, `/admin` → Access denied. Open another customer's `/orders/GSD-…` → Order not
found. As another chef, open `/chef/orders/<id>` for an order not assigned to you → 404.

**Double submit:** double-click Place Order. The button disables immediately and
the server's idempotency key returns the same order, so only one is created.

## Card payments (Safepay)

Cards are paid on Safepay's Hosted Checkout, so card numbers never reach this
app. The code is in `src/lib/payments/providers/safepay/`, and the rules for
applying a result are in `src/lib/payments/settlement.ts`. It uses the
`@sfpy/node-core` SDK pinned at `0.3.7`. Safepay's online docs show method names
this version doesn't have, so check the SDK itself before upgrading it.

### How a card payment works

1. **Checkout.** The server creates a Safepay session for the order total, gets
   a short-lived checkout token and redirects the customer to Safepay. Safepay
   amounts are in paisa (Rs. 450 is sent as `45000`). The order is `PENDING`, its
   payment is `PROCESSING`, and the Safepay tracker id (`track_…`) is saved as the
   payment's provider reference. If Safepay can't start the session (it's given 15
   seconds), the order is still saved, its payment is marked `FAILED`, and the
   customer sees the confirmation page.
2. **Return, cancel and webhook.** Each of these only tells the server *when* to
   check. The server then asks Safepay for the tracker itself, and only that
   answer counts. Query strings and webhook bodies are never trusted.
3. **Result.**

   | Safepay tracker state | Payment | Order |
   | --- | --- | --- |
   | `TRACKER_ENDED` with the exact amount and currency | `PAID` | `PENDING` → `CONFIRMED` |
   | `TRACKER_ENDED` with a different amount or currency | `FAILED` (reason recorded) | Unchanged |
   | `TRACKER_CANCELLED`, `_EXPIRED`, `_VOIDED`, `_REVERSED` | `FAILED` | Unchanged |
   | Anything else (e.g. a declined card the customer can retry) | `PROCESSING` | Unchanged |

   A settled payment (`PAID` or `REFUNDED`) is never changed again. Retried
   webhooks are ignored by Safepay's event id, and when the return and the
   webhook arrive together only one of them applies the result. A result for an
   earlier tracker (the customer has since started a new attempt) is ignored.
4. **Safety net.** If both the browser return and the webhook are missed, a card
   payment that is still `PENDING`/`PROCESSING` is re-checked with Safepay:
   - when the customer opens or refreshes their order page (at most every 20 s);
   - by an admin on `/admin/payments`: **Recheck with Safepay** on one payment,
     or **Recheck all unsettled online payments**;
   - by the scheduled job `GET /api/cron/reconcile-payments` (see *Reconciliation*).

   All of these settle through the same code as the return and webhook, so a
   payment is still only ever marked paid from Safepay's own record.

### Unpaid, cancelled and abandoned card payments

- **Cancelled on Safepay / card declined / customer came back without paying:**
  the order stays `PENDING` and is never sent to the kitchen (an online order can
  be confirmed only once its payment is `PAID`). The order page explains this and
  shows **Complete payment**.
- **Complete payment** (`src/lib/payments/resume.ts`) never creates a second
  charge. It first asks Safepay about the current tracker:
  - paid → the order is confirmed, no new checkout;
  - still open → the customer goes back to the **same** tracker (a tracker can
    be paid only once);
  - cancelled/expired, or checkout never started → a new tracker on the same
    payment record (the old one is kept in `metadata.previousReferences`), with a
    compare-and-set so two clicks or tabs can't open two attempts;
  - paid but not accepted (amount mismatch) → refused; an admin must look.

  It is offered only while the order is `PENDING` and its delivery day hasn't
  passed.
- **Abandoned:** nothing is cancelled automatically. The order stays `PENDING`
  with payment `PROCESSING` until the customer pays, Safepay expires the tracker
  (payment `FAILED`), or an admin cancels the order. If money arrives after a
  cancellation it is flagged **Refund required** (see *Refunds*).

### Reconciliation

`GET /api/cron/reconcile-payments` re-checks up to 20 card payments that are
unsettled, created in the last 7 days and untouched for 5 minutes. It needs
`CRON_SECRET` (16+ characters) and the header `Authorization: Bearer <CRON_SECRET>`,
returns counts only, and answers 503 while `CRON_SECRET` is unset.

To run it on Vercel, set `CRON_SECRET` in the project's environment variables and
add a `vercel.json` (not included, so the deployment configuration is unchanged
until you choose to):

```json
{ "crons": [{ "path": "/api/cron/reconcile-payments", "schedule": "0 * * * *" }] }
```

Hobby plans allow cron jobs once a day only (use e.g. `"0 3 * * *"`); Pro plans
allow the hourly schedule above. Any external scheduler that sends the header
works too. The webhook remains the primary path; this is a backstop.

### Sandbox setup

1. Sign in to the sandbox dashboard (<https://sandbox.api.getsafepay.com/dashboard>)
   and copy the API key and secret key from **Developers**.
2. Add them to `.env.local`:

   ```env
   SAFEPAY_ENVIRONMENT=sandbox
   SAFEPAY_HOST=https://sandbox.api.getsafepay.com
   SAFEPAY_PUBLIC_KEY=sec_…      # the API key; it is the public merchant key despite the prefix
   SAFEPAY_SECRET_KEY=…          # sent only as a server-side header
   SAFEPAY_WEBHOOK_SECRET=…      # optional in sandbox, required in production
   ```

   `PAYMENT_ENVIRONMENT` is not used by Safepay.
3. Check the setup from a terminal (sandbox only, no database writes):

   ```bash
   npm run safepay:check                        # validates the config, creates a Rs. 100 test session, prints its checkout URL
   npm run safepay:check -- --amount 450        # same for Rs. 450
   npm run safepay:check -- --tracker track_…   # what Safepay reports for an existing tracker
   ```

4. Restart `npm run dev`. `/admin/payments` shows Safepay as *Live. Sandbox: test
   cards only, no real money moves*, and checkout offers Debit / Credit Card.

**Webhooks locally:** Safepay can't reach `localhost`, so in local testing the
payment is settled when the browser returns to `http://localhost:3000` (or, if
that return is missed, when the order page re-checks). Local development must run
on port 3000: the return link is built from `NEXT_PUBLIC_APP_URL`, and a mismatch
(e.g. `:3100`) sends the customer back to a port nothing listens on, leaving a
paid order `PROCESSING`. To test webhooks, use a deployed
preview (sandbox keys are allowed there) or a tunnel. Register
`https://<domain>/api/webhooks/payments/safepay` in the Safepay dashboard and put
that endpoint's shared secret in `SAFEPAY_WEBHOOK_SECRET`. Safepay signs webhooks
with HMAC-SHA512 in the `X-SFPY-SIGNATURE` header. A bad or missing signature gets
401, and nothing is fetched from Safepay.

### Safeguards

- `SAFEPAY_HOST` must be exactly the host for `SAFEPAY_ENVIRONMENT`
  (`https://sandbox.api.getsafepay.com` or `https://api.getsafepay.com`). Every
  tracker Safepay returns is also checked against that environment.
- The production Vercel deployment (`VERCEL_ENV=production`) refuses sandbox keys,
  so real customers can't "pay" with test cards.
- Production requires `SAFEPAY_WEBHOOK_SECRET`. A customer who closes the tab after
  paying is confirmed only by the webhook.
- All keys are server-only (never `NEXT_PUBLIC_*`). Configuration errors name the
  variable, never its value, and Safepay responses are validated without echoing
  their contents into logs.

### Refunds

Refunds are not automated. `/admin/payments` marks any card payment that is
`PAID` on a cancelled order with **Refund required: order cancelled**. When the
payment arrives *after* the order was cancelled, admins also get a feed entry and
an email. Issue the refund from the Safepay dashboard.

### Going live

All card payments go to ONE Ghar Se Daftar Safepay merchant account, and Safepay
settles them into the ONE bank account linked to that account. There are no
split payments, sub-merchants or chef payouts in the app; chefs are paid outside
it. Safepay pays out the net amount (the payment minus its fee and the tax on
that fee, and any withholding it is required to deduct), so a Rs. 450 order
doesn't settle as Rs. 450.

1. Safepay approves the **live** merchant account (KYC documents, website
   checklist, settlement bank account certificate). The live account is separate
   from the sandbox account and has its own keys.
2. In the live dashboard: **Developers → API** for the keys; **Developers →
   Endpoints → Add an endpoint** for
   `https://<your-domain>/api/webhooks/payments/safepay` (HTTPS), then copy its
   shared secret.
3. In Vercel → Environment Variables → **Production** only, set
   `SAFEPAY_ENVIRONMENT=production`, `SAFEPAY_HOST=https://api.getsafepay.com`,
   `SAFEPAY_PUBLIC_KEY`, `SAFEPAY_SECRET_KEY`, `SAFEPAY_WEBHOOK_SECRET`, and
   `CRON_SECRET` if you schedule reconciliation. Keep the sandbox values in
   Preview and `.env.local`. Redeploy.
4. `/admin/payments` must show *Live. Production: real card payments…*. If it
   shows *Configuration required*, it names the missing variable.
5. Place one small real card order, check that it turns Paid and Confirmed and
   that the webhook was received (a `PaymentEvent` row), then refund it from the
   Safepay dashboard.

Before going live, confirm with a real sandbox webhook delivery that it's
accepted (200, not 401). Safepay's docs don't say exactly which bytes are signed,
so the app accepts an HMAC of the raw body, the re-serialised JSON, or its `data`
object, always with the secret.

## Connecting an online provider

Everything around the provider is in place: the payment rows, the webhook and
return routes, signature verification, de-duplication of webhook events, and
amount checks. Card payments already use this through Safepay (above), which is a
worked example. Easypaisa and JazzCash still need their provider-specific API
calls, which need merchant credentials and the provider's documentation.

1. Get merchant/sandbox credentials and the integration guide (Easypaisa or
   JazzCash).
2. Set the provider's variables (see `.env.example`). Server-only, never `NEXT_PUBLIC_*`.
3. In `src/lib/payments/providers/online.ts`, implement for that provider:
   - `initializePayment` – create the transaction via the provider API and return
     `{ kind: "redirect", redirectUrl, providerReference }` (or `form_post`).
   - `verifyPayment` – query the provider for the transaction's real status.
   - `handleWebhook` – verify the signature over the raw body
     (`assertValidHmacSignature` or the provider's hash scheme) and return the
     event id and verified status.
   - `refundPayment`.
   Then set `implemented: true`.
4. Register the webhook URL with the provider:
   `https://<your-domain>/api/webhooks/payments/<provider-id>`.
5. Test in sandbox: a successful payment turns `PAID` only after the webhook or
   verification; re-sent webhooks are ignored; a wrong amount is marked `FAILED`.

Checkout offers the method automatically once `getStatus()` reports `ready`.
Raw card numbers, CVV, expiry dates and wallet PINs must never reach this app;
customers enter them on the provider's hosted page.
