---
name: date-check
description: Run the behaviour checks for contract reading and deadline logic, before and after a change. Use before touching app/js/domain.js, app/js/reader.js or app/js/states.js, after any such change, and whenever the owner asks "is the date logic right" or "run the checks".
---

# Date check

Correctness is shown to the owner as a table of inputs, expected outputs and actual outputs, not as code.

## Two ways to run it

- **Check only.** When the owner asks whether the logic is right: run the checks, report the table and,
  for any failing row, what a fix would change. Change no file.
- **Around a change.** When a change to reading or date logic was asked for and agreed: all steps below.

## Steps

1. Run `node tests/deadlines.test.mjs` BEFORE the change. Record the result. Fix nothing yet.
2. Make the change, as small as the row needs.
3. Run the checks AFTER the change: every row, not only the one being fixed.
4. Show the owner one table: row, input, expected, actual before, actual after, pass or fail. Lead with
   any row that passed before and fails now.
5. If a new bug was found, add it to `tests/deadlines.test.mjs` as a new row with its input and expected
   value, and say who supplied the expected value.
6. If the owner keeps a private check table outside this repository and this session can see it, run
   its rows too and add a line to its run log. Never copy that table into this repository.

## Rules

- Never change an expected value to make a row pass. It changes only when a named person supplies a new
  one, with the date.
- A row that cannot be run is reported as "not run" with the reason, never as a pass.
- Expected values that no licensed person has confirmed mean "matches the reading of the form", not
  "correct". Say so.
- The checks fix "today" at a set date. Say which date was used.
