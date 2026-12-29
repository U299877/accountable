# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands: the problem, the requirements and the design.

- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/standards.md`: the coding standards. Read it before writing or changing code
- `docs/review.md`: how changes are reviewed
- `docs/mockups/`: the design mockups. Mockup 2, Day desk (`2-day-desk.html`), is the chosen look
- `docs/changes/<branch name>/`: one folder for each change, named after its branch, with its `intent.md` (what the change is for) and `plan.md` (the order of work and the tests)

Read only the current change's folder, the one that matches the current branch. The others are the history of past changes, so don't read them.

Update `docs/STATUS.md` when you finish a piece of work

# Python

- Always use `uv` as the Python package manager. Never use `pip`, `poetry`, `pipenv` or `conda`.
- Always run Python code and tools with `uv run` (e.g. `uv run script.py`, `uv run pytest`), never with bare `python`.
- Always add dependencies with `uv add <package>` (`uv add --dev <package>` for dev dependencies), never with `pip install` or `uv pip install`.
