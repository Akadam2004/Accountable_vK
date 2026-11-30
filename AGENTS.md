# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands today.

- `docs/STANDARDS.md`: how code is written in this repo. Follow it in every change
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Each change has a folder, `docs/changes/<branch name>/`, holding its `intent.md` (what the change is for) and `plan.md` (how it's built). Read only the folder for the current branch (`git branch --show-current`). The other folders are records of past changes, such as `docs/changes/mvp/` for the first build: don't read them or work from them.

A change updates `docs/spec.md` on its branch, so that once it's merged the spec still describes the whole product, with the change in it.

Update `docs/STATUS.md` when you finish a piece of work

## Testing

`npm test` runs every test and fails if any test fails. Run it before you call a piece of work done, and fix what fails rather than skipping or weakening a test.

It runs three suites in turn, stopping at the first that fails:

1. `npm run test:backend`: pytest, in `backend/tests/`
2. `npm run test:frontend`: the TypeScript type check, then Vitest (`frontend/src/**/*.test.ts(x)`)
3. `npm run test:e2e`: Playwright, in `e2e/`, in the installed Google Chrome. It starts its own API and web app on ports 8001 and 5174, so it needs nothing else running and works while `npm run dev` is running.

The tests use a database of their own and never touch `data/accountable.db`. A stray `test.only` or `it.only` fails the run, so it can't quietly skip the other tests.
