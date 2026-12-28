# Spec: the Accountable MVP

What to build and how it's designed. It turns `docs/intent.md` into requirements, using the stack in `docs/TECH_STACK.md` and the look in the `brand` skill. Each requirement has an ID so the plan, the tests and the review can refer to it.

## Concerns

### Decided

All four are agreed and closed, and the rest of this spec follows them.

- **C1. The brand has five colors, but there are six stages.** Raspberry is also the alert color, so using it for a stage would make healthy deals look like late ones. *Decision:* the four open stages take Sea Green, Marigold, Coral and Cerulean in the brand's order, Won is Midnight, Lost is grey, and Raspberry is kept for late, overdue and delete.
- **C2. White text on Cerulean and Raspberry is hard to read at normal sizes.** The contrast is 3.96 and 3.62 to 1, and the usual accessibility minimum (WCAG AA) is 4.5. *Decision:* anywhere small white text is needed, use a darker shade of the same color (V3). The brand colors stay as they are for chart shapes and markers.
- **C3. The reset and start-empty commands destroy real data.** One mistyped command could wipe months of work, and the MVP has no backup or export. *Decision:* both commands say how many records will go and ask for a yes before doing anything. `-- --yes` skips the question for scripts.
- **C4. The start-empty command wasn't in `docs/TECH_STACK.md`.** The intent needs it, but the stack listed only `npm run seed`. *Decision:* it's called `npm run seed:empty`, and it's now in the stack.

### Worth knowing

- **C5. "One command" still needs some setup.** Node.js and uv have to be installed first, and the first start needs the internet to download packages. After that it works offline. `npm run dev` does the package installs itself (S1).
- **C6. Sample data gets old.** Its dates are set relative to the day it's created, so after a few weeks most follow-ups are overdue and the recent months look quiet. `npm run seed` makes it fresh again.
- **C7. A contact's timeline follows the deal's current main contact.** If a deal gets a new main contact, its entries move to that person's timeline and leave the previous one's.
- **C8. Winning a deal replaces its expected close date.** The intent asks for this, but it means we can't later compare when deals were expected to close with when they did.
- **C9. There's no sign-in.** Anyone who can use the computer can open Accountable and its database file. The app accepts connections only from the same computer (X1).

### Gaps in the intent, filled here

All six are agreed:

- The usual probabilities are New 5%, Qualified 15%, Proposal 35%, Negotiation 60%, Won 100% and Lost 0%. Won and Lost are fixed and can't be edited. The mockups were made before this was decided, so they show higher ones.
- An open deal counts in the funnel up to the stage it's in now, even if it was once further on. The funnel covers all deals, whatever their dates.
- Automatic stage entries can't be edited or deleted, because they're the deal's history.
- A won or lost deal must have a close date, and it can't be in the future. Otherwise its revenue would be missing from the monthly charts, or in the wrong month.
- Setting or changing the main contact on a deal that's already won doesn't change the contact's status. Only winning does.
- A deal is late from the day after its expected close date, and a follow-up is overdue from the day after its date.

## Requirements

### Everywhere

- **G1.** A navigation with five sections is on every screen: Dashboard, Organizations, Contacts, Deals and Pipeline. The current one is marked. Dashboard is the landing page.
- **G2.** Every section and record has its own address, so refresh, back, forward and bookmarks work. A table's search, sort and filter are in the address too.
- **G3.** A change is saved before the app says it's saved. If saving fails, the app says so in plain words, keeps what was typed and restores anything it had already moved on screen.
- **G4.** After any change, every screen shows the new data without a manual refresh.
- **G5.** Every list, chart, timeline and board has a finished empty state that says how to add the first record. A search with no matches says that instead, and offers to clear the search.
- **G6.** An address for a record that doesn't exist shows a "not found" page with a link to its section.
- **G7.** Money is in US dollars, such as `$12,500`. Cents show only when a deal's value has them. Totals are rounded to whole dollars after adding up, never before.
- **G8.** Dates read like `Mar 14, 2027`. "Today" is the computer's local date.

### Tables: Organizations, Contacts and Deals

- **T1.** Each table has a search box, which matches any part of the text in the columns marked below, ignoring upper and lower case, and filters while typing.
- **T2.** Clicking a heading sorts by that column, and clicking again reverses it. Blank values come last in both directions. Stages sort in pipeline order, and statuses in the order lead, qualified, customer.
- **T3.** Each table shows 50 rows a page and how many records match.
- **T4.** Each table has an add button. Each row has edit and delete, and its name opens the record.

| Table | Columns (searched ones in bold) | First sort |
|---|---|---|
| Organizations | **Name**, **industry**, **website**, contacts (count), open deals (count), open value | Name |
| Contacts | **Name**, **job title**, **organization**, **email**, **phone**, status | Name |
| Deals | **Name**, **organization**, **main contact**, **stage**, value, probability, close date | Close date, soonest first |

- **T5.** Contacts has a status filter: All, Leads, Qualified and Customers, each with its count. Adding a contact with a filter on starts it at that status.
- **T6.** Late deals stand out in the Deals table with a "Late" label as well as color.

### Adding, editing and deleting

- **F1.** Records are added and edited in a form over the current screen. The first field has the focus, Enter saves, and Escape closes. Closing a form with unsaved changes asks first.
- **F2.** Problems appear beside the field they're about, and what was typed is kept.
- **F3.** Organization and contact pickers can be searched by typing, and can be cleared. A deal's contact picker lists the people at the chosen organization first, but allows anyone.
- **F4.** Spaces around text are removed. Two records can have the same name.

| Record | Fields and rules |
|---|---|
| Organization | Name (required), website, industry, notes |
| Contact | Name (required), email, phone, job title, organization, status (starts as lead) |
| Deal | Name (required), value (required, zero or more, up to two decimals), organization, main contact, stage (starts as New), probability (whole number, 0 to 100), close date |
| Activity | Type (required: note, call or email), description (required), when it happened (starts as now, can't be in the future), follow-up date, done (only with a follow-up date) |

- **F5.** Names, job titles, industries and phones hold up to 200 characters, websites and emails up to 500, and notes and descriptions up to 10,000. A deal's value can be up to $999,999,999.99.
- **F6.** An email must look like one. A website can be typed as `example.com`, and is saved with `https://`. Only `http` and `https` addresses are accepted.
- **F7.** Deleting asks first, names the record and gives the numbers that apply:
  - Organization: "Its 3 contacts and 2 deals will be kept, with no organization."
  - Contact: "Their 2 deals will be kept, with no main contact. The 5 activities logged on them will be deleted."
  - Deal: "The 4 activities logged on it and its stage history will be deleted."
- **F8.** The safe choice has the focus in a delete confirmation. Deleting from a record's own page returns to its table.

### Record pages

- **R1. Organization:** its details, its contacts (with status), its deals (with stage, value and close date), and its open value and won value. Contacts and deals can be added from here with the organization already filled in.
- **R2. Contact:** their details and status, a link to their organization, the deals where they're the main contact, and their timeline. Email and phone open the computer's own mail and phone apps.
- **R3. Deal:** its stage, value, probability, expected revenue and close date, links to its organization and main contact, and its timeline. The stage can be changed here. A late deal says so.
- **R4.** Every record page has edit and delete, and every linked record is a link.

### Activities and timelines

- **A1.** An activity is logged from a contact's or deal's page, and belongs to that one record.
- **A2.** A timeline shows the newest first, by when things happened. Each entry shows its type, date and time, description, and any follow-up with its state: upcoming, due today, overdue or done.
- **A3.** A contact's timeline includes the entries, stage changes too, of the deals where they're the main contact. Each of those names its deal and links to it.
- **A4.** Logged activities can be edited and deleted from any timeline they appear in. Deleting asks first.
- **A5.** A follow-up can be marked done, or not done again, from the timeline. Removing the follow-up date also clears done.
- **A6.** A change of stage adds an entry such as "Moved from Proposal to Negotiation", however the change was made. Adding a deal, or moving a card within its column, adds none.

### Deals and stages

These hold wherever the stage is changed: the board, the form or the deal's page.

- **D1.** The deal takes the new stage's usual probability. A probability set by hand is kept until the stage next changes.
- **D2.** Moving to Won or Lost, including from one to the other, sets the close date to today. It can be corrected by hand.
- **D3.** Moving from Won or Lost to an open stage clears the close date.
- **D4.** Moving to Won makes the main contact, if there is one, a customer. Nothing changes this back automatically.
- **D5.** A probability or close date typed in the same form as a stage change wins over D1 to D3. Won and Lost still have fixed probabilities.
- **D6.** A deal added at a stage follows the same rules, so one added at Won takes today's date and makes its contact a customer.
- **D7.** A stage change and everything that comes with it are saved together or not at all.
- **D8.** A deal is late if it's open and its close date is before today. No close date means never late.
- **D9.** Expected revenue is value times probability.

### Pipeline

- **P1.** Six columns in order: New, Qualified, Proposal, Negotiation, Won, Lost.
- **P2.** A card shows the deal's name, organization, value, probability and close date. Late deals are marked, in words as well as color. Clicking a card opens the deal.
- **P3.** A card can be dragged to any place in any column, including an empty one, with a clear sign of where it will land. It stays there after a refresh and a restart.
- **P4.** Cards can also be moved with the keyboard.
- **P5.** The top of the board shows the total value and expected revenue of open deals. Each column shows its count, value and expected revenue. All of them change as soon as the card is dropped, without waiting for the save.
- **P6.** If a move can't be saved, the card and the figures go back and the app says why.
- **P7.** Won and Lost show deals whose close date is within the last 90 days, and say so. Their figures cover those deals only.
- **P8.** Every column has an add button that opens the form at that stage. A deal that's new to a column, other than by dragging, goes to the top.

### Dashboard

- **H1. Key figures:** revenue won this month, deals won this month, open pipeline value, and expected revenue.
- **H2. Revenue won by month:** a line chart of the last 12 months, including this one. A won deal counts in the month of its close date.
- **H3. Deals won by month:** a bar chart of the same months. Months with none show as zero.
- **H4. Open pipeline by stage:** a visual of each open stage's value and expected revenue.
- **H5. Sales funnel:** the value and number of deals that reached New, Qualified, Proposal, Negotiation and Won. An open deal counts up to its current stage, a won deal in all five, and a lost deal up to the last open stage it was in. A deal added straight to Lost counts in New only.
- **H6. Follow-ups:** every one not done, overdue first and then by date, with its contact or deal. The first eight show, with a way to see the rest. One click marks one done.
- **H7. Recent activity:** the ten latest entries across all contacts and deals, stage changes included, each linked to its record.
- **H8.** Every chart shows exact figures on hover and keyboard focus, and has a text equivalent for screen readers.

### Running it and its data

- **S1.** `npm run dev` installs any missing packages, prepares the database, starts the backend and the frontend, and then prints the address to open. If a port is taken or Node.js or uv is missing, it says so plainly. It works the same on Mac, Linux and Windows.
- **S2.** A new database is filled with sample data once. An existing one, even with no records, is left alone.
- **S3.** `npm run seed` replaces everything with the sample data, and `npm run seed:empty` removes every record. Both ask first (C3), work while the app is running, and either finish or change nothing.
- **S4.** Sample data has about 25 organizations across at least six industries, 60 contacts at every status, 70 deals at every stage, and 200 activities. Wins and losses are spread over the past 12 months, some open deals are late, and follow-ups are overdue, due today and coming up. It's the same each time apart from the dates, and uses invented companies with `example.com` addresses.
- **S5.** With 500 organizations, 500 contacts, 500 deals and 5,000 activities, on an ordinary laptop: each API response takes under 200 ms, each screen is ready within a second, and typing in a search or dropping a card responds within 100 ms.
- **S6.** Once installed, nothing needs the internet. Fonts and icons are part of the app.

## Technical design

### Shape

The browser loads the React app from Vite at `http://localhost:5173`. Vite passes `/api` requests to FastAPI at `127.0.0.1:8000`, so the browser deals with one address. FastAPI is the only thing that touches the database.

**The backend owns the rules.** Stage changes, late deals, totals and dashboard figures are worked out there. The one exception is the board, which adds up its own cards so figures change at once (P5). Both sides use the same definitions, and a test compares their results.

| Backend part | Job |
|---|---|
| Routes | The API's addresses, inputs and outputs. No business rules. |
| Services | The rules in this spec. One function handles every stage change. |
| Queries | SQLAlchemy Core statements. No raw SQL, except the `PRAGMA` commands that set up the SQLite connection, such as switching on foreign keys. |
| Clock | One source of today's date, which tests can set. |
| Sample data | What S2 to S4 describe. |

### Libraries

| For | Library |
|---|---|
| Pages and addresses | React Router |
| Fetching and refreshing data | TanStack Query |
| Tables | TanStack Table |
| Drag and drop | dnd-kit |
| Charts | Recharts |
| Forms | React Hook Form with Zod |
| Styling, dialogs, menus and pickers | Tailwind CSS with shadcn/ui |
| Icons and fonts | Lucide, and Fontsource for the three brand fonts |
| Input checks in the API | Pydantic |
| Database changes between versions | Alembic, run at startup |

### Data

SQLite, in `data/accountable.db`, which git already ignores. An environment variable, `ACCOUNTABLE_DB`, points the tests at their own file. Foreign keys are switched on.

| Table | Columns |
|---|---|
| `organizations` | `id`, `name`, `website`, `industry`, `notes`, `created_at`, `updated_at` |
| `contacts` | `id`, `name`, `email`, `phone`, `job_title`, `organization_id`, `status`, `created_at`, `updated_at` |
| `deals` | `id`, `name`, `organization_id`, `contact_id`, `stage`, `last_open_stage`, `position`, `value_cents`, `probability`, `close_date`, `created_at`, `updated_at` |
| `activities` | `id`, `type`, `contact_id`, `deal_id`, `description`, `from_stage`, `to_stage`, `occurred_at`, `follow_up_date`, `done`, `created_at`, `updated_at` |

- **Money** is whole cents, so sums are exact.
- **Close and follow-up dates** are plain dates. Moments such as `occurred_at` are stored in UTC and shown in local time.
- **Links:** deleting an organization or contact blanks the link on its contacts and deals. Deleting a contact or deal deletes its activities. The database enforces both.
- **Activities:** each has either a contact or a deal, never both or neither. The type is `note`, `call`, `email` or `stage_change`. Only the app creates the last.
- **`last_open_stage`** is the last open stage a deal was in, for the funnel (H5).
- **`position`** is a card's place in its column. A move says which card it was dropped above, and the backend renumbers the column. This keeps the order right in Won and Lost, where older cards are hidden.
- **Later versions:** nothing depends on SQLite alone, so moving to Supabase's Postgres shouldn't need a rewrite. Owners and users can be added as columns then.

### API

JSON under `/api`. Lists return every record, since the numbers are small, and the browser searches, sorts and pages them.

| Address | Methods | Notes |
|---|---|---|
| `/api/organizations`, `/api/contacts`, `/api/deals` | GET, POST | Lists include the linked names and counts their tables show |
| `/api/organizations/{id}`, `/api/contacts/{id}`, `/api/deals/{id}` | GET, PATCH, DELETE | GET includes linked records and the counts for F7. PATCH changes only the fields sent. |
| `/api/deals/{id}/move` | POST | `stage`, and `before_id` for the card it goes above, or null for the end of the column |
| `/api/contacts/{id}/timeline`, `/api/deals/{id}/timeline` | GET | Newest first |
| `/api/activities` | POST | With a `contact_id` or a `deal_id` |
| `/api/activities/{id}` | PATCH, DELETE | Refused for stage changes |
| `/api/pipeline` | GET | The board's cards, in order, with totals |
| `/api/dashboard` | GET | Everything on the dashboard |
| `/api/health` | GET | Used at startup and by the tests |

Errors have one shape: a plain-English message and, for bad input, the field it's about. 404 means not found, 409 means the request clashes with current data (such as `before_id` having left that column), and 422 means bad input. If two tabs edit the same field, the last save wins.

### Security

- **X1.** Both servers listen only on `127.0.0.1`. The backend refuses requests addressed to any other host name, and doesn't allow other websites to call it.
- **X2.** Changes are accepted only as JSON, so a form on another website can't submit one.
- **X3.** Everything typed by the user is shown as plain text, never as HTML.
- **X4.** Unexpected errors are logged in the terminal. The browser gets a general message, without internal details.

## Visual design

The chosen mockup is 2, Day desk: `docs/mockups/2-day-desk.html`, with a screenshot of each screen beside it. Build the dashboard and pipeline to match it, and give the other screens the same look. If it differs from this spec, the spec is right.

- **Navigation:** a Midnight sidebar on the left, with an icon and a name for each section, and the current one in Sea Green.
- **Dashboard:** the key figures and the revenue line come first, with follow-ups beside them, grouped as overdue, today and coming up. Deals won by month and the sales funnel are below the line, then the open pipeline by stage, then recent activity.
- **Pipeline:** white columns with cards in the page color. A bar at the top of each column compares its value with the largest column's.

- **V1. Fonts:** Instrument Sans for headings and body, and JetBrains Mono for money, percentages, counts and dates in tables, so columns line up. Instrument Serif appears only as an accent, such as one line at the top of the dashboard.
- **V2. Surfaces:** page background `#F0F4F5`, with white rounded panels and no outline. No border along a single edge of a panel or across the top of the page. Form fields do have an outline (`#7D929B`), because they need to be visible on white.
- **V3. Colors:**

| Use | Brand color | Darker shade for small text, or behind white text | Pale background for labels |
|---|---|---|---|
| Main buttons, New, customer | Sea Green `#06D6A0` | `#04785A` | `#DDF8F0` |
| Qualified (deals and contacts) | Marigold `#FFC145` | `#8A5A00` | `#FFF3DA` |
| Proposal, lead | Coral `#F78C6B` | `#A8452A` | `#FEEBE5` |
| Negotiation, information | Cerulean `#118AB2` | `#0B6A8A` | `#DDEFF5` |
| Late, overdue, delete | Raspberry `#EF476F` | `#C22A50` | `#FDE4EA` |
| Main text, Won | Midnight `#073B4C` | | |
| Quieter text, Lost | | `#4A6B78` | `#F0F4F5` |

- **V4.** Main buttons are Sea Green with Midnight text. The darker shades above all reach at least 4.5 to 1 on white, on the page background and on their pale backgrounds.
- **V5.** Color never carries meaning alone. Stages, statuses, late deals and chart series also have words. Sea Green, Marigold and Coral are faint against white, so charts label their values directly.
- **V6.** Gradient fills are the exception: at most a soft one under the dashboard's line.
- **V7.** The dashboard is the showpiece. It should look striking through scale, spacing, color and well-drawn charts, and not through decoration.
- **V8.** Movement is short and has a purpose, such as a card settling into place. It's switched off when the computer is set to reduce motion.
- **V9.** Light mode only. Designed for 1280 to 1920 pixels wide, and usable at 1024. The board may scroll sideways below 1280.
- **V10.** Everything works from the keyboard, with a visible focus outline. Buttons that are only an icon have a name for screen readers.
- **V11. Words:** plain business English, short labels, no jargon and no exclamation marks. Buttons say what they do, such as "Add deal" or "Delete contact".

## Testing

- **Backend (pytest):** every rule in Deals and stages, funnel cases, month boundaries, late and overdue on the day and the day after, deletion, input checks, card order with hidden cards, and the seed commands.
- **Frontend (Vitest):** formatting, sorting with blanks, search, board figures, and forms with errors.
- **End to end (Playwright, in Chrome):** one flow for each success criterion from 2 to 6, including refresh and restart, and starting empty. Any browser console error fails the test.
- **Speed:** a test loads the numbers in S5 and checks the API times.
- **By hand, before it's called done:** every screen and action in a real browser, checked against the chosen mockup and the brand.

| Success criterion | Covered by |
|---|---|
| 1. Starts with one command | S1, S2, S4, G1 |
| 2. Add, find, sort, edit, delete, reset, start empty | T1 to T4, F1 to F8, S2, S3, G3, G5 |
| 3. Filter contacts, see linked records | T5, R1 to R4 |
| 4. Pipeline | P1 to P8, D1 to D9, T6 |
| 5. Activities and follow-ups | A1 to A6, H6 |
| 6. Dashboard matches the data | H1 to H7, G4 |
| 7. Looks professional and follows the brand | V1 to V11, H8 |
| 8. Used end to end in a browser | Testing, by hand |

## Not in this version

Everything the intent's constraints leave out: sign-in and several users, dark mode, phones, AI, email, calendar and phone integrations, other currencies, more reports, tags and custom fields, changing the stages, and import and export.
