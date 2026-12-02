# Spec: Sign-in and users

Part of the spec for Accountable. Read `docs/spec.md` first: it has the summary of the whole product, the rules for IDs and the index of the area files.

This file holds signing in and out, who's who, recording who added and changed each record, the stand-in user for this computer and the tests, and the user menu.

Related: `records.md` (the `created_by` and `updated_by` fields, 2.1b, and who added a record on its page, R5), `colour-mode.md` (the theme in the user menu, M1), `deploy.md` (the Supabase settings, and the security headers that protect the session, 3.7), `sample-data.md` (the made-up teammates, C24), `design.md` (the top bar, 4.4, and the user menu's look, 4.5), `export.md` ("Export all data" in the user menu, E2).

## Decisions

- **C17. Accountable keeps its own list of users.** Supabase holds the people who can sign in, but with only the publishable key the API can't look anyone up there, and a record has to go on showing who added it after that person is removed. So the API keeps a `users` table of its own, with each person's Supabase id, email and name, kept up to date from each request's sign-in, and each record points to the people who added it and last changed it. The name comes from the user's metadata in Supabase, which a person can change for themselves, so it's only ever a label: nothing in Accountable decides what someone may do from it.
- **C18. A stand-in user for this computer and the tests.** `npm run dev`, the end-to-end tests and ui-check have to sign in offline, without anyone's real password, and without touching Supabase. So they sign in as a stand-in user, one of the sample data's made-up teammates (C24), with one button and no password. Stand-in sign-in is a setting that only `npm run dev` and the tests turn on, and the built app can't use it: the API won't start with it on unless its database is a SQLite file and it isn't serving the built frontend, and the built frontend doesn't contain the button.
- **C19. The session is kept in the browser, and the page runs only its own scripts.** So that a reload or a new tab stays signed in, Supabase's JavaScript client keeps the session (its access token, and the refresh token that renews it) in the browser's local storage. Any script on the page could read it there, so the built app sends a content security policy that lets the page run scripts only from its own address and talk only to itself and Supabase (3.7). The browser sends the access token with every API call, and the API checks it every time and takes the person from it, never from anything else in the request.

## 2.8 Sign-in and users

- **U1** The API refuses by default: every route under `/api` answers 401 with "Sign in to continue." without a valid sign-in, apart from three that are open on purpose. They are the health check (A8), which Render calls and which says only that the API is running, and the test reset (A9) and the stand-in sign-in (A13), which exist only under the tests and `npm run dev`. The built frontend's own files are open too, since they hold no data. The built app doesn't publish the API's own description (`/docs`, `/redoc` and `/openapi.json`), which lists every route, so those addresses show the app's page like any other. Signed out, every address shows the sign-in screen, and after signing in the page that was asked for shows.
- **U2** The sign-in screen asks for an email and a password, both required ("Enter your email." and "Enter your password."), with a "Sign in" button. A wrong email or password shows "That email and password don't match." and keeps the email. If Supabase can't be reached, it shows "Couldn't reach the sign-in service. Check your internet connection and try again." While it checks, the button reads "Signing in" and can't be pressed again. There's no sign-up and no password reset: people are added in Supabase's dashboard, and a line under the form says "Need an account? Ask whoever looks after Accountable for your team."
- **U3** Staying signed in: a reload or a new tab stays signed in (C19), and the session is renewed in the background while the app is open. If it can't be renewed, or the API answers 401, the sign-in screen shows at the same address with the line "Your session has ended. Sign in again.", and signing in goes back to the same page.
- **U4** "Sign out", in the user menu, ends this browser's session only. It asks Supabase for its local scope by name, since Supabase's JavaScript client otherwise signs the person out on every device. The browser forgets the session even when Supabase can't be reached, clears every record held in the page's memory, and shows the sign-in screen. Other tabs in the same browser follow at once.
- **U5** A person's name is the display name in their Supabase user's metadata (`display_name`, or failing that `full_name` or `name`), or their email if there's none. Their initials are the first letters of the name's first and last words, such as "AM" for Alex Morgan, or one letter for a one-word name. With no display name, the initials come the same way from the part of the email before the @, split at dots, dashes and underscores, so `alex.morgan@…` gives "AM" and `alex@…` gives "A". Initials are in capitals.
- **U6** Each person's name and email come from their sign-in (C17), so a name changed in Supabase shows once their session next renews or they sign in again. Someone removed from Supabase can't sign in again, and the sign-in they already have stops working when its access token expires, within an hour on Supabase's default settings. What they added still shows their name.
- **U7** Who added and who changed: the API records the signed-in person as who added each organization, contact, deal and activity, and as who last changed it on every change, including a pipeline move and marking a follow-up done. It takes the person from the session (C19), never from the request's fields. Links cleared by a delete (2.3), and other deals' places shifting when a card is moved, don't count as changes.
- **U8** Stand-in sign-in (C18): when it's on, the sign-in screen shows, in place of the email and password, the line "This copy runs on this computer with sample data. No password needed." and one button, "Sign in as Alex Morgan". It needs no internet connection. Signing out comes back to this screen.
- **U9** The user menu: a round button with the signed-in person's initials, at the right end of the top bar on every page (4.4), named "AM, menu for Alex Morgan" for screen readers and voice control, starting with the initials it shows (WCAG 2.5.3, label in name), with the tooltip "Menu for Alex Morgan". It opens a menu with the person's name and email, then "Theme" with three choices, Light, Dark and System, with a tick by the current one (M1), then "Export all data" (E2), then "Sign out" (U4). Picking a theme applies it at once and closes the menu. Arrow keys move through the menu, Enter or Space picks, and Escape closes it and returns focus to the button.

## 3.3 API

| ID | Method and path | Purpose |
|---|---|---|
| A11 | `GET /me` | The signed-in person: id, name, email and initials, with the team's time zone (C23), or none when `TZ` isn't set and the browser is on the same computer as the API |
| A13 | `POST /_stand-in/sign-in` | Signs in as the stand-in user and returns a session. It exists only when the API runs with stand-in sign-in on (C18), needs no sign-in (U1), and returns 404 otherwise, with any method, in the built app too |

## 3.6 Sign-in

The browser signs in with Supabase Auth, by email and password, through Supabase's JavaScript client, holding only the publishable key. It sends the access token as `Authorization: Bearer <token>` on every API call.

The API checks each token itself, against the project's public signing keys, which Supabase publishes at `SUPABASE_URL/auth/v1/.well-known/jwks.json`, so a request costs no call to Supabase. A token passes only if all of these hold:

- it's signed by one of those keys with an asymmetric algorithm (RS256, ES256 or EdDSA), never HS256 or none;
- it hasn't expired;
- it comes from `SUPABASE_URL/auth/v1` (`iss`);
- it's for `authenticated` (`aud` and `role`);
- it names a user (`sub`);
- it isn't an anonymous sign-in (`is_anonymous`).

The API keeps the keys, and fetches them again when a token names a key it doesn't have, so a key rotated in Supabase works without a restart, though at most once every 30 seconds, so naming keys that don't exist can't make the API ask Supabase on every request. It takes the person's id, email and name from the token, and keeps their `users` row (C17) up to date from them. A token that fails any check gets 401. The unit tests check all this with signing keys they make themselves, so they never touch Supabase.

The check belongs to the `/api` router itself, so a route added later needs a sign-in without asking for one. The open routes in U1 are named one by one, and a test lists every route the API has and checks that each answers 401 without a sign-in, apart from those.

Supabase projects made since October 2025 sign with these keys by default. One that still signs with a shared secret publishes no keys, so when the built app starts and Supabase gives it none, it stops and says to turn on JWT signing keys in the project's settings. If Supabase can't be reached at that moment, it starts anyway and fetches the keys when the first token arrives.

Stand-in sign-in is on when the API runs with `ACCOUNTABLE_STAND_IN=1`, which `npm run dev` and the tests set. The API refuses to start with it on unless its database is a SQLite file and it isn't serving the built frontend. A13 then returns a session for the stand-in user, whose token the API accepts only while stand-in sign-in is on. The frontend's stand-in sign-in is in the development server's code only, and left out of the build, so the built app always signs in with Supabase.

## 4.6 Screens

**Sign-in:**

```
┌──────────────────────────────────────────────────────┐
│                                                      │
│        ┌──────────────────────────────────┐          │
│        │ ▣ Accountable                    │          │
│        │                                  │          │
│        │ Sign in                          │          │
│        │ Email                            │          │
│        │ [                              ] │          │
│        │ Password                         │          │
│        │ [                              ] │          │
│        │ [            Sign in           ] │          │
│        │                                  │          │
│        │ Need an account? Ask whoever     │          │
│        │ looks after Accountable for ...  │          │
│        └──────────────────────────────────┘          │
│                                                      │
└──────────────────────────────────────────────────────┘
```

One panel, 400px wide, centred on the page background, with no sidebar and no top bar: the Accountable logo and wordmark, the page title "Sign in", the Email and Password fields, the "Sign in" button the full width of the panel, and the line about getting an account in `--ink-muted`. A wrong email or password, or Supabase out of reach, shows in the form's error box (`--raspberry-tint`, with `--raspberry-text`) above the fields. The line about a session that ended isn't an error, so it shows above the fields in `--ink-muted`. Focus starts in the Email field. With stand-in sign-in on, the panel holds the logo, the title, the line about this copy and the button.

**User menu:** see 4.5 in `design.md`.
