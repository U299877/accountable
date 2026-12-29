# Spec: Accountable

What Accountable is and does today, and how it's designed. This is the authority on the product: if the code or another document disagrees with it, one of them needs fixing. The stack is in `docs/TECH_STACK.md` and the brand is in the `brand` skill.

Each requirement has an ID, such as D3, which the code, the tests and reviews refer to.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one salesperson, who uses it every day on their own computer. No other systems are involved.

It has four aims:

- **Useful every day**: a salesperson could replace their spreadsheet with it, so it's reliable and quick to enter data into.
- **Impressive at first sight**: it looks striking to someone seeing it for the first time.
- **A solid base**: sign-in, several users, deployment and ERP can be added later without a rewrite.
- **A way to learn**: it's also practice in building with coding agents, so the docs are clear and changes are easy to review.

It has five sections:

- **Dashboard**: how sales are going at a glance, and what to follow up.
- **Organizations**: the companies we do business with.
- **Contacts**: the people we deal with.
- **Deals**: the potential sales.
- **Pipeline**: the deals as cards on a board, one column for each stage.

And four kinds of record:

- **Organization**: a company. It can have many contacts and many deals.
- **Contact**: a person, who can belong to an organization. Their status is lead, qualified or customer. A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal**: a potential sale, with a value, a stage, a probability of close and a close date. It can be linked to an organization and a main contact.
- **Activity**: a note, call or email logged on a contact or a deal, with an optional follow-up.

Links are optional. A contact needs only a name, and a deal only a name and a value.

### Not in the product

Sign-in and several users, dark mode, a layout for phones, AI features, email, calendar and phone integrations, currencies other than US dollars, reports beyond the dashboard, tags and custom fields, changing the pipeline stages, and importing or exporting data.

### Worth knowing

- **There's no sign-in.** Anyone who can use the computer can open Accountable and its database file. The app accepts connections only from the same computer (X1).
- **There's no backup or export.** The reset and start-empty commands can't be undone, which is why they ask first (S3).
- **Setup needs the internet once.** Node.js and uv have to be installed first, and the first start downloads packages. After that it works offline.
- **Sample data gets old.** Its dates are set relative to the day it's created, so after a few weeks most follow-ups are overdue and the recent months look quiet. `npm run seed` makes it fresh again.
- **A contact's timeline follows the deal's current main contact.** If a deal gets a new main contact, its entries move to that person's timeline and leave the previous one's.
- **Closing a deal replaces its expected close date.** So we can't later compare when deals were expected to close with when they did.

## Requirements

### Everywhere

- **G1.** A navigation with five sections is on every screen: Dashboard, Organizations, Contacts, Deals and Pipeline. The current one is marked. Dashboard is the landing page.
- **G2.** Every section and record has its own address, so refresh, back, forward and bookmarks work. A table's search, sort, filter and page are in the address too.
- **G3.** A change is saved before the app says it's saved. If saving fails, the app says so in plain words, keeps what was typed and restores anything it had already moved on screen.
- **G4.** After any change, every screen shows the new data without a manual refresh.
- **G5.** Every list, chart, timeline and board has a finished empty state that says what will show there or how to add the first record. A search with no matches says that instead, and offers to clear the search. A status filter with no contacts offers to show them all.
- **G6.** An address for a record that doesn't exist shows a "not found" page with a link to its section. Any other unknown address links to the dashboard.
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

- **F1.** Records are added and edited in a form over the current screen. The first field has the focus, Enter saves, and Escape closes. In a field with several lines, Enter starts a new line and Ctrl or Cmd with Enter saves. Closing a form with unsaved changes, or leaving the page, asks first.
- **F2.** Problems appear beside the field they're about, and what was typed is kept.
- **F3.** Organization and contact pickers can be searched by typing, and can be cleared. Text that isn't one of the choices is refused, and never saved as no link. A deal's contact picker lists the people at the chosen organization first, but allows anyone.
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

- **R1. Organization:** its details, its contacts (with status), its deals (with stage, value and close date), and its open value, won value and number of open deals. Contacts and deals can be added from here with the organization already filled in.
- **R2. Contact:** their details and status, a link to their organization, the deals where they're the main contact, and their timeline. Email and phone open the computer's own mail and phone apps.
- **R3. Deal:** its stage, value, probability, expected revenue and close date, links to its organization and main contact, and its timeline. The stage can be changed here with one click. A late deal says so.
- **R4.** Every record page has edit and delete, and every linked record is a link.

### Activities and timelines

- **A1.** An activity is logged from a contact's or deal's page, and belongs to that one record.
- **A2.** A timeline shows the newest first, by when things happened. Each entry shows its type, date and time, description, and any follow-up with its state: upcoming, due today, overdue or done. A follow-up is overdue from the day after its date.
- **A3.** A contact's timeline includes the entries, stage changes too, of the deals where they're the main contact. Each of those names its deal and links to it.
- **A4.** Logged activities can be edited and deleted from any timeline they appear in. Deleting asks first. Stage changes can't be edited or deleted, because they're the deal's history.
- **A5.** A follow-up can be marked done, or not done again, from the timeline. Removing the follow-up date also clears done.
- **A6.** A change of stage adds an entry such as "Moved from Proposal to Negotiation", however the change was made. Adding a deal, or moving a card within its column, adds none.

### Deals and stages

A deal is in one of six stages. The first four are open. Each has a usual probability of close:

| New | Qualified | Proposal | Negotiation | Won | Lost |
|---|---|---|---|---|---|
| 5% | 15% | 35% | 60% | 100%, fixed | 0%, fixed |

These rules hold wherever the stage is changed: the board, the form or the deal's page.

- **D1.** The deal takes the new stage's usual probability. A probability set by hand is kept until the stage next changes.
- **D2.** Moving to Won or Lost, including from one to the other, sets the close date to today. It can be corrected by hand, but it can't be blank or in the future, so that revenue counts in the right month.
- **D3.** Moving from Won or Lost to an open stage clears the close date.
- **D4.** Moving to Won makes the main contact, if there is one, a customer. Nothing changes this back automatically. Setting or changing the main contact on a deal that's already won doesn't change anyone's status.
- **D5.** A probability or close date typed in the same form as a stage change wins over D1 to D3. Won and Lost still have fixed probabilities.
- **D6.** A deal added at a stage follows the same rules, so one added at Won takes today's date and makes its contact a customer.
- **D7.** A stage change and everything that comes with it are saved together or not at all.
- **D8.** A deal is late if it's open and its close date is before today. No close date means never late.
- **D9.** Expected revenue is value times probability.

### Pipeline

- **P1.** Six columns in order: New, Qualified, Proposal, Negotiation, Won, Lost.
- **P2.** A card shows the deal's name, organization, value, probability and close date. Late deals are marked, in words as well as color. Clicking a card opens the deal.
- **P3.** A card can be dragged to any place in any column, including an empty one, with a clear sign of where it will land. It stays there after a refresh and a restart.
- **P4.** Cards can also be moved with the keyboard: Space picks one up and drops it, the arrow keys move it, and Escape puts it back. Screen readers hear where it is.
- **P5.** The top of the board shows the total value and expected revenue of open deals. Each column shows its count, value and expected revenue. All of them change as soon as the card is dropped, without waiting for the save.
- **P6.** If a move can't be saved, the card and the figures go back and the app says why.
- **P7.** Won and Lost show deals whose close date is within the last 90 days, and say so. Their figures cover those deals only. Older ones are still in the Deals table and count on the dashboard.
- **P8.** Every column has an add button that opens the form at that stage. A deal that's new to a column, other than by dragging, goes to the top.

### Dashboard

- **H1. Key figures:** revenue won this month, deals won this month, open pipeline value, and expected revenue.
- **H2. Revenue won by month:** a line chart of the last 12 months, including this one. A won deal counts in the month of its close date.
- **H3. Deals won by month:** a bar chart of the same months. Months with none show as zero.
- **H4. Open pipeline by stage:** a visual of each open stage's value and expected revenue.
- **H5. Sales funnel:** the value and number of deals that reached New, Qualified, Proposal, Negotiation and Won. It covers all deals, whatever their dates. An open deal counts up to its current stage, even if it was once further on, a won deal in all five, and a lost deal up to the last open stage it was in. A deal added straight to Lost counts in New only.
- **H6. Follow-ups:** every one not done, overdue first and then by date, with its contact or deal. The first eight show, with a way to see the rest. One click marks one done, and the message that confirms it offers to undo it.
- **H7. Recent activity:** the ten latest entries across all contacts and deals, stage changes included, each linked to its record.
- **H8.** Every chart shows exact figures on hover and keyboard focus, and has a text equivalent for screen readers.
- **H9.** A deal can be added from the dashboard.

### Running it and its data

- **S1.** `npm run dev` installs any missing packages, prepares the database, starts the backend and the frontend, and then prints the address to open. If a port is taken or Node.js or uv is missing, it says so plainly. It's written to work the same on Mac, Linux and Windows.
- **S2.** A new database is filled with sample data once. An existing one, even with no records, is left alone.
- **S3.** `npm run seed` replaces everything with the sample data, and `npm run seed:empty` removes every record. Both say how many records will go and ask for a yes first, work while the app is running, and either finish or change nothing. `-- --yes` skips the question for scripts.
- **S4.** Sample data has 25 organizations across 12 industries, 60 contacts at every status, 70 deals at every stage, and 200 activities as well as the deals' stage history. Wins and losses are spread over the past 12 months, some open deals are late, and follow-ups are overdue, due today and coming up. It's the same each time apart from the dates, and uses invented companies with `example.com` addresses.
- **S5.** With 500 organizations, 500 contacts, 500 deals and 5,000 activities, on an ordinary laptop: each API response takes under 200 ms, each screen is ready within a second, and typing in a search or dropping a card responds within 100 ms.
- **S6.** Once installed, using Accountable needs no internet. Fonts and icons are part of the app.

## Technical design

### Shape

The browser loads the React app from Vite at `http://localhost:5173`. Vite passes `/api` requests to FastAPI at `127.0.0.1:8000`, so the browser deals with one address. FastAPI is the only thing that touches the database while the app is in use. The seed commands (S3) open it directly.

**The backend owns the rules.** Stage changes, late deals, totals and dashboard figures are worked out there. There are two exceptions, both so that the screen responds at once. The board moves its own cards and adds them up (P5), and a test compares its figures with the backend's, using `test-data/board-figures.json`. The deal form fills in the probability and close date that go with a stage. The backend still decides what's saved.

| Backend part | Job |
|---|---|
| Routes | The API's addresses, inputs and outputs. No business rules. |
| Services | The rules in this spec. One function handles every stage change. |
| Queries | SQLAlchemy Core statements. No raw SQL, except the `PRAGMA` commands that set up the SQLite connection, such as switching on foreign keys. |
| Clock | One source of today's date, which tests can set. |
| Sample data | What S2 to S4 describe. |

`npm run dev` uses React's production version, because the development version is too slow for S5. Setting `NODE_ENV` to `development` switches it.

### Libraries

| For | Library |
|---|---|
| Pages and addresses | React Router |
| Fetching and refreshing data | TanStack Query |
| Tables | TanStack Table |
| Drag and drop | dnd-kit |
| Charts | Recharts |
| Forms | React Hook Form with Zod |
| Styling | Tailwind CSS |
| Dialogs, pickers and tooltips | Base UI |
| Short messages, such as "Saved" | Sonner |
| Icons and fonts | Lucide, and Fontsource for the three brand fonts |
| Input checks in the API | Pydantic |
| Database changes between versions | Alembic, run at startup |

### Data

SQLite, in `data/accountable.db`, which git ignores. An environment variable, `ACCOUNTABLE_DB`, points the tests at their own file. Foreign keys are switched on.

| Table | Columns |
|---|---|
| `organizations` | `id`, `name`, `website`, `industry`, `notes`, `created_at`, `updated_at` |
| `contacts` | `id`, `name`, `email`, `phone`, `job_title`, `organization_id`, `status`, `created_at`, `updated_at` |
| `deals` | `id`, `name`, `organization_id`, `contact_id`, `stage`, `last_open_stage`, `position`, `value_cents`, `probability`, `close_date`, `created_at`, `updated_at` |
| `activities` | `id`, `type`, `contact_id`, `deal_id`, `description`, `from_stage`, `to_stage`, `occurred_at`, `follow_up_date`, `done`, `created_at`, `updated_at` |

- **Money** is whole cents, so sums are exact.
- **Close and follow-up dates** are plain dates. Moments such as `occurred_at` are stored in UTC and shown in local time.
- **IDs** aren't used again after a record is deleted, so an old address never opens a different record.
- **Links:** deleting an organization or contact blanks the link on its contacts and deals. Deleting a contact or deal deletes its activities. The database enforces both.
- **Activities:** each has either a contact or a deal, never both or neither. The type is `note`, `call`, `email` or `stage_change`. Only the app creates the last.
- **`last_open_stage`** is the last open stage a deal was in, for the funnel (H5).
- **`position`** is a card's place in its column. A move says which card it was dropped above, and the backend renumbers the column. This keeps the order right in Won and Lost, where older cards are hidden.
- **Moving to Postgres:** the design avoids depending on SQLite alone, so moving to Supabase's Postgres shouldn't need a rewrite. Owners and users can be added as columns then.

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

Errors have one shape: a plain-English message and, for bad input, the field it's about. 404 means not found, 409 means the request clashes with current data (such as `before_id` having left that column), 415 means a change wasn't sent as JSON, and 422 means bad input. If two tabs edit the same field, the last save wins.

FastAPI's own page for trying the API is at `http://127.0.0.1:8000/docs`. It's for developers, and it's the one page that needs the internet.

### Security

- **X1.** Both servers listen only on `127.0.0.1`. The backend refuses requests addressed to any other host name, and neither server allows other websites to call it.
- **X2.** Adding and editing are accepted only as JSON, so a form on another website can't submit a change.
- **X3.** Everything typed by the user is shown as plain text, never as HTML.
- **X4.** Unexpected errors are logged in the terminal. The browser gets a general message, without internal details.

## Visual design

The look comes from mockup 2, Day desk: `docs/mockups/2-day-desk.html`, with a screenshot of each screen beside it. Every screen shares it. Where the mockup differs from this spec, such as its probabilities, the spec is right.

- **Navigation:** a Midnight sidebar on the left, with an icon and a name for each section, and the current one in Sea Green.
- **Dashboard:** the key figures and the revenue line come first, with follow-ups beside them, grouped as overdue, today and coming up. Deals won by month and the sales funnel are below the line, then the open pipeline by stage, then recent activity.
- **Pipeline:** white columns with cards in the page color. A bar at the top of each column compares its value with the largest column's.

- **V1. Fonts:** Instrument Sans for headings and body, and JetBrains Mono for money, percentages, counts and dates in tables, so columns line up. Instrument Serif appears only as an accent, such as the date at the top of the dashboard.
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

- **V4.** Main buttons are Sea Green with Midnight text. White on plain Cerulean or Raspberry is too faint at normal sizes, so white text goes on the darker shades. Those all reach at least 4.5 to 1 (WCAG AA) on white, on the page background and on their pale backgrounds.
- **V5.** Color never carries meaning alone. Stages, statuses, late deals and chart series also have words. Raspberry is the alert color, so no stage uses it. Sea Green, Marigold and Coral are faint against white, so the bar charts label their values directly.
- **V6.** Gradient fills are the exception: at most a soft one under the dashboard's line.
- **V7.** The dashboard is the showpiece. It should look striking through scale, spacing, color and well-drawn charts, and not through decoration.
- **V8.** Movement is short and has a purpose, such as a card settling into place. It's switched off when the computer is set to reduce motion.
- **V9.** Light mode only. Designed for 1280 to 1920 pixels wide, and usable at 1024. The board may scroll sideways below 1280.
- **V10.** Everything works from the keyboard, with a visible focus outline. Buttons that are only an icon have a name for screen readers.
- **V11. Words:** plain business English, short labels, no jargon and no exclamation marks. Buttons say what they do, such as "Add deal" or "Delete contact".

## Testing

`npm run check` runs the formatting, lint, complexity, type and secrets checks, then all the automated tests. `npm test` runs just the types and the tests. They use their own ports and databases, so they never touch real data. Unit test coverage has to be at least 80%.

- **Backend (pytest):** every rule in Deals and stages, funnel cases, month boundaries, late and overdue on the day and the day after, deletion, input checks, card order with hidden cards, security, and the seed commands.
- **Frontend (Vitest):** formatting, sorting with blanks, search, board figures, and forms with errors.
- **End to end (Playwright, in its own Chromium):** the main flows in every section, including refresh, starting empty, failed saves, the keyboard, automated accessibility checks and widths from 1024 to 1920. Any unexpected browser console error fails the test. `ACCOUNTABLE_BROWSER` chooses Chrome or Edge instead.
- **Speed:** the backend and browser tests check the limits in S5 with the numbers there. They run last, on their own.
- **By hand, before a change is called done:** someone uses every screen and action it affects in a real browser, the way a salesperson would, and checks them by eye against this spec and the brand. Passing tests is necessary, but it isn't enough.
