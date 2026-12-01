# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong, and its tests pass on any day and on a slower machine.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what `docs/spec.md`, the area files in `docs/specs/` for every area it touches, and the change's own `docs/changes/<branch name>/plan.md` say, with nothing missing and nothing extra. Find the area files from the index in `docs/spec.md`.
- **Described by the spec:** flag any code that neither `docs/spec.md` nor an area file in `docs/specs/` describes.
- **Spec kept up to date:** the change updates, in the same change, every area file it affects, and `docs/spec.md` when the summary or the index changes. Flag an area file that still describes its area as it was before the change, a new area with no file of its own or no row in the index, a requirement put in another area's file, and an ID that's reused, renumbered or in more than one file.
- **Follows STANDARDS.md:** the change follows the coding standards in `docs/STANDARDS.md`.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.