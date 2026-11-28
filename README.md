# ListToClose

From the first pitch to the closing table: a workspace for US real-estate agents.

## What's here

`index.html` is a self-contained interactive prototype with three screens:

- **Pipeline**: every home from pitching to closed, with this week's deadlines.
- **Win the listing**: type the home and comps; a branded five-slide seller presentation builds itself, with a comp-based list price and seller reading activity.
- **Deal deadlines**: upload the executed contract; deadlines are calculated using Texas TREC 1-4 Family conventions (weekend and federal-holiday roll-forward), with a client status preview.

Open `index.html` in any browser to try it.

## Notes

- Contract reading uses Claude and works when the page is opened inside Claude. Opened elsewhere, dates are entered by hand.
- Sample agent, homes and clients are fictional.
- Data is not saved between visits yet.
- ListToClose is a workflow and reminder tool, not legal advice. Agents confirm all dates with their broker.

## Roadmap

1. Waitlist on the marketing site
2. Accounts and saved deals (Supabase)
3. Contract reading through the Claude API
4. SMS and email reminders (Twilio, Resend)
5. Subscriptions (Stripe)
