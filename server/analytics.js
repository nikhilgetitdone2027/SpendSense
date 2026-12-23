// Owner: Member 2 — the ONLY place spend numbers are calculated.
// The Dashboard AND Ask SpendSense both call these functions, so their numbers always match.
//
// Team decision: "spend" = every claim EXCEPT those a reviewer has Rejected.
// (Duplicates still count until a reviewer rejects them.)
const { getAllClaims } = require('./db');

const UNCATEGORISED = 'Uncategorised';
const monthOf = (date) => date.slice(0, 7); // "2026-10-14" -> "2026-10"

/** Claims that count towards spend, narrowed by optional filters. */
function filterClaims(claims, filters = {}) {
  return claims.filter((c) =>
    c.status !== 'Rejected' &&
    (!filters.department || c.department === filters.department) &&
    (!filters.month || monthOf(c.claim_date) === filters.month) &&
    (!filters.category || (c.category || UNCATEGORISED) === filters.category) &&
    (!filters.employee || c.employee_name === filters.employee),
  );
}

const keyFns = {
  category: (c) => c.category || UNCATEGORISED,
  department: (c) => c.department,
  month: (c) => monthOf(c.claim_date),
  employee: (c) => c.employee_name,
  payment_mode: (c) => c.payment_mode,
};

/** Total amount and count. */
function totals(filters = {}, claims = getAllClaims()) {
  const rows = filterClaims(claims, filters);
  const amount = rows.reduce((s, c) => s + c.amount_inr, 0);
  return { count: rows.length, amount, average: rows.length ? Math.round(amount / rows.length) : 0 };
}

/** Spend grouped by category | department | month | employee | payment_mode. */
function spendBy(groupBy, filters = {}, claims = getAllClaims()) {
  const keyFn = keyFns[groupBy];
  if (!keyFn) throw new Error(`Unknown groupBy "${groupBy}"`);
  const map = new Map();
  for (const c of filterClaims(claims, filters)) {
    const k = keyFn(c);
    const cur = map.get(k) || { key: k, amount: 0, count: 0 };
    cur.amount += c.amount_inr;
    cur.count += 1;
    map.set(k, cur);
  }
  const out = [...map.values()];
  return groupBy === 'month' ? out.sort((a, b) => a.key.localeCompare(b.key)) : out.sort((a, b) => b.amount - a.amount);
}

/** Top N employees by spend. */
function topEmployees(n = 5, filters = {}, claims = getAllClaims()) {
  const deptOf = new Map(claims.map((c) => [c.employee_name, c.department]));
  return spendBy('employee', filters, claims)
    .slice(0, n)
    .map((e) => ({ ...e, department: deptOf.get(e.key) }));
}

/** Distinct values for filters and for validating AI plans. */
function options(claims = getAllClaims()) {
  const uniq = (fn) => [...new Set(claims.map(fn))].sort();
  return {
    departments: uniq((c) => c.department),
    months: uniq((c) => monthOf(c.claim_date)),
    categories: uniq((c) => c.category || UNCATEGORISED),
    employees: uniq((c) => c.employee_name),
  };
}

/** Everything the dashboard needs, for one set of filters. */
function dashboard(filters = {}) {
  const claims = getAllClaims();
  return {
    filters,
    totals: totals(filters, claims),
    byCategory: spendBy('category', filters, claims),
    byDepartment: spendBy('department', filters, claims),
    byMonth: spendBy('month', filters, claims),
    topEmployees: topEmployees(5, filters, claims),
    options: options(claims),
  };
}

module.exports = { filterClaims, totals, spendBy, topEmployees, options, dashboard, monthOf, UNCATEGORISED };
