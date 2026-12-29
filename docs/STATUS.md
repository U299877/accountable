# Status

The MVP is built and merged to `main`. It was built in the phases in `docs/changes/mvp/plan.md`. `docs/spec.md` describes the product as it stands.

- **Planned and designed:** the intent, the spec and the plan are agreed, and mockup 2, Day desk (`docs/mockups/2-day-desk.html`), is the chosen look.
- **Phase 1, a running skeleton: done.** One command starts the app, and the sidebar, brand colors and fonts are in place.
- **Phase 2, data and rules: done.** The app makes and updates its database tables when it starts. The rules for stage changes, card order, late deals, expected revenue, the funnel and deleting are built and tested. Nothing on screen uses them yet, so the app looks the same as after Phase 1.
- **Phase 3, the API and sample data: done.** Every address in the spec works, with its input checks and error messages. A new database is filled with sample data the first time the app starts, and two commands replace or remove every record.
- **Phase 4, organizations: done.** The Organizations section works from start to finish: search, sort, pages, add, edit and delete. The table, form and dialogs are shared, ready for contacts and deals.
- **Phase 5, contacts and deals: done.** Both sections work like Organizations. Contacts can be filtered by status, late deals say so, and the forms have searchable pickers for organizations and contacts. Changing a deal's stage in its form fills in the probability and close date that go with it.
- **Phase 6, record pages and timelines: done.** Names in the tables open a page for each organization, contact and deal, with links between them. Notes, calls and emails can be logged on contacts and deals, with follow-ups that one click marks done. A deal's stage can be changed from its page.
- **Phase 7, the pipeline: done.** Deals are cards on a board with a column for each stage. Cards can be dragged or moved with the keyboard, the figures change at once, and a move that can't be saved goes back.
- **Phase 8, the dashboard: done.** It shows this month's sales, revenue and deals won over 12 months, the sales funnel, the open pipeline by stage, follow-ups that one click marks done, and recent activity.
- **Phase 9, the finish: done.** With 500 organizations, contacts and deals and 5,000 activities, every screen, search and card drop is within the limits in the spec. Every screen and form passes automated accessibility checks and works from the keyboard. A fresh copy was started with the one command and used from start to finish in a real browser.
- **Merged: done.** The whole MVP was merged to `main` on Dec 28, 2026, with the changes from the review below.
- **Docs reorganized: done.** The MVP's intent and plan are in `docs/changes/mvp/`, and each later change gets a folder of its own. The spec now covers the whole product, checked against the code.
- **Coding standards: done.** They are in `docs/STANDARDS.md`. `AGENTS.md` points to them, and reviews check changes against them.
- **Checks and hooks: done.** `npm run check` runs the formatting, lint, complexity, type and secrets checks and every test. Hooks run parts of it before each commit and when the coding agent finishes a turn. `.github/workflows/ci.yml` runs it on every push, but hasn't run on GitHub yet.
- **Planned for later: dark mode.** The intent and the plan are in `docs/changes/dark-mode/`. None of it is built yet.
- **Still to do:** nobody has tried the app with a real screen reader yet.

## Review before merging

Reviewed on Dec 28, 2026 against `docs/REVIEW.md`. Style points are left out. All four points are closed.

1. **Fixed. Security: other websites on this computer could read, change and delete records.** Vite allowed any page on a `localhost` or `127.0.0.1` address to call the app, and to download the database file, which breaks X1 in the spec. It's now switched off in `frontend/vite.config.ts`, and a browser test checks that another website is refused.
2. **Fixed. Bug: a typing mistake in a picker was lost, and could remove the link.** Text that isn't a choice now stays in the field with a message, and the form isn't saved. Escape in a picker also removed the link, and now closes the form. The tests cover the organization and main contact pickers.
3. **Closed. Merge: 169 files in `community_contributions/` would be deleted.** They were removed on purpose, in a commit of their own (`8671176`).
4. **Fixed. Merge: the app wasn't in the branch yet.** The code, tests, `package.json`, lock files and `docs/REVIEW.md` are now committed (`5148f90`).

## Running it

You need [Node.js](https://nodejs.org) 24 or later and [uv](https://docs.astral.sh/uv/).

1. In this folder, run `npm run dev`. The first time, it installs what it needs, which takes the internet and a minute or more.
2. Open http://localhost:5173 when it says Accountable is ready.
3. Press Ctrl+C in the terminal to stop it.

## Sample data, or starting empty

- `npm run seed` replaces every record with fresh sample data. Its dates are set around today.
- `npm run seed:empty` removes every record, so you can start with your own. The sample data doesn't come back unless you run `npm run seed`.

Both say how many records will go, and do nothing unless you type yes. They can't be undone. You can run them while the app is open; refresh the page afterwards. To skip the question in a script, add `-- --yes`.

## Testing it

`npm run check` runs everything, and `npm run check:quick` leaves out the end-to-end and speed tests. Both need [gitleaks](https://github.com/gitleaks/gitleaks#installing), which looks for secrets. On Windows, install it with `winget install -e --id Gitleaks.Gitleaks`, then open a new terminal.

`npm test` runs the type checks and all the tests. `npm run test:backend`, `npm run test:frontend` and `npm run test:e2e` run one part each. The tests use their own ports and databases, so they can run while the app is open.

The end-to-end tests run several files at once. The speed tests come last, on their own, and can fail if the computer is busy with something else, so run them again before looking for a cause.

The browser tests use Playwright's own Chromium (install it once with `npx playwright install chromium`), because company policies on Edge and Chrome can block pages or add desktop shortcuts on every run. To use another browser, set the environment variable `ACCOUNTABLE_BROWSER` to `msedge` or `chrome`.

## Working on the frontend

`npm run dev` uses the fast version of React, because the development version is too slow with a lot of records. With it, saving a file reloads the page. For React's extra warnings, and changes that appear without a reload, set the environment variable `NODE_ENV` to `development` first.
