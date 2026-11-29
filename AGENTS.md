# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack

- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

`npm test` runs every test and fails if any test fails. Run it before you call a piece of work done, and fix what fails rather than skipping or weakening a test.

It runs three suites in turn, stopping at the first that fails:

1. `npm run test:backend`: pytest, in `backend/tests/`
2. `npm run test:frontend`: the TypeScript type check, then Vitest (`frontend/src/**/*.test.ts(x)`)
3. `npm run test:e2e`: Playwright, in `e2e/`, in the installed Google Chrome. It starts its own API and web app on ports 8001 and 5174, so it needs nothing else running and works while `npm run dev` is running.

The tests use a database of their own and never touch `data/accountable.db`. A stray `test.only` or `it.only` fails the run, so it can't quietly skip the other tests.
