// Owner: Member 4 — tests for the business rules, using the real data pack
process.env.SPENDSENSE_DB = ':memory:';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { parseCsv } = require('../db');
const { nightsFrom, findDuplicates, withFlags, checkReviewAction } = require('../rules');

const claims = parseCsv(fs.readFileSync(path.join(__dirname, '..', 'data', 'expense_claims.csv'), 'utf8'))
  .map((c) => ({ ...c, amount_inr: Number(c.amount_inr), status: 'Pending', comment: '' }));
const byId = (id) => withFlags(claims).find((c) => c.claim_id === id);

test('data pack has 156 claims and 8 empty categories', () => {
  assert.strictEqual(claims.length, 156);
  assert.strictEqual(claims.filter((c) => !c.category).length, 8);
});

test('finds exactly 4 duplicates, pointing at the lowest claim_id', () => {
  const dups = findDuplicates(claims);
  assert.strictEqual(dups.size, 4);
  assert.strictEqual(dups.get('CLM1153'), 'CLM1144');
});

test('reads nights from the description', () => {
  assert.strictEqual(nightsFrom('Hotel stay Delhi - 1 night'), 1);
  assert.strictEqual(nightsFrom('Hotel stay Pune - 3 nights'), 3);
  assert.strictEqual(nightsFrom('Hotel stay'), 1);
});

test('meals over ₹1,500 are flagged with a reason', () => {
  const f = byId('CLM1134').flags; // Swiggy ₹1,810
  assert.ok(f.some((x) => x.code === 'OVER_LIMIT' && x.reason.includes('1,500')));
});

test('two claims above ₹25,000 need Finance review', () => {
  const review = withFlags(claims).filter((c) => c.flags.some((f) => f.code === 'FINANCE_REVIEW'));
  assert.deepStrictEqual(review.map((c) => c.claim_id).sort(), ['CLM1151', 'CLM1152']);
});

test('a claim can carry more than one flag', () => {
  // a copy of an over-limit meal is BOTH over the limit AND a duplicate
  const original = claims.find((c) => c.claim_id === 'CLM1134'); // Swiggy ₹1,810
  const copy = { ...original, claim_id: 'CLM9999' };
  const flags = withFlags([...claims, copy]).find((c) => c.claim_id === 'CLM9999').flags;
  assert.deepStrictEqual(flags.map((f) => f.code).sort(), ['DUPLICATE', 'OVER_LIMIT']);
  assert.ok(flags.every((f) => f.reason.length > 0));
});

test('review rules block bad actions with a clear message', () => {
  const dup = byId('CLM1153');
  assert.match(checkReviewAction(dup, dup.flags, 'Approved', 'ok fine'), /duplicate/i);
  assert.match(checkReviewAction(dup, dup.flags, 'Rejected', ''), /comment/i);
  assert.strictEqual(checkReviewAction(dup, dup.flags, 'Rejected', 'Duplicate of CLM1144'), null);
  const decided = { ...dup, status: 'Rejected' };
  assert.match(checkReviewAction(decided, dup.flags, 'Approved', 'changed my mind'), /already Rejected/);
  const empty = byId('CLM1032');
  assert.match(checkReviewAction(empty, empty.flags, 'Approved', ''), /no category/i);
});
