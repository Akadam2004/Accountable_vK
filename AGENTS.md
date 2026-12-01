# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It's a short summary of the whole product as it stands today, with an index of the area files in `docs/specs/`, one per product area (such as `docs/specs/deals.md`), which hold the detail. Then read only the area files the current change touches, found from the index.

- `docs/STANDARDS.md`: how code is written in this repo. Follow it in every change
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/IMPROVE.md`: follow it at Deploy, after the review fixes and before the merge

Each change has a folder, `docs/changes/<branch name>/`, holding its `intent.md` (what the change is for) and `plan.md` (how it's built). Read only the folder for the current branch (`git branch --show-current`). The other folders are records of past changes, such as `docs/changes/mvp/` for the first build: don't read them or work from them.

A change keeps its `plan.md` true as well: a file it touches that the plan doesn't list is added to the plan, under "Found during the build", in the same change, including a fix made after ui-check or a review.

A change keeps the spec up to date in the same change, on its branch: it updates every area file in `docs/specs/` that it affects, and `docs/spec.md` when the summary or the index changes, so that once it's merged the spec still describes the whole product, with the change in it. A new area gets its own file in `docs/specs/` and a row in the index. Each ID lives in one file and is never reused or renumbered.

Update `docs/STATUS.md` when you finish a piece of work

## Checks and tests

Run `npm run check` before you call a piece of work done, and fix what fails until it passes. Fix the code, not the rules: don't add disable comments, ignores or exclusions, loosen a setting, or skip or weaken a test. If a rule doesn't suit this project, ask first.

`npm run check` runs every check, even after one fails, then prints a summary and fails if any of them failed:

- Prettier, and ESLint with the recommended TypeScript, React Hooks and accessibility rules, over the whole repo apart from git-ignored files and `docs/mockups/`. Prettier also skips Markdown, the rest of `docs/` and the files npm and Claude Code write themselves.
- ruff format and ruff check for the backend
- a maximum cyclomatic complexity of 15 per function (ESLint's `complexity` and ruff's C901)
- tsc for the frontend and ty for the backend
- gitleaks, over every commit on every branch and the files on disk, where only the git-ignored `.env`, and Supabase's publishable key in the git-ignored build (`frontend/dist/`), are allowed. It needs gitleaks installed.
- everything `npm test` runs. Unit test coverage under 80%, in the backend or the frontend, fails it.

`npm run check:quick` runs the same checks without the end-to-end tests, for checking as you go. `npm run format` fixes the formatting.

Hooks back this up:

- In Claude Code, finishing a turn runs `npm run check:quick` (`.claude/hooks/check-on-stop.mjs`), and you're sent anything that fails. Fix it and run the check again yourself, because the hook blocks only once a turn.
- In Claude Code, you can't edit `.env` (`.claude/hooks/protect-env.mjs`). Shell commands that name it are blocked too. Ask the person to change it.
- A git pre-commit hook (`lefthook.yml`, set up by `npm install`) formats the staged files, then checks lint, types and gitleaks. Don't skip it with `--no-verify`.

On GitHub, every push to any branch runs a gitleaks scan of every commit, then `npm run check:quick` (`.github/workflows/ci.yml`). CI leaves out the end-to-end tests, so `npm run check` on this computer is the only place they run: run it before every merge.

`npm test` runs the three test suites in turn, stopping at the first that fails:

1. `npm run test:backend`: pytest, in `backend/tests/`, with coverage
2. `npm run test:frontend`: Vitest (`frontend/src/**/*.test.ts(x)`), with coverage
3. `npm run test:e2e`: Playwright, in `e2e/`, in the installed Google Chrome. It starts its own API and web app on ports 8001 and 5174, so it needs nothing else running and works while `npm run dev` is running.

The tests use a database of their own and never touch `data/accountable.db`. A stray `test.only` or `it.only` fails the run, so it can't quietly skip the other tests.

Write tests that pass on any day and on a slower machine. The sample data's dates follow the day it's seeded (spec C9), and GitHub's runner is about 2.3 times slower than a Mac. So when what a test expects depends on dates, such as which entries are newest or which deals are late, work it out from the API rather than writing in what the sample data shows today. Before each step, wait for what that step needs on the page, such as an overlay gone, not for the network to go quiet or for a set time. Two end-to-end tests have failed this way (see "Mistakes seen" in `docs/STATUS.md`).
