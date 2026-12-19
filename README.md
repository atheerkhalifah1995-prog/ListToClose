# ShahiTop

Listing presentations, contract deadlines and marketing for US real estate agents. Built by ShahiTop, Inc.

- Website: https://atheerkhalifah1995-prog.github.io/ListToClose/
- App: https://atheerkhalifah1995-prog.github.io/ListToClose/app/

## Structure
| Path | What it is |
|---|---|
| `index.html`, `site.css`, `assets/` | Marketing website |
| `privacy/`, `terms/`, `404.html` | Legal and error pages |
| `app/` | The web app (static, talks to Supabase) |
| `app/config.js` | Supabase URL and anon key (public values only) |
| `supabase/migrations/` | Database schema, row-level security, storage buckets |
| `supabase/functions/read-contract` | AI contract reader (Anthropic API, server-side key) |
| `supabase/functions/delete-account` | Deletes a user's files and account |
| `robots.txt`, `sitemap.xml`, `llms.txt`, `llms-full.txt` | Search and AI crawler files |
| `tests/deadlines.test.mjs` | Behaviour checks for contract reading and deadlines (`node tests/deadlines.test.mjs`) |
| `CLAUDE.md`, `.claude/skills/` | Working rules and two skills (`date-check`, `claims-check`) for Claude Code |

Setup steps are in [SETUP.md](SETUP.md).
