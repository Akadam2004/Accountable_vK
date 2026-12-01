# Spec: Contacts

Part of the spec for Accountable. Read `docs/spec.md` first: it has the summary of the whole product, the rules for IDs and the index of the area files.

Related: `records.md` (a contact's fields in 2.1a, the field rules, the delete dialog, and what every table and record page share), `deals.md` (the deals a contact is the main contact for, C10), `activities.md` (the timeline).

## 2.3 Deletes

- **2.3c Contact:** activities linked only to it are deleted. Activities also linked to a deal are kept, linked to the deal only. Deals it's the main contact for are kept, with no main contact.

## 2.4 Sections

Contacts table:

- **T4** Contacts: name, organization, job title, email, phone, status. A status filter (All, Lead, Qualified, Customer) sits next to the search and combines with it.

Record page:

- **R2** Contact (`/contacts/:id`): details, organization (linked), deals they're the main contact for, and the timeline with "Log activity".

## 3.3 API

| ID | Method and path | Purpose |
|---|---|---|
| A2 | `GET/POST /contacts`, `GET/PATCH/DELETE /contacts/{id}` | Contacts, with organization name |
