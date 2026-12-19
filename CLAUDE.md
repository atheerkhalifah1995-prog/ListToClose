# CLAUDE.md

Instructions for Claude Code working in this repository (ShahiTop: listing presentations, contract
deadlines and marketing for US real estate agents).

This repository is public, and its hosting publishes every file in it to the website address. Never
write notes, plans, review findings, customer details, sample contracts, keys or passwords here. The
owner's private working notes and review files live in a separate private folder. If this session can
see that folder too, read its product pack first and keep every note there, never here.

## How to work

- The owner writes in Arabic. Reply in the language the request is written in; keep code, commands and
  file names in English. Outcome first, and explain terms in a few words.
- Show behaviour for every change: input, expected output, actual output, pass or fail. Do not ask the
  owner to read a diff.
- Change the smallest part that does the job. Do not regenerate whole files or refactor unless asked.
- Pushing to the main branch publishes the site. Work on a branch, and nothing reaches main until its
  checks have run and the owner has said yes.
- Commit after each checked step. The message says what changed and which checks ran.
- Any step that must be done by hand in a dashboard is added to `SETUP.md` as a reusable step, with no
  account identifiers, values or keys.
- Say "done" only after checking that the thing happened.

## Product rules

1. A value that is missing, unreadable or not recognised stays empty and is shown as missing. Never
   substitute a default, today's date or a typical number.
2. Never show, export or share a date that neither the contract nor a named person supplied. A missing
   term blocks the timeline, the calendar file and the client page until the agent confirms the terms.
3. Every date shows where it came from: the form rule, and whether it was read, typed or confirmed.
4. A contract or date rule is never written from memory. It names the form, the edition and the
   paragraph it comes from, and applies only to that form and that kind of deadline.
5. A form that is not supported gets the answer "not supported", not a generic schedule.
6. Impossible or out-of-range values are refused at entry with a clear message, with the same limits in
   the app (`TERM_LIMITS` in `app/js/domain.js`) and the database (`supabase/migrations`).
7. Holidays are worked out by rule (`federalHolidays` in `app/js/domain.js`), never from a typed list.
   A date moves past a weekend or holiday only where the state profile's `roll` rule says so for that
   deadline. The closing date never moves.
8. A public sentence (site, FAQ, `llms.txt`, `llms-full.txt`) may claim only what a named function does
   today. Otherwise it says "planned" or is left out. A claim repeated in several files is changed in
   all of them.
9. Identity, plan, limits and prices are decided on the server from server-held data. Nothing sent by
   the browser is trusted for them. Payments are matched by Stripe customer id or user id, never email.
10. A failed save, send, delete, export or payment update shows a failure. It never reports success.
11. Before a feature is called finished, write what happens at zero, twice, too many, out of order and
    on a second device.

## Where things are

| Path | What it does |
|---|---|
| `app/js/domain.js` | Deadline timeline (`items`), holidays, term limits, review gate (`missingTerms`, `isConfirmed`) |
| `app/js/states.js` | State form profiles (`STATES`), built-in readers per state |
| `app/js/reader.js` | PDF text, checkboxes, OCR, Texas TREC reader, call to the AI reader |
| `app/js/core.js` | Dates (`parse` round-trip check), Supabase sync, loading |
| `app/js/views.js` | Screens and events |
| `supabase/functions/read-contract` | AI reader on the server, schema check of its answer, daily limit |
| `tests/deadlines.test.mjs` | Behaviour checks for reading and deadline logic |

## Before changing contract reading or date logic

Run `node tests/deadlines.test.mjs` before and after, and show the expected-versus-actual table. Every
new bug becomes a new row. Never change an expected value to make a row pass; an expected value changes
only when a named person (for example a licensed broker) supplies it. The skill `date-check` has the
steps.

## Before changing any public text

List each claim in the text, name the function that does it, and confirm it works today. Mark planned
things as planned. A statement about the company, the law or hosting needs the owner's confirmation.
The skill `claims-check` has the steps.
