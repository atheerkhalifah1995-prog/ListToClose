// Behaviour checks for contract reading and deadline logic.
// Run: node tests/deadlines.test.mjs   (no install needed; Node 18 or later)
// Loads the app's own script files, exactly as the browser does, with "today" fixed so results never drift.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TODAY = [2026, 11, 19]; // 19 Dec 2026, the date every check runs as

function load() {
  const RealDate = Date;
  class FixedDate extends RealDate {
    constructor(...a) { if (a.length === 0) super(...TODAY); else super(...a); }
    static now() { return new RealDate(...TODAY).getTime(); }
  }
  const ctx = { console, Date: FixedDate, window: {}, document: { querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: () => null, setItem() {} }, crypto: globalThis.crypto, Intl, Math, JSON, Set, Map, Promise };
  vm.createContext(ctx);
  for (const f of ['core.js', 'domain.js', 'reader.js', 'states.js'])
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'app/js', f), 'utf8'), ctx, { filename: f });
  return (expr) => vm.runInContext(expr, ctx);
}
const run = load();
const iso = run('iso'), items = run('items'), parse = run('parse'), isDate = run('isDate');
const deal = (f) => run('newDeal')(f);
const at = (D, id) => { const i = items(D).find((x) => x.id === id); return i ? i : null; };
const day = (d) => (d ? iso(d) + ' ' + d.toLocaleDateString('en-US', { weekday: 'short' }) : 'no date');

const rows = [];
function check(n, name, expected, actual) { rows.push({ n, name, expected: String(expected), actual: String(actual), pass: String(expected) === String(actual) }); }

// 1. An option period ending on a Saturday stays on Saturday
{ const D = deal({ state: 'TX', effective_date: '2027-01-08', option_days: 8, closing_date: '2027-02-12' });
  const o = at(D, 'opt'); check(1, 'Texas option period ending Sat 16 Jan 2027 is not moved', '2027-01-16 Sat · moved false', day(o.d) + ' · moved ' + o.moved); }

// 2. The one kind of date that may move does move, with both dates kept
{ const D = deal({ state: 'TX', effective_date: '2027-01-06', option_days: 5, closing_date: '2027-02-12' });
  const e = at(D, 'em'); check(2, 'Texas earnest money due Sat 9 Jan 2027: contract date and adjusted date', 'contract 2027-01-09 Sat · due 2027-01-11 Mon', 'contract ' + day(e.contract) + ' · due ' + day(e.d)); }

// 2b. North Carolina never moves a date
{ const D = deal({ state: 'NC', effective_date: '2027-01-06', option_days: 10, closing_date: '2027-02-12' });
  const e = at(D, 'em'); check('2b', 'North Carolina earnest money due Mon 11 Jan 2027 (5 days) is not moved', '2027-01-11 Mon · moved false', day(e.d) + ' · moved ' + e.moved);
  const o = at(D, 'opt'); check('2c', 'North Carolina due diligence ending Sat 16 Jan 2027 is not moved', '2027-01-16 Sat', day(o.d)); }

// 3. The closing date is never moved; the walkthrough is counted from it
{ const D = deal({ state: 'TX', effective_date: '2026-11-20', option_days: 7, closing_date: '2026-12-19' });
  check(3, 'Closing Sat 19 Dec 2026 stays on Saturday', '2026-12-19 Sat', day(at(D, 'cls').d));
  check('3b', 'Walkthrough is the day before the contract closing date', '2026-12-18 Fri', day(at(D, 'walk').d));
  const L = items(D).filter((i) => i.d); check('3c', 'Client page finds closing by its id, not by position', '2026-12-19', iso(run('byId')(L, 'cls').d)); }

// 4. A partial read makes no schedule
{ const { t } = run('termsFromRead')({ price: 450000, notes: [] });
  const D = deal(Object.assign({ state: 'TX' }, t));
  const miss = run('missingTerms')(D).map((m) => m.k).join(',');
  check(4, 'A read with only the price: 3 terms missing, nothing confirmed', 'effective_date,closing_date,option_days · confirmed false', miss + ' · confirmed ' + run('isConfirmed')(D));
  check('4b', 'No date is invented for the missing terms', 'null null null', [D.effective_date, D.closing_date, D.option_days].map(String).join(' '));
  check('4c', 'Rows that depend on a missing term have no date', '0', items(D).filter((i) => i.d).length); }

// 4d. A new deal from an accepted offer gets no invented effective date
{ const D = deal({ state: 'TX', option_days: 7, closing_date: '2027-02-12' });
  check('4d', 'New deal: effective date and financing days start empty', 'null|null', String(D.effective_date) + '|' + String(D.financing_days)); }

// 5. The real Texas form wording is read; a blank stays unknown
{ const fill = 'Buyer\'s agreement to pay Seller $200 (Option Fee) within 3 days after the Effective Date, Seller grants Buyer the unrestricted right to terminate this contract by giving notice of termination to Seller within 8 days after the Effective Date of this contract (Option Period).';
  const blank = fill.replace('within 8 days', 'within days');
  const tx = run('trecExtract');
  check(5, 'Option period with "8" filled in (forms 20-18 / 20-19 wording)', '8', tx(fill).optionDays);
  check('5b', 'Option period left blank stays unknown, never 7', 'null', String(tx(blank).optionDays));
  const loc = run('localExtract')('TEXAS REAL ESTATE COMMISSION ONE TO FOUR FAMILY RESIDENTIAL CONTRACT ' + blank);
  check('5c', 'Full built-in reader on the blank form: option days not filled', 'undefined', String(loc.optionDays)); }

// 6. Impossible dates are refused
check(6, '31 Feb 2027 is refused, not turned into 3 March', 'null false', String(parse('2027-02-31')) + ' ' + isDate('2027-02-31'));
check('6b', 'A real date passes', 'true', isDate('2028-02-29'));
check('6c', 'Typed impossible date gets a message', 'That is not a real date.', run('checkTerm')({}, 'closing_date', '2027-02-31'));
check('6d', 'Contract date with no year is left empty', 'null', String(run('mkDate')('March', '5', undefined)));

// 7. Holidays work beyond a typed list (federal rule set; which list the form means is not yet confirmed)
{ const H = run('isHoliday');
  check(7, 'Fri 31 Dec 2027, Mon 9 Oct 2028, Fri 10 Nov 2028, Wed 4 Jul 2029, Thu 22 Nov 2035 are holidays',
    'true true true true true', ['2027-12-31', '2028-10-09', '2028-11-10', '2029-07-04', '2035-11-22'].map((s) => H(parse(s))).join(' '));
  check('7b', 'Ordinary weekdays are not holidays', 'false false', ['2027-01-11', '2028-07-05'].map((s) => H(parse(s))).join(' ')); }

// 8. Event-triggered Texas title deadlines show a trigger, not a date
{ const D = deal({ state: 'TX', effective_date: '2027-01-08', option_days: 8, closing_date: '2027-02-12' });
  const tc = at(D, 'tc'); check(8, 'No "received" date: title commitment has no date and says what starts it', 'no date · Starts when the title company receives the contract', day(tc.d) + ' · ' + tc.need.split('.')[0]);
  D.parties = { title_received: '2027-01-11', commitment_received: '2027-01-29', objection_days: '5' };
  check('8b', 'With the dates typed in: commitment 20 days after receipt, objections 5 days after the buyer gets it', '2027-01-31 · 2027-02-03', iso(at(D, 'tc').d) + ' · ' + iso(at(D, 'obj').d)); }

// 10. Out-of-range values fail cleanly
check(10, 'A 75-day option period is refused with a message', 'Enter a number from 0 to 60.', run('checkTerm')({}, 'option_days', 75));
check('10b', 'A closing date before the effective date is refused', 'The closing date cannot be before the effective date.', run('checkTerm')({ effective_date: '2027-02-01' }, 'closing_date', '2027-01-15'));

// Comps pasted from an MLS export
{ const r = run('parseComps')('"12 Oak St, Austin",2300,"$655,000",14\n9 Elm Rd\t1,850\t$498,500\t9\nAddress,Sq ft,Price,Days');
  check('M1', 'Quoted price, thousands separators and tabs are read whole', '2300/655000 · 1850/498500 · rows 2', r.map((x) => x.sqft + '/' + x.sold_price).join(' · ') + ' · rows ' + r.length); }

// Print the table
const w = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s.padEnd(n));
console.log('Checks run as of ' + iso(new Date(...TODAY)) + '\n');
console.log(w('#', 5) + w('Check', 70) + w('Expected', 44) + w('Actual', 44) + 'Result');
for (const r of rows) console.log(w(String(r.n), 5) + w(r.name, 70) + w(r.expected, 44) + w(r.actual, 44) + (r.pass ? 'pass' : 'FAIL'));
const failed = rows.filter((r) => !r.pass).length;
console.log('\n' + (rows.length - failed) + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
