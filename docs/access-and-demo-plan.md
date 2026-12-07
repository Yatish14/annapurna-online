# Module access and the demo login — build plan

Planned 7 Dec 2026. Two parts, in order: per-module access for every user (Part 1), then a demo login on the live
site that sees sample data (Part 2). Part 2 relies on Part 1: the demo login's "Printouts: Read only" is just its
access. One task per turn, as in `docs/assistant-plan.md`.

## Part 1 — Access per module, in place of Admin and Viewer

Each user gets an access level for each module instead of one role for the whole app. Built before Part 2, so the
demo login's "Printouts: Read only" is just its access, not special code.

Decided:
- **Two modules, three levels:** Printouts and Expense Tracker (Car Bookings is switched off), each *Read & write*,
  *Read only* or *No access*. At least one module must be Read only or better: both "No access" can't be saved.
- **The Admin and Viewer roles go.** Only the super admin stays special (always full access, can't be edited). A
  module's Activity log goes with Read & write on it; Users & roles (seeing, adding, removing users) becomes super
  admin only.
- **Existing users keep what they have:** Admin → Read & write on both, Viewer → Read only on both.

- [x] **1.1** Database: `print_access` and `expense_access` on `users` (`write` / `read` / `none`), a check that they
      aren't both `none`, and the super admin always `write` on both. Migration: admins → write/write, viewers →
      read/read; the role becomes `super_admin` or `user` (the super admin's guard trigger stays).
- [x] **1.2** Permissions from access, not roles (`lib/auth.ts`): seeing a module needs read, changing it (and its
      Activity log) needs write; users, passwords and own-use bookings stay super admin. Every page and server action
      already checks a permission, so the checks stay where they are and only what they look at changes.
      *Learn: role-based vs per-resource access control.*
- [x] **1.3** Users & roles: the add-user form gets a Read & write / Read only / No access choice per module, and each
      user an "Edit access" button; both-"No access" refused in the form as you choose and again on the server
      ("Give at least one module read or write access"); each row shows the access, e.g. "Printouts: Read only ·
      Expense Tracker: Read & write". A change applies on the user's next click (access is read on every request).
- [x] **1.4** No access means gone: the module leaves the sidebar, the phone tab bar and More; its addresses send the
      user to a module they have; after signing in they land on the first module they can open. Read only keeps
      today's greyed-out buttons, their messages reworded ("You have read-only access to the Expense Tracker…").
- [x] **1.5** Annapurna Assist follows access: tools for a module the user can't read aren't offered (so it says
      they don't have access, without looking anything up), the suggestion chips match, and draft cards need Read &
      write on the Expense Tracker to confirm.
- [ ] **1.6** Tests: each level on each module (pages, buttons, server actions refused, Assist's tools); both "No
      access" refused; editing access applies at once; the migration maps admins and viewers.

## Part 2 — A sample-data login on the live site

One login on the live site (the demo login, 9999999999) sees the app on sample data, with Annapurna Assist as the old
scripted prototype, so the app can be shown without real customers' data or any Google cost. Everyone else is
unchanged. Needs Part 1.

Decided:
- **Same site, second database** (not a separate demo site, and not sample rows mixed into the real database: one
  missed `is_sample` filter would show real customers to the viewer, or put made-up money in the real reports).
- **Seeded once, never re-seeded.** The sample dates are relative to the day it's made, so "this week" empties over
  time; past months, balances and reports stay full. Accepted.
- **Printouts: Read only, with the real orders** (there are no sample printouts): names in full, phone numbers as `***`
  and the last 4 digits. **Expense Tracker: Read only**, on the sample data.
- **Assist: fixed replies, like the prototype before the real AI.** No extra work on it, no Gemini, ₹0.

- [ ] **2.1** Mark the user: a `sample_only` flag on `users`, set for the demo login by one SQL statement on the live
      database (the number is in the database, not the code, so the demo login can change without a deploy). Its
      access (Part 1) is Read only on both modules.
- [ ] **2.2** The demo login is locked: on Users & roles its row has no Remove, Edit access or Reset password, and
      says "Demo login · can't be changed" (as the super admin's says "Owner"); its own "Change password" on My account
      is locked with a note; all refused on the server too. Its password is public (the login page's button, 2.9), so a
      change would break the button and sign every visitor out. The protection comes from the `sample_only` flag,
      which only SQL sets or clears, so it can't be switched off from the app.
- [ ] **2.3** The sample database: a Neon branch (free) with the tables, the sample data (`scripts/db-fresh.mjs`, as
      `npm run demo` does) and the help guides; its address in `SAMPLE_DATABASE_URL`. Locally, a second PGlite folder.
- [ ] **2.4** Switch databases per request: `query()` reads the sample database when the signed-in user is
      sample-only. Always the real database: signing in and the session check, anything with no signed-in user
      (scripts, the WhatsApp webhook, the public site), and Printouts (its pages, search and the sidebar's count).
      *Learn: request-scoped context (which user a query runs for, without passing it to every function).*
- [ ] **2.5** A "Sample data" banner across the top for this user, so nobody takes the numbers for real ones.
- [ ] **2.6** Printouts for this user: the real orders, read only through its access (Part 1). Phone numbers masked on
      the server (`***4321`), so the full number never reaches the browser; no tap-to-call link; search by number
      matches only the last 4 digits.
- [ ] **2.7** Scripted Assist for this user: bring back the prototype's fixed replies (`lib/assistant/sample.ts`,
      removed in `e2b2422`), updated to today's cards and messages. The chat route never calls Google for this user:
      it plays the matching reply with its step chips and a short typing pause; the suggestion chips are exactly the
      scripted questions; anything else gets "This is a demo: try one of these questions". Confirm on a draft card
      stays locked (read only). The replies' names are made up, so their links may not match the sample bookings: fine
      for a prototype. Prefer questions that stay true without re-seeding (who owes money, a past month's report).
- [ ] **2.8** Tests: the sample user sees sample data, the banner and masked phones, and real printouts; a real user
      sees no sample data; the sample user's questions never reach Google; nothing the sample user does touches the
      real database outside Printouts; removing the demo login, editing its access or changing its password is
      refused, even without the buttons; the demo button signs in as it, and is missing when the sample database isn't
      set up.
- [ ] **2.9** A "Try the demo" button with a rocket icon (a new icon in `components/admin/Icon.tsx`: the set has
      none yet) on the login page, under the sign-in form: it fills in the demo login's mobile number and password
      (both 9999999999, so the visitor sees what's used) and signs in. Shown only when the demo is safe: the sample
      database is set up (`SAMPLE_DATABASE_URL`) and a sample-only user exists, so it can never appear while that
      login would still see real data. Many visitors can be signed in at once (each has their own session cookie).
- [ ] **2.10** *(The owner's steps)* Going live: create the Neon branch and run the setup on it, add
      `SAMPLE_DATABASE_URL` in Vercel, then set the flag for the demo login.
