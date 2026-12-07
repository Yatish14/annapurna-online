# Annapurna Online Services

Website, printout uploads (Annapurna Graphics and Internet), an expense tracker for the shop's own vehicles, WhatsApp car-booking bot and admin dashboard, built with Next.js.

| URL | What it is |
|---|---|
| `/` | Landing page |
| `/login` | Dashboard sign-in by mobile number (linked from the site's footer, hidden from search engines) |
| `/print` | Customers upload documents to print (opened by scanning the counter QR code) |
| `/print/order/…` | The customer's confirmation: order number to show at the counter, and its status |
| `/admin` | Opens **Printout → Orders** |
| `/admin/print` | Printout → Orders: files with the customer's options, Print button, mark collected, pause uploads |
| `/admin/print/qr` | Printout → QR poster for the counter (print it or download the QR code) |
| `/admin/print/activity` | Printout → Activity (admins and the super admin only) |
| `/admin/expenses` | Expense Tracker → Overview: money in and out for a month, what customers still owe, what drivers are still owed, figures per vehicle |
| `/admin/expenses/bookings` | Expense Tracker → Bookings: list with tabs and search; **New booking**; each booking's page has payments, fuel, other expenses (tolls, parking…) and its history |
| `/admin/expenses/repairs` | Expense Tracker → Repairs: a month's repairs and servicing over every vehicle (or one), each vehicle's total, and **Add repair** |
| `/admin/expenses/fastag` | Expense Tracker → FASTag: a month's FASTag recharges over every vehicle (or one), and **Add recharge** |
| `/admin/expenses/emi` | Expense Tracker → EMI & insurance: every vehicle's loan and policy, reminders, **Mark EMI paid** and **Renew policy** |
| `/admin/expenses/fleet` | Expense Tracker → Vehicles & drivers. Each vehicle has its own page (rename, switch off, loan/EMI, insurance, fuel, repairs, FASTag, bookings); each driver too (`/admin/expenses/fleet/drivers/…`: edit, switch off, earned, paid, still to pay, payments, bookings) |
| `/admin/expenses/reports` | Expense Tracker → Reports: a month's bookings, customers, drivers and vehicles reports in tabs (or all of them in the All tab), each downloadable as a PDF |
| `/admin/expenses/activity` | Expense Tracker → Activity (admins and the super admin only) |
| `/admin/cars` | Car Bookings (hidden from the sidebar: only legal with yellow-plate cars; pages kept, see `components/admin/Sidebar.tsx`) → Overview: counts, enquiries needing attention, fleet status, upcoming trips |
| `/admin/cars/bookings` | Car Bookings → all enquiries and bookings, with filters and actions |
| `/admin/cars/calendar` | Car Bookings → month calendar for each car |
| `/admin/cars/activity` | Car Bookings → Activity (admins and the super admin only) |
| `/admin/assistant` | Annapurna Assist, the AI assistant (admins ask; viewers can look); each saved chat at `/admin/assistant/<id>` |
| `/admin/assistant/usage` | Assistant usage: tokens, answer times and what it would cost on the paid tier (super admin only) |
| `/admin/users` | Users & roles (admins and the super admin only) |
| `/admin/account` | My account: change your own password (everyone) |
| `/api/whatsapp/webhook` | Callback URL for the WhatsApp Cloud API |
| `/api/cron/print-cleanup` | Daily job (vercel.json) that deletes customers' files after 3 days |

## Run it locally

Requires Node.js 20+ and Docker Desktop (for the local database).

```bash
npm install
npm run db:up      # starts the local database (Docker); it keeps running in the background
npm run db:fresh   # wipes it and fills it with sample data and three sign-ins (run it any time)
npm run dev
```

- Website: http://localhost:3000
- Dashboard: http://localhost:3000/login. `db:fresh` prints the sign-ins (super admin, admin and viewer).

### Local database

Work on your computer uses **its own database**, never the real data on Neon:

- `.env.local` has `DATABASE_URL=postgresql://annapurna:annapurna_local@localhost:5433/annapurna`, the Postgres in Docker ([docker-compose.yml](docker-compose.yml)). Only this computer can reach it, and its data stays in a Docker volume between restarts.
- The dashboard shows a **Local data** badge in the sidebar (and **Local** on phones) whenever it isn't using Neon. No badge means real data.
- Safety: `db:fresh`, `db:seed` and `db:seed-expenses` refuse to run if `DATABASE_URL` points at Neon. `db:migrate` and `super-admin` say which database they're using before they start.
- The database is on port 5433 (5432 is often another project's Postgres). To use another port, put `ANNAPURNA_DB_PORT=<port>` in a `.env` file (Docker Compose reads it; it's kept out of git) and use the same port in `DATABASE_URL`.
- You can open the database in any Postgres app (pgAdmin, DBeaver, the VS Code PostgreSQL extension): host `localhost`, port `5433`, database and user `annapurna`, password `annapurna_local`.

| Command | What it does |
|---|---|
| `npm run db:up` | Starts the local database (needs Docker Desktop running) |
| `npm run db:down` | Stops it; the data is kept |
| `npm run db:fresh` | Wipes the local database, then adds sample bookings, expenses and three sign-ins (the super admin's password comes from `LOCAL_SUPER_ADMIN_PASSWORD` in `.env.local`, default `testpass123`) |
| `npm run db:seed` / `db:seed-expenses` | Adds or refreshes only the samples (`-- --clear` removes them) |
| `npm run kb:ingest` | Puts Annapurna Assist's help guides (`knowledge/*.md`) into the database with their embeddings (Gemini, free tier). Run it after `db:fresh` and after editing a guide; unchanged sections aren't embedded again. Not business data, so it's allowed on any database |

The automated tests (`npm run test:e2e`, Playwright, run in the Google Chrome installed on this computer) use `DATABASE_URL=pglite:./.data/pglite-test`, a built-in database stored in a folder (no Docker needed), and the assistant's fake models (`ASSISTANT_FAKE=1`), so they never call Google. They start their own server on port 3100, so `npm run dev` can keep running. `tests/drafts.spec.ts`, `chats.spec.ts`, `checkpointer.spec.ts`, `kb.spec.ts`, `usage.spec.ts`, `privacy.spec.ts` and `evals.spec.ts` need no browser: they test the assistant's code itself (a draft never writes; Confirm writes exactly once, even pressed five times at once; saved chats, history, titles and search; LangGraph's checkpointer compared with our saved chats, `docs/assistant-checkpointer.md`; the help search with pgvector; the usage log and costs; privacy-first mode; the eval graders), with the fake models and in their own throwaway database, `.data/pglite-unit` (`tests/unitDb.ts`). Docker runs Postgres 17, Neon's default (your Neon project's version is under Neon → Settings).

## Using Neon (online database)

1. Create a free project at https://neon.tech and copy its connection string.
2. Set `DATABASE_URL` to it in your hosting settings (Vercel). Keep it out of `.env.local`, so local work never uses the real data.
3. Create the tables: `npm run db:migrate`. This is safe to run again at any time, and needed after a change to `db/schema.sql`.
4. Create the super admin: `npm run super-admin -- create --name "…" --mobile …`. You only do this once.

For steps 3 and 4 (and `super-admin -- reset-password`), give the Neon address for that one command only. It takes priority over `.env.local`, and the script says "NEON, the real data" before it starts:

```powershell
$env:DATABASE_URL = "postgresql://…neon.tech/neondb?sslmode=require"; npm run db:migrate; Remove-Item Env:DATABASE_URL
```

## Settings (`.env.local`)

All keys are listed in [.env.example](.env.example). `.env.local` is in `.gitignore`, so never commit real values.

| Key | Where to get it |
|---|---|
| `DATABASE_URL` | On the live site: the Neon connection string (hosting settings). On your computer: the Docker database (see Local database above) |
| `SESSION_SECRET` | Any random 32+ characters (already generated in `.env.local`) |
| `BLOB_STORE_ID` | Added by Vercel when you connect a Blob store (see Printout below); Vercel signs in with OIDC. On your computer, files are kept in `.data/uploads` instead |
| `CRON_SECRET` | Optional, any random string: only Vercel's scheduler can then run the clean-up job |
| `WHATSAPP_TOKEN` | Meta → your App → WhatsApp → API Setup (temporary, lasts 24 h) or a System User token (permanent, see below) |
| `WHATSAPP_PHONE_NUMBER_ID` | Same page, "Phone number ID". This is not the phone number itself. |
| `WHATSAPP_APP_SECRET` | Meta → your App → App settings → Basic → App secret |
| `WHATSAPP_VERIFY_TOKEN` | Any random string; Meta asks for the same value when you save the webhook (already generated) |
| `WHATSAPP_DRY_RUN` | `1` prints outgoing WhatsApp messages in the terminal instead of sending them |

## Connect WhatsApp

### 1. Give your computer a public URL (local testing only)

Meta can't reach `localhost`. While `npm run dev` is running, open a second terminal:

```bash
npx cloudflared tunnel --url http://localhost:3000
```

It prints a URL such as `https://random-words.trycloudflare.com`. The URL changes every time you run the command. After deployment, use your real site URL instead.

### 2. Set the webhook in Meta

Go to Meta for Developers → your App → WhatsApp → **Configuration**:

- **Callback URL:** `https://<your-url>/api/whatsapp/webhook`
- **Verify token:** the `WHATSAPP_VERIFY_TOKEN` value from `.env.local`
- Click **Verify and save**, then under **Webhook fields** subscribe to **messages**.

Send "Hi" to your business number from WhatsApp. The bot should reply with the menu.

### 3. Create the two message templates

The "booked" and "not available" messages may be sent more than 24 hours after the customer's last message, so WhatsApp requires approved templates for them. In **WhatsApp Manager → Message templates → Create template**, choose category **Utility** and language **English**. If you pick "English (US)" instead, set `WHATSAPP_TEMPLATE_LANG=en_US`.

**Name:** `booking_confirmed`

```
Hello {{1}}, your car booking is confirmed! ✅

Ref: {{2}}
Car: {{3}} with driver
Dates: {{4}}
Passengers: {{5}}
Pickup: {{6}}

Our team will contact you before your trip. For help, call 99498 10683.
```

Sample values: `Ravi` · `AN-1001` · `Kia Carens` · `12 Oct – 13 Oct 2026 (2 days)` · `5 adults + 2 children` · `Bus stand, Main Road`

**Name:** `booking_unavailable`

```
Hello {{1}}, sorry, the {{2}} is not available for {{3}} (Ref: {{4}}).

Reply menu to choose other dates, or call 99498 10683 for help.
```

Sample values: `Ravi` · `Kia Carens` · `12 Oct – 13 Oct 2026 (2 days)` · `AN-1001`

Until a template is approved, the dashboard falls back to a plain message. WhatsApp only delivers that within 24 hours of the customer's last message. If neither can be sent, the booking shows the error and a **Resend message** button.

### 4. Permanent access token (before going live)

The token on the API Setup page expires after 24 hours. To get a permanent one:

1. Open Meta Business Settings → **Users → System users** and add an Admin system user.
2. **Assign assets**: give it your App and your WhatsApp account (full control).
3. **Generate token**: choose your App, set expiry to **Never**, and tick `whatsapp_business_messaging` and `whatsapp_business_management`.
4. Put the token in `WHATSAPP_TOKEN`.

## Printout

Customers scan the QR code at the counter (**Printout → QR poster** in the dashboard), upload one or more files on `/print`, choose **colour or black & white, single or double-sided, pages** (not for photos) and **copies** for each file, and get an order number like **P-1042** to show at the counter.

The QR code holds the short link `HTTPS://<site>/P`, which redirects to `/print`. It is a plain code (square corners, no logo, error correction M) and the link is in capitals, which QR codes store more compactly: fewer, bigger squares, so old and cheap phone cameras can read it too. Phones always show the link and wait for a tap before opening it; that can't be skipped.

- **Accepted files:** PDF, Word, Excel, PowerPoint, OpenDocument, RTF, text/CSV and photos (JPG, PNG, WebP, GIF, BMP, HEIC, TIFF). ZIP and other archives, programs and web pages are refused. Up to 10 files of 25 MB each per order. The server also checks each file really is what its name says.
- **Printing:** the **Print** button opens the browser's print dialog with the file exactly as uploaded, and shows the customer's options to choose in the dialog. PDFs, photos and text files print straight from the dashboard. Word, Excel, PowerPoint and iPhone (HEIC) photos are downloaded instead, to open and print in their app.
- **Status:** an order becomes *Printed* once each file has been printed, then *Collected* when you mark it. The customer's confirmation page shows the current status.
- **Privacy:** the print page shows a short privacy note before customers send anything. Files are stored privately (only signed-in dashboard users can open them) and are **deleted 3 days after upload**, by the daily job and whenever the Orders page is opened. If a customer asks, an admin can press **Delete files now** on the order; the order record is kept.
- **Pause uploads** on the Orders page when the shop is closed; the print page then asks customers to come to the counter.
- **Limits against abuse:** 60 uploads and 20 orders per network per hour, 300 uploads per day in total.

### Set up file storage on Vercel (once)

1. Vercel → your project → **Storage** → **Create** → **Blob** → choose **Private** → connect it to the project. Vercel adds `BLOB_STORE_ID` and the app signs in with OIDC, so no token is needed.
2. Optional: add `CRON_SECRET` (any random string) under Settings → Environment Variables.
3. Run `npm run db:migrate` against Neon once, to create the new tables.
4. Redeploy. Then print the poster from **Printout → QR poster**.

The free Blob plan has monthly limits on storage and uploads; check usage under Vercel → Storage. Deleting files after 3 days keeps storage small.

## Expense Tracker

Records the shop's own vehicle bookings and what each one earned and cost. Separate from the WhatsApp car bookings.

- **Vehicles & drivers:** add vehicles (a name, cars only for now) and drivers (name and mobile number) on the list; open one to edit it, switch it off or delete it. One that already has bookings can't be deleted, only switched off: it disappears from new bookings and keeps its history. A driver's page shows what they earned, were paid and are still owed, with each payment and booking; it can be narrowed to **a month** (with arrows to step through months) or **dates from–to**: bookings that start in that time, and payments made in it.
- **New booking:** customer name and mobile, vehicle, driver, start and end date, pickup state and city, drop state and city, and who referred the customer (optional). For a **round trip** the drop is the pickup city, and the form asks where the vehicle went instead. The city list depends on the state; a place that isn't in the list can be typed in. The total, advance, driver's amount and starting odometer can be entered now or later.
- **Customer name** (new and edit booking) lists everyone who has booked before, one per mobile number, most recent first, like the city box: type part of a name or number to find them, and picking one fills in their mobile number too. A name that isn't in the list is kept with **+ New customer** (the cursor moves to the mobile number). Under the box it says whether it's an existing customer or a new one.
- **Customers who still owe** (Overview): 6 bookings per page with page buttons (Page 1 of 2 · 9 bookings), and a search box for the customer's name or mobile number. Searching and changing page keep the month being viewed and your place on the page.
- **Discount:** in **Money, fuel and km** (new and edit booking), **+ Add a discount** opens a card (`components/expenses/DiscountField.tsx`): the amount with a **₹ / %** switch in the box (a percentage is worked out in rupees and saved in rupees), quick picks, an optional reason with one-tap suggestions, and a small bill showing the total, the discount and what the **Customer pays** as you type. One discount per booking. The customer then owes total − discount − received: the balance, the Paid / Partly paid badge, the Payment due tab, the Overview's "To collect", the reports, the expense statement PDF and the WhatsApp message all use it (`payableOf` / `balanceOf` in `lib/expenses/trips.ts`; the rules in `lib/expenses/discountInput.ts`). On the booking's page, the Customer payments panel shows the discount with **Remove**, and **Settle the rest as discount** turns the balance still due into discount (after a confirm popup) so the booking is fully paid. A discount needs a total, can't be more than it, and can't leave the customer owing less than they've paid; the total can't be lowered below it. Every change is in the booking's History. Profit is on money received, so a discount lowers it; **Billed** in the Overview and reports is the totals less discounts, with the discounts shown on their own. Annapurna Assist reads discounts in every booking it looks at, can add one to a new booking (`draft_booking`), and prepares discounts on existing bookings with `draft_discount` (amount, %, settle the rest, or remove; a card with Confirm, like payments).
- **Edit booking:** the same form, including **Money, fuel and km**: the total, driver amount and km show as saved and can be changed. A payment received or fuel filled in there is added as a new entry (the form shows what is received and the fuel so far); correcting or removing an existing payment or cost is done on the booking's page.
- **Loan (EMI) and insurance**, on the **EMI & insurance** page (all vehicles) and on each vehicle's page:
  - *Loan:* bank or finance company, EMI amount, due day, first and last EMI month. **Mark EMI paid** records a month's EMI (one per month); the page shows EMIs paid, left and still to pay, and whether this month's is paid, due or overdue.
  - *Insurance:* company, policy number, premium, valid from/to. **Renew policy** fills in the next year's dates and records the premium as paid.
  - The Overview shows **reminders** for this month's unpaid EMIs and for insurance that has expired or expires within 30 days.
  - EMI and insurance payments count as vehicle costs: in Money out and each vehicle's monthly profit on the Overview (not in a single booking's profit).
- **Clashes:** a vehicle can't have two bookings on the same days (the database refuses it too). A driver who is already on another booking gets a warning, and you can save anyway.
- **On the booking's page:**
  - odometer readings at start and end (km travelled is worked out), or with **Enter km directly** switched on, just the km travelled; plus the total from the customer and the amount for the driver
  - **Expense statement (PDF):** a one-page PDF for the customer from Annapurna Tours & Travels, with the total, each payment received (date and how it was paid) and the balance to pay, or "Fully paid". It's called an expense statement, never an invoice or bill (no GST registration), and only shows amounts: no vehicle, driver, route or payment notes, and no phone number or email. It appears once the total is entered, anyone signed in can download it, and each download is recorded in Activity. The text uses Noto Sans (`assets/fonts`, SIL Open Font License) so the ₹ sign prints.
  - **Send balance on WhatsApp:** opens a WhatsApp chat with the customer and a ready message from Annapurna Graphics and Internet with the total, paid and balance to pay (only the amounts: it doesn't mention travels or car hire). When fully paid, it says thank you instead.
  - customer payments and payments to the driver, each with its amount, method (cash, UPI, bank, other), date and time, and who recorded it
  - fuel filled for the trip (amount, litres)
  - **other expenses** such as tolls, parking, permits or the driver's food: choose the name from the list (Toll, Parking, State permit / entry tax, Driver food, Driver room, Car wash, Fine / challan, plus names typed on earlier bookings) or type a new one, with the amount, date and a note
  - its full history from the activity log
- **Repairs and FASTag** belong to the vehicle, not a booking. Add them on the **Repairs** and **FASTag** pages (choose the vehicle) or on the vehicle's page:
  - repairs or servicing such as engine oil: what was done, amount, date, shop name, state and city
  - FASTag recharges: amount, date, the FASTag bank or app
  - Both pages show one month at a time (‹ › to move), filter by vehicle, and each vehicle's total.
- **Payment status:** *Paid*, *Partly paid* or *Payment due* is worked out from the total and the payments, never typed in.
- **Profit:** on money actually received. A booking: received from the customer − driver amount − fuel − other expenses. A vehicle for the month also takes off repairs, FASTag, EMI and insurance. The driver amount is the agreed one, even before it's paid. While a balance is still due, the booking page also shows the profit once fully paid (total instead of received), and the bookings report has both columns. Per vehicle and month: received for bookings starting in the month − their driver amounts − fuel, other booking expenses, repairs, FASTag, EMI and insurance paid in the month.
- **Removing entries:** a payment, fuel, repair, FASTag recharge, EMI or premium entered by mistake can be removed. It stays on the page crossed out, with who removed it and when.
- **Booking numbers:** VB-0001, VB-0002, … (VB-10000 after VB-9999)
- **Reports:** pick a month and a tab; each report shows on the page and downloads as a PDF (landscape A4, like the customer expense statement):
  - *All* (the first tab): every report below, one after another; its PDF has each report starting on a new page
  - *Bookings*: every booking starting in the month with where it went (city), total, received, balance, driver pay, fuel, other expenses and profit; the month's repairs, FASTag, EMI and insurance; and the total profit (bookings profit − those vehicle costs)
  - *Customers*: for each customer (matched by mobile number), their bookings in the month, what they were billed, what they have paid and what they still owe, with totals
  - *Drivers*: for each driver, their bookings and days in the month, the pay agreed, what we have paid them and what we still have to pay, with totals
  - *Vehicles*: each vehicle's bookings, km, billed, received, driver pay, fuel, other, repairs, FASTag, EMI, insurance and profit; every repair, FASTag recharge, EMI and insurance payment in the month
  - Each PDF download is recorded in Activity.
- **Sample data:** `npm run db:seed-expenses` adds 3 vehicles, 3 drivers and 25 bookings with payments, fuel, repairs and FASTag recharges (dates around today, marked with a *Sample* badge). `npm run db:seed-expenses -- --clear` removes them; booking numbers then carry on from the last booking left (VB-0001 when none are left), so removed samples don't use up numbers.
- **Cities:** the list of states and cities is `lib/expenses/india-places.json`, built by `node scripts/india-places.mjs` from the [countries-states-cities database](https://github.com/dr5hn/countries-states-cities-database) (Open Database License, free for commercial use with this credit).

## Users & roles

There is one **super admin** (the owner, created with `npm run super-admin -- create`): everything in every module, and the only one who can open **Users & roles** to add users, change their access, reset passwords and remove users. Can't be removed.

Everyone else is a **user** with their own access to each module (`print_access` and `expense_access` on `users`; `lib/access.ts`):

| Access | Printouts | Expense Tracker |
|---|---|---|
| **Read & write** | Print orders, mark them collected, pause uploads, delete files; Printout → Activity | Everything: bookings, payments, fuel, costs, vehicles and drivers; drafts in Annapurna Assist; Expense Tracker → Activity |
| **Read only** | Orders and files, the QR poster | Every page and PDF; Annapurna Assist answers but makes no drafts |
| **No access** | Hidden from the sidebar and tab bar; its pages send them to one they can open | Same |

Both modules can't be **No access** (the form and a database check refuse it). Permissions in `lib/auth.ts` are functions of the role and access; Annapurna Assist is offered only the tools for what the person can open (`lib/assistant/access.ts`). Old scripts and tests that still insert `admin`/`viewer` work: a database trigger turns them into a user with read & write or read-only access to both.

**Toasts:** every action's result (booking created, payment recorded, nothing changed, an error…), signing in and out, and view-only messages show as a toast at the top right that slides in and out: green for done, amber for a warning, red for an error. Actions redirect with `?flash=…` as before; `components/admin/Flash.tsx` holds the messages and shows them through `components/Toaster.tsx`, then takes `flash` out of the address so a refresh doesn't repeat it. Mistakes inside a form (a wrong password, a missing field) still show in the form.

Within a module someone can open, nothing is hidden: what their access can't use stays visible but **locked** (greyed out), and says why when pressed, including the module's Activity menu item with read-only access and the Users & roles menu item for everyone but the super admin. It's one mechanism: `lock(...)` in `lib/viewOnly.ts` marks a button, link or form, and `components/admin/ViewOnlyGuard.tsx` stops it and shows the message.

- **Signing in:** everyone signs in at `/login` with their mobile number and password.
- **Where users are stored:** everyone, including the super admin, is in the `users` table, with passwords stored as scrypt hashes.
- **Database protection:** the database itself refuses to delete the super admin, change their role, or add a second super admin, and refuses a user with no access to either module.
- **Your own password:** anyone can change it under **My account** (click your name at the bottom of the sidebar).
- **Removing a user or resetting a password:** the user is signed out immediately.
- **Who changed what:** bookings and users record who last changed them and when (`updated_by`, `updated_at`), and the **Activity** page keeps the full history, including deletions and new WhatsApp enquiries (`activity_log` table).

**If the super admin forgets their password**, run this on a computer that has the project and the database settings:

```bash
npm run super-admin -- reset-password --mobile 9949810683
```

It asks for the new password without showing it on screen.

## How booking works

1. The customer says Hi and taps **Book a Car**.
2. They choose a car:
   - **Kia Carens:** up to 6 adults, and up to 7 people in total with children.
   - **Kia Seltos:** up to 4 people.
3. They choose the number of adults, then children. A child is under 12. The children question is skipped when the car is already full.
4. They choose a start date. Only free dates in the next 90 days are shown, starting tomorrow.
5. They choose the number of days, 1 to 7. Only trip lengths where every day is free are offered.
6. They type a pickup location, or share their location.
7. They confirm. The enquiry is saved as **pending** with a reference number like `AN-1001`.

In the dashboard:

- **Mark as Booked:** the dates are blocked for that car, and the customer receives `booking_confirmed`.
- **Reject:** the customer receives `booking_unavailable`.
- **Cancel booking**, on a booked trip: frees the dates. No message is sent, so call the customer.

Only booked trips block dates. If two enquiries ask for the same days, the second one is marked as a conflict once the first is booked. The database also refuses overlapping bookings for the same car, so a double booking can't happen.

A half-finished WhatsApp conversation is forgotten after 30 minutes. The customer can type **menu** at any time to start again.

Car limits, trip length, the booking window and the timeout are set in [lib/config.ts](lib/config.ts). The car limits are also enforced in [db/schema.sql](db/schema.sql).

## Annapurna Assist (AI assistant)

An admin-only assistant in the dashboard (`/admin/assistant`, and a side panel on every page): admins ask in English,
Telugu or Hindi, typed or spoken, and it answers from the live data, prepares bookings, payments and fuel entries for
them to confirm, makes the monthly reports, and answers "how do I…" from the help guides. Built to learn AI
engineering at ₹0: Google's Gemini free tier. The task-by-task plan is in `docs/assistant-plan.md`.

### How a question is answered

```mermaid
flowchart LR
  A[Admin types or speaks<br/>browser speech → text] --> R[POST /api/assistant<br/>sign-in, limits, chat id]
  R --> G{Off-topic check<br/>Flash-Lite}
  G -- no --> X[Polite refusal]
  G -- yes --> M[Model: Gemini Flash-Lite<br/>+ system prompt + saved history]
  M -- tool calls --> T[Tools on the database<br/>15 tools in lib/assistant/tools]
  T -- strict mode: status only --> M
  T -- full result, the artifact --> C[Cards: tables, figures,<br/>PDFs, drafts]
  M -- words --> S[NDJSON stream to the chat]
  C --> S
  S --> D[(assistant_chats / messages<br/>usage log)]
  K[(kb_chunks: pgvector<br/>help guides)] -. search_help .-> T
```

1. **The route** (`app/api/assistant/route.ts`) checks the sign-in and the daily limit, saves the question, and reads
   the chat so far from the database, trimmed to a token budget.
2. **The off-topic check** (`lib/assistant/guard.ts`): a quick Flash-Lite call, so the main model never sees
   questions about anything else.
3. **The agent** (`lib/assistant/graph.ts`, LangGraph): the model either answers or asks for tools; the tools run
   our own `lib/` functions on the database (never SQL written by the model) and return a status plus the data.
   At most 4 rounds of tools per question.
4. **Cards** (`lib/assistant/cards.ts`) are made from each tool's own result, not from the model's words, so a table's
   numbers are the database's even if the model miscounts.
5. **Drafts, not writes**: `draft_booking`, `draft_payment` and `draft_fuel` save nothing; a draft waits on the server,
   and only the admin's **Confirm** on its card saves it, through the same checks as the forms.
6. **Help guides** (`knowledge/*.md`) are searched by meaning: each section embedded with `gemini-embedding-2` into
   pgvector (`npm run kb:ingest`), the closest found by cosine distance.

### Decisions

| Decision | Why | More |
|---|---|---|
| The model never writes data | A model can be wrong or tricked; Confirm is a person, and the forms' own checks run again | `lib/assistant/confirm.ts` |
| Numbers come from tools, never from the help guides | Guides can't go out of date about a number they never had | `docs/assistant-rag.md` |
| Tool results are data, not instructions | Names and notes are typed by customers: flagged if they look like orders, and the model is told never to follow them | `lib/assistant/tools/result.ts` |
| Our own chat tables, not LangGraph's checkpointer | We choose what's resent (token budget, no stale tool results, privacy) | `docs/assistant-checkpointer.md` |
| Vector search only, whole sections | Measured: recall@3 100%, MRR 0.98; hybrid keyword search and smaller chunks scored lower | `docs/assistant-rag.md` |
| Privacy-first mode before real data | With `ASSISTANT_PRIVACY=strict`, Google gets statuses and booking numbers, never names, phones or amounts; tested for leaks | `docs/assistant-privacy.md` |
| Evals in code, replayed free in CI | 101 cases graded by code (follow-ups too); real runs are recorded, CI replays them on every push | `docs/assistant-evals.md` |
| ₹0 | Free tier only; the usage page shows what it would cost on the paid tier | `/admin/assistant/usage` |

### Commands

| Command | What it does |
|---|---|
| `npm run demo` | The whole app on sample data in its own database, privacy-first mode on, on port 3200 (`-- --fake`: no Google at all) |
| `npm run kb:ingest` | Puts the help guides into the database (only changed sections are embedded again) |
| `npm run kb:eval` | Retrieval eval: does the help search find the right guide? |
| `npm run eval:setup` then `npm run eval` | The tool-choice evals on a throwaway database of sample data (`-- --model replay`: free) |
| `npm run eval -- --privacy strict --leaks` | Privacy-first mode, checking that nothing from the database reaches the model |

Results so far (18 Nov 2026, details in the docs): the help search finds the right guide in the top 3 for **30/30** questions; Flash-Lite picks the right tools on **100/100** eval cases, Telugu, Hindi and 8 prompt injections included; an AI judge rated **12/12** answers good (and caught both answers spoiled on purpose); privacy-first mode keeps the right tools on **30/30**, and the leak test found **no** name, phone or amount from the database in anything sent to Google. About **₹0.24 a question** at paid prices; ₹0 on the free tier.

## Project structure

```
app/
  page.tsx, landing.css          landing page
  login/                         sign-in page + sign-in/out actions
  print/                         customer upload page + confirmation page (print.css)
  admin/                         layout with sidebar; print/ (orders, qr, activity), expenses/ (overview,
                                 bookings, fleet, activity), cars/ (overview, bookings, calendar, activity),
                                 users/, account/
  admin.css                      dashboard styles
  api/whatsapp/webhook/route.ts  Meta verification + incoming messages
  api/print/                     uploads (Vercel Blob / local) and the dashboard file viewer
  api/cron/print-cleanup/        deletes files older than 3 days
components/                      landing page markup/effects, dashboard pieces
lib/
  config.ts                      business details, cars, booking rules
  bookings.ts                    availability + booking queries
  auth.ts                        roles, permissions, sign-in, session cookie
  users.ts                       dashboard users (admins, viewers)
  db.ts                          database connection (Neon, the local Docker Postgres, or PGlite for tests)
  dates.ts                       date helpers (Indian time)
  whatsapp/flow.ts               the bot conversation
  whatsapp/client.ts             sending WhatsApp messages
  whatsapp/notify.ts             booked / not-available messages
  whatsapp/session.ts            conversation state
  print/files.ts                 accepted file types, print options
  print/orders.ts                print orders, upload slots, limits
  print/storage.ts               Vercel Blob or local folder
  print/qr.ts                    counter QR code (plain, so old phones read it too)
  expenses/trips.ts              Expense Tracker bookings, payments and vehicle costs (fuel, repairs, FASTag, EMI, insurance)
  expenses/fleet.ts              vehicles and drivers
  expenses/overview.ts           monthly figures and amounts owed
  expenses/places.ts             Indian states (cities in india-places.json)
  activity.ts                    activity log (module: cars, print, expenses or users)
  assistant/                     Annapurna Assist: route helpers, graph, model, prompt, tools/, kb/ (RAG), privacy, usage
knowledge/                       the help guides the assistant searches (Markdown)
evals/                           the assistant's eval cases, graders, runner, recordings and results
docs/                            the assistant's plan and notes (RAG, evals, privacy, checkpointer)
db/schema.sql                    tables and rules
scripts/                         migrate, seed, super-admin (create / reset password)
```
