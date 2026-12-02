# Spec: Activities

Part of the spec for Accountable. Read `docs/spec.md` first: it has the summary of the whole product, the rules for IDs and the index of the area files.

Related: `records.md` (an activity's fields in 2.1a and 2.1b, the delete dialog, and the timeline panel on the record pages in 4.6), `users.md` (who added an activity, U7), `deals.md` (the stage changes that add entries, 2.2), `contacts.md` and `deals.md` (the pages that show a timeline), `dashboard.md` (follow-ups and recent activity, D6, D7 and D9).

## Decisions

- **C5. Stage changes are system activities.** The "Moved from Proposal to Negotiation" entries appear by themselves. They are activities of a fourth, system type, `stage_change`, linked only to the deal. They can't be edited or deleted on their own, and they go when the deal is deleted.

## 2.1 Records

Field rules:

- **2.1f** Activities logged from a contact page start linked to that contact, and from a deal page to that deal and its main contact. Either link can be changed or cleared, as long as one remains.
- **2.1i** An activity logged from an organization's page starts with no contact and no deal. Its contact and deal pickers list that organization's first, under its name, then "Everyone else", as the deal form's contact picker does (C10). Saving with neither picked shows "Link the activity to a contact, a deal or both."

## 2.3 Deletes

- **2.3e Activity:** just the activity.

## 2.4 Sections

Record pages:

- **R4** Timeline, on the contact, deal and organization pages: newest first by date. Each entry shows its type icon, description, date, who added it (U7), links to the other record when it has both, its follow-up date and done state, and Edit and Delete, except for stage changes.

## 3.3 API

| ID | Method and path | Purpose |
|---|---|---|
| A5 | `GET /activities?contact_id=&deal_id=&organization_id=`, `POST /activities`, `PATCH/DELETE /activities/{id}` | Timelines and logging; `organization_id` gives the activities whose contact or deal belongs to that organization, and an unknown id gives an empty list, as an unknown `contact_id` does; stage changes refuse PATCH and DELETE with 409 |
