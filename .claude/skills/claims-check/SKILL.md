---
name: claims-check
description: Check that every public sentence about the product matches what the code does today. Use before changing the website, FAQ, pricing page, llms.txt, llms-full.txt, legal pages or any marketing text, and whenever the owner asks "is the site accurate".
---

# Claims check

A public sentence may claim only what a named function does today.

## Steps

1. List every claim in the text being changed: each thing the product is said to do,
   each number, each "any", "every", "all" and "automatically", each statement about the
   company, and each comparison with other products.
2. Find every other file that repeats the same claim (home page, FAQ, `llms.txt`,
   `llms-full.txt`, page metadata, legal pages). A claim is fixed in all of them or in
   none.
3. For each claim, fill one row:

   | Claim (quoted) | Files it appears in | The function or page that does it | Shown working? (how) | Verdict |
   |---|---|---|---|---|

   Verdict is one of: `true today` · `partly: say exactly what it does` · `planned` ·
   `cannot be confirmed by me`.
4. For `partly` and `planned`, write the replacement wording that is true today.
5. For statements about the company, the law, licensing, hosting or email rules: do not
   judge them. List them for the owner as "needs confirmation by a named source or a
   professional".
6. Show the owner the table. Change text only after he approves the wording.

## Rules

- "Shown working" means you ran it or loaded it in this session. Reading the code that
  should do it is recorded as "read, not run".
- Do not remove a true claim to be safe; do not keep an untrue one because it sells.
- Never invent a customer count, a testimonial, a founding date or a partner.
