The project has not yet started.
## Done

- `docs/intent.md` refined after an interview: stage probabilities, delete behaviour, required fields, activity links, dashboard range, Won/Lost columns, close dates, sample data size, and three more success criteria (speed, keyboard access, daily use).
- `docs/spec.md` written: requirements and design for the MVP following the `brand` skill, with ten concerns and recommendations at the top.
- The spec's ten concerns are resolved with their recommended fixes, and the technical ones (bundled fonts, accessible colour shades, libraries, deal position and furthest stage, stage-change activities, relative sample dates, Node and uv prerequisites) are added to `docs/TECH_STACK.md`.
- `docs/intent.md` updated with the spec's product decisions: how the funnel counts, stage-change entries, probability in the edit form, the close date label, and picking a deal's main contact.
- `docs/mockups/`: three design options (A, B, C) for the dashboard and the pipeline, as HTML files with a Playwright screenshot of each at 1440px wide. They share `shared/tokens.css` (brand tokens) and `shared/data.js` (sample data, built so the figures add up). The HTML files open directly in a browser.
- Option B chosen. `docs/spec.md` updated to match it: the dashboard and pipeline requirements, layout, type sizes, colour tokens and screen sketches, plus three new concerns from the mockups (pipeline width, sample data size, stage colours always labelled). The sample data in `docs/intent.md` and the spec is now about 60 deals (18 open, 24 won, 18 lost).
