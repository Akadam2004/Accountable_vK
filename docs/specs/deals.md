# Spec: Deals

Part of the spec for Accountable. Read `docs/spec.md` first: it has the summary of the whole product, the rules for IDs and the index of the area files.

Related: `records.md` (a deal's fields in 2.1a, the field rules, the delete dialog, and what every table and record page share, including who added it, R5), `users.md` (who changed it, U7), `pipeline.md` (moving deals on the board, A4), `activities.md` (stage-change entries, C5, and the timeline), `design.md` (the stage colours, C3, and the Late badge), `dashboard.md` (the figures deals feed).

## Decisions

- **C4. Each deal remembers the furthest stage it reached.** The funnel shows how much value reaches each stage, lost deals included, which needs each deal's history. So each deal stores a `furthest_stage` (the highest open stage, or Won, it has ever been at), updated on every stage change. The funnel counts deals created in the last 12 months.
- **C6. In the edit form, the probability saved is the one kept.** When the stage is changed in the edit form, the probability field updates to the new stage's usual value as soon as the stage is picked, and it can be typed over before saving. What's saved is kept, and a probability set by hand stays until the stage changes again.
- **C7. One close date with two labels.** The close date is the expected date while a deal is open and the actual date once it's won or lost. It's one field, labelled "Expected close" or "Closed on" depending on the stage. Moving a deal from Won or Lost back to an open stage leaves the date as it is.
- **C10. A deal's main contact can belong to another organization.** It's allowed, but the deal's own organization's contacts are listed first in the picker.

## 2.1 Records

Field rules:

- **2.1e** A new deal's probability is the usual one for its stage: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.
- **2.1g** A won or lost deal's close date is the day it closed, so it's required and can't be after today: "A won or lost deal needs the day it closed." and "A won or lost deal can't close after today." A deal created at Won or Lost with no date still gets today (2.2.2). An open deal's expected close date can be blank or any day. This way every closed deal counts on the dashboard.

## 2.2 Stage changes

Whenever a deal's stage changes, whether by drag or in the edit form:

- **2.2.1** Its probability becomes the new stage's usual one (see C6 for the edit form).
- **2.2.2** If the new stage is Won or Lost, its close date becomes today. In the edit form the date fills in with today when Won or Lost is picked, and can be typed over before saving, as the probability can (C6).
- **2.2.3** Its `furthest_stage` is updated.
- **2.2.4** A `stage_change` activity is added, dated now, reading "Moved from Proposal to Negotiation", with the person who changed the stage as who added it (U7).
- **2.2.5** It goes to the bottom of its new column, unless it was dropped at a particular place: at the top of the column, or straight after a particular card. If that card has left the column in the meantime, it goes to the bottom.

**2.2.6** Creating a deal isn't a stage change. It adds no stage-change entry, and its `furthest_stage` starts at its own stage, or at New for a deal created at Lost.

## 2.3 Deletes

- **2.3d Deal:** activities linked only to it, including its stage changes, are deleted. Activities also linked to a contact are kept, linked to the contact only.

## 2.4 Sections

Deals table:

- **T5** Deals: name, organization, main contact, stage, value, probability, close date. A late deal (open, with a close date before today) shows a "Late" badge and its date in Raspberry.

Record page:

- **R3** Deal (`/deals/:id`): details including stage, value, probability, expected revenue and close date (with the Late badge when late), organization and main contact (linked), and the timeline with "Log activity".

## 3.3 API

| ID | Method and path | Purpose |
|---|---|---|
| A3 | `GET/POST /deals`, `GET/PATCH/DELETE /deals/{id}` | Deals, with organization and contact names; PATCH applies the rules in 2.2 |
