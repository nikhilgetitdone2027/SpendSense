// Owner: Member 2 — tests for the spend calculations
process.env.SPENDSENSE_DB = ':memory:';
const test = require('node:test');
const assert = require('node:assert');
const { totals, spendBy, topEmployees } = require('../analytics');

const claims = [
  { claim_id: 'A', employee_name: 'Asha', department: 'Sales', claim_date: '2026-09-02', category: 'Meals', amount_inr: 1000, payment_mode: 'UPI', status: 'Pending' },
  { claim_id: 'B', employee_name: 'Asha', department: 'Sales', claim_date: '2026-10-05', category: 'Hotel', amount_inr: 5000, payment_mode: 'UPI', status: 'Approved' },
  { claim_id: 'C', employee_name: 'Ravi', department: 'HR', claim_date: '2026-10-07', category: '', amount_inr: 700, payment_mode: 'UPI', status: 'Pending' },
  { claim_id: 'D', employee_name: 'Ravi', department: 'HR', claim_date: '2026-10-09', category: 'Meals', amount_inr: 9999, payment_mode: 'UPI', status: 'Rejected' },
];

test('totals exclude rejected claims', () => {
  assert.deepStrictEqual(totals({}, claims), { count: 3, amount: 6700, average: 2233 });
});

test('filters by department and month', () => {
  assert.strictEqual(totals({ department: 'Sales', month: '2026-10' }, claims).amount, 5000);
});

test('empty category is grouped as Uncategorised', () => {
  const rows = spendBy('category', {}, claims);
  assert.ok(rows.some((r) => r.key === 'Uncategorised' && r.amount === 700));
});

test('months are sorted by date, other groups by amount', () => {
  assert.deepStrictEqual(spendBy('month', {}, claims).map((r) => r.key), ['2026-09', '2026-10']);
  assert.strictEqual(spendBy('department', {}, claims)[0].key, 'Sales');
});

test('top employees', () => {
  const top = topEmployees(1, {}, claims);
  assert.strictEqual(top[0].key, 'Asha');
  assert.strictEqual(top[0].department, 'Sales');
});
