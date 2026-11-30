# Improve the harness

Run this at Deploy, after the review fixes and before the merge. It changes the harness (`AGENTS.md`, `docs/REVIEW.md`, the checks, the hooks and this file), not the product. `docs/STANDARDS.md` belongs to the person, so suggest changes to it rather than making them.

1. Look at what went wrong on this change: the review's findings, what the person corrected or had to ask for again, and what the checks caught along the way, not only in the last run. The last two are in the change's sessions, so read them if your agent keeps them, or ask the person.
2. Add each mistake to "Mistakes seen" in `docs/STATUS.md`, with where it happened. If it's already there from an earlier change, it has now happened twice.
3. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Note in "Mistakes seen" what was done.
4. Remove anything out of date. Check what `AGENTS.md`, `docs/REVIEW.md` and `docs/TECH_STACK.md` say about the checks, hooks and commands against how they work now.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
