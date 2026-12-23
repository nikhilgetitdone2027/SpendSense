// Owner: Member 4 — reads the policy limits from data/expense_policy.csv
// Limits are NOT hard-coded: change the CSV and the rules change.
const fs = require('fs');
const path = require('path');
const { parseCsv } = require('./db');

const POLICY_FILE = path.join(__dirname, 'data', 'expense_policy.csv');

/**
 * Returns:
 * {
 *   categoryLimits: [{ category, limit, perNight }],
 *   reviewThreshold: 25000 | null,
 *   duplicateCheck: true | false
 * }
 */
function loadPolicy() {
  const rows = parseCsv(fs.readFileSync(POLICY_FILE, 'utf8'));
  const policy = { categoryLimits: [], reviewThreshold: null, duplicateCheck: false };
  for (const r of rows) {
    const rule = (r.rule || '').toLowerCase();
    const limit = r.limit_inr ? Number(r.limit_inr) : null;
    if (r.category === 'Any') {
      if (rule.includes('duplicate')) policy.duplicateCheck = true;
      else if (limit) policy.reviewThreshold = limit;
    } else if (limit) {
      policy.categoryLimits.push({ category: r.category, limit, perNight: rule.includes('night') });
    }
  }
  return policy;
}

module.exports = { loadPolicy };
