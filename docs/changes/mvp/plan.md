# Plan: build the Accountable MVP

How to build what `docs/spec.md` describes, to match mockup 2 (`docs/mockups/2-day-desk.html`). IDs such as D3 are the spec's requirements. If this plan and the spec disagree, the spec is right.

## Files that change

**New, at the root**
- `package.json`, `package-lock.json`: the npm scripts, with `frontend/` as a workspace
- `pyproject.toml`, `uv.lock`, `.python-version`: the backend's packages, on Python 3.12
- `scripts/`: small Node scripts that check for uv and free ports, install what's missing, and start both servers (S1)
- `test-data/board-figures.json`: example deals and their correct totals, read by both the backend and the frontend tests
- `data/`: made by the app for its database, and ignored by git

**New, in `backend/`**
- `app/main.py`, `app/routes/`: the API, its error format and its host check (X1 to X4)
- `app/schemas.py`: what each address accepts and returns, with the input checks (F4 to F6)
- `app/services/`: the rules, with one function for every stage change (D1 to D9)
- `app/queries/`, `app/tables.py`, `app/db.py`: tables and SQLAlchemy Core queries
- `app/clock.py`: today's date, which tests can set
- `app/seed.py`: sample data, and the reset and start-empty commands
- `migrations/`: Alembic
- `tests/`: pytest

**New, in `frontend/`**
- `index.html` and the config files for Vite, TypeScript and Vitest
- `src/api/`: typed calls to the backend, and when to refresh
- `src/components/`: sidebar, table, forms, pickers, dialogs, timeline and labels
- `src/pages/`: dashboard, pipeline, the three tables, the three record pages and "not found"
- `src/lib/`: money, dates, sorting and board figures; `src/theme.css`: brand colors and fonts
- Vitest tests sit beside the files they test

**New, in `e2e/`**: Playwright tests and their config

**Changed**
- `docs/STATUS.md`: after every phase, and how to run the app
- `docs/plan.md`: each phase ticked off when it's done
- `AGENTS.md`: a pointer to the spec and this plan
- `.gitignore`: only if a tool creates something it misses

**Not changed:** `README.md`, `docs/intent.md`, `docs/mockups/`, `course/`. If the build finds a gap in the spec, it stops and asks.

## Order of work

Each phase ends with `npm test` passing, the new screens checked in a real browser, `docs/STATUS.md` updated and a local commit. Then the build stops, so you can try it before the next phase. Nothing is pushed.

**Phase 1 (done): A running skeleton.** Both servers start with `npm run dev`, and the browser shows the sidebar and a page that reads `/api/health`. All three kinds of test run from `npm test`, against their own database and ports.
*Covers S1, S6, X1, G1, V1 to V3. The visual rules V1 to V11 apply to every screen from here on, and Phase 9 checks them all.*

**Phase 2 (done): Data and rules.** Tables, migrations, the clock, and the services for stage changes, deleting, late deals, card order and the funnel. No screens. This comes early because every screen depends on it.
*Covers D1 to D9, A6, the sums behind H5, and the data design.*

**Phase 3 (done): API and sample data.** Every address in the spec, its input checks and errors, the sample data, `npm run seed` and `npm run seed:empty`.
*Covers S2 to S4, F4 to F6, X2, X4.*

**Phase 4 (done): Organizations, start to finish.** One section complete: search, sort, pages, add, edit and delete, with empty states and error messages. It's the simplest record, so it's the place to get the shared table, form and dialogs right.
*Covers T1 to T4, F1, F2, F4, F5, F7, F8 and G2 to G5, for organizations.*

**Phase 5 (done): Contacts and Deals.** The same parts reused, plus the status filter, pickers, money, dates and late labels.
*Covers T5, T6, F3, F6, G7, G8, and everything in Phase 4 for contacts and deals.*

**Phase 6 (done): Record pages and timelines.** The three record pages, opened from the names in the tables, and logging, editing, finishing and deleting activities.
*Covers R1 to R4, A1 to A5, G6, X3.*

**Phase 7 (done): Pipeline.** The board to match the mockup: dragging, keyboard moves, instant figures, undo on failure, and adding in a column.
*Covers P1 to P8.*

**Phase 8 (done): Dashboard.** Key figures, the line, bar, pipeline and funnel charts, follow-ups and recent activity, to match the mockup.
*Covers H1 to H8.*

**Phase 9 (done): Finish.** Speed with the full numbers in S5, keyboard and screen reader checks, widths from 1024 to 1920, every screen when empty, a comparison with the mockup, and a full run by hand.
*Covers S5, a final check of V1 to V11, and success criterion 8.*

## Risks

- **Dragging is the hardest part.** Order, hidden older cards, undo and keyboard moves all meet there. *So:* the ordering rules are built and tested in Phase 2, before any dragging.
- **Board figures are worked out twice,** in the browser and the backend, and could drift apart. *So:* both are tested against the same file, `test-data/board-figures.json`.
- **Dates can break tests** around midnight, at a month's end or in another time zone. *So:* the backend decides today, late and overdue and sends the answers, and tests set the date.
- **Tests could touch real data.** *So:* they always use a temporary database, with fresh sample data for each end-to-end test file, and refuse to run on `data/accountable.db`.
- **The seed commands wipe data.** *So:* they ask first, do everything in one transaction, and tests cover answering no.
- **Seeding while the app runs** can find the SQLite file locked, above all on Windows. *So:* the commands empty and refill the tables, never delete the file, and wait briefly for a lock.
- **SQLite needs `PRAGMA` commands** to switch on foreign keys, and the stack says no raw SQL. *Agreed:* they're limited to the connection setup in `db.py`, as the one exception.
- **Brand colors are faint in charts.** *So:* values are labeled directly, and small text uses the darker shades in V3.
- **Starting on another computer** is only tested here on Windows. *So:* the scripts use Node, with no shell commands, but Mac and Linux stay unproven until someone tries them.
- **New library versions** may differ from what the agent remembers. *So:* it checks current documentation when adding each one, and the lock files fix the versions.
- **The mockup's probabilities are out of date.** It shows 10, 25, 50 and 75%, and the agreed ones are 5, 15, 35 and 60%. *So:* the build takes its numbers from the spec, and only the look from the mockup.

## Proof

`npm test` runs everything below and fails if anything fails. Each rule's tests are written in the phase that builds it.

**Backend unit tests (pytest)**
- Stage changes: every rule from D1 to D8, by drag, by form and when adding, and nothing saved if one part fails
- Late and overdue: the day before, the day itself, the day after, and no date
- Funnel: open, won, lost from each stage, moved back a stage, and added straight to Lost
- Months: first and last day, a year's end, and months with no wins
- Money: cents, rounding only after adding up, and expected revenue
- Card order: top, middle, end, same column, empty column, and Won with older cards hidden
- The 90-day limit: day 90 and day 91
- Deleting: links blanked, activities deleted, and counts correct for each kind of record
- Timelines: order, entries from a contact's deals, and stage entries that can't be edited or deleted
- Input checks: each field's limits, bad emails and websites, and future dates
- Seeding: fills a new database once, leaves an empty one alone, and handles yes, no and `--yes`
- Security: other host names and non-JSON changes refused, and no internal details in errors

**Frontend unit tests (Vitest)**
- Money and date formatting
- Search, sorting with blanks last, stage and status order, and paging
- Board figures after a move, matching the backend's examples, and undo after a failed save
- Forms: errors beside fields, typed text kept, and a warning before losing changes
- Delete messages for one, several and no linked records
- Empty states and "no matches"

**End-to-end tests (Playwright, in Chrome)**
- Start: the app opens on the dashboard with sample data, and every section opens (criterion 1)
- Records: add, search, sort, edit and delete one of each kind, then refresh and restart (criterion 2)
- Commands: start empty, visit every screen, restart, then reset (criterion 2)
- Links: filter contacts, and follow links between records (criterion 3)
- Pipeline: drag between and within columns, check figures, refresh, win, reopen, add in a column, and move by keyboard (criterion 4)
- Failed save: the card and figures go back, with a message
- Activities: log, edit, mark done and delete, on a contact and a deal (criterion 5)
- Dashboard: win a deal and add a follow-up, then check the figures against the data (criterion 6)
- Unsafe text: a name containing HTML shows as plain text
- Any error in the browser's console fails the test

**Speed:** API times with 500 of each record and 5,000 activities (S5)

**By hand, before it's called done**
- Every screen and action in a real browser, the way a salesperson would use it (criterion 8)
- Screenshots of the dashboard and pipeline compared with mockup 2, and every screen checked against the brand (criterion 7)
- Starting from a fresh copy with one command, then using it with the internet off
