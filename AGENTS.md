# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands today.

- `docs/STANDARDS.md`: how code is written in this repo. Follow it in every change
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/REVIEW.md`: how changes are reviewed
- `docs/mockups/`: the design mockups. Mockup 2, Day desk (`2-day-desk.html`), is the chosen look
- `docs/IMPROVE.md`: how to improve this harness. Follow it at Deploy, after the review fixes and before the merge

Each change has a folder, `docs/changes/<branch name>/`, holding its `intent.md` and `plan.md`. Read only the folder for the current branch. The others are records of past changes.

Update `docs/STATUS.md` when you finish a piece of work. If the work adds or changes behavior, a file or a test, update `docs/spec.md` to match in the same change, so the spec still describes the whole product. A note in STATUS.md doesn't count.

The project owner makes the commits. Don't commit unless asked, and don't put commits in a plan.

## Python

- Always use `uv` as the Python package manager. Never use `pip`, `poetry`, `pipenv` or `conda`.
- Always run Python code and tools with `uv run` (e.g. `uv run script.py`, `uv run pytest`), never with bare `python`.
- Always add dependencies with `uv add <package>` (`uv add --dev <package>` for dev dependencies), never with `pip install` or `uv pip install`.

## Checks and tests

Run `npm run check` from the project root before calling any work finished, and fix failures until it passes. Fix the code, not the rules: don't add disable comments, ignores or exclusions, or loosen a setting. If a rule doesn't suit this project, ask first.

It runs Prettier, ESLint, Black, isort, ruff and gitleaks, then everything `npm test` runs, ends with a summary, and exits with an error if any of them failed. Black formats the Python and isort sorts its imports. Ruff only looks for mistakes and complexity, so don't use `ruff format`. `npm run format` fixes the formatting. `npm run check:quick` leaves out the end-to-end and speed tests, for checking as you go.

`npm test` runs the type checks (tsc and ty), the backend unit tests (pytest), the frontend unit tests (Vitest), the end-to-end tests (Playwright) and then the speed tests on their own. Unit test coverage under 80% fails it. It uses its own temporary databases. It picks the number of end-to-end workers from the machine's cores and memory. `ACCOUNTABLE_TEST_WORKERS=2 npm test` sets it by hand.

To run one part, use `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`. Playwright refuses to start on its own, because `npm run test:e2e` is what sets up its databases.

Hooks run some of this for you. Before each commit, lefthook formats the staged files, then runs the lint, type and secrets checks; don't skip it with `--no-verify`. When you finish a turn, a hook runs `npm run check:quick` and sends any failure back to you, once. Another hook stops any edit to `.env`, including any shell command that names it.

On every push, GitHub Actions runs gitleaks and then `npm run check`, from `.github/workflows/ci.yml`. The end-to-end tests leave a report, with a screenshot of each failure, in `playwright-report/`, and CI keeps it when the check fails.
