// Owner: Member 5 — Ask SpendSense (LLM feature #2)
// Flow: question → LLM picks a calculation (JSON plan) → code VALIDATES the plan →
//       code runs analytics.js (same functions as the Dashboard) → LLM explains the real numbers.
// The LLM never calculates numbers itself.
const express = require('express');
const { getAllClaims } = require('../db');
const { totals, spendBy, topEmployees, options } = require('../analytics');
const { withFlags } = require('../rules');
const { callLLM, parseJson } = require('../llm');

const router = express.Router();

const FUNCTIONS = ['totals', 'spendBy', 'topEmployees', 'flagSummary'];
const GROUP_BY = ['category', 'department', 'month', 'employee', 'payment_mode'];
const FILTER_KEYS = { department: 'departments', month: 'months', category: 'categories', employee: 'employees' };

function planPrompt(question, opts) {
  return `You translate a finance reviewer's question into ONE calculation for our expense-claims app.
Available functions:
- "totals": total spend, number of claims and average claim amount.
- "spendBy": spend grouped by one of ${JSON.stringify(GROUP_BY)} (sorted highest first; month is sorted by date).
- "topEmployees": the top N employees by spend (n between 1 and 20).
- "flagSummary": how many claims break policy, grouped by flag type and review status (Pending/Approved/Rejected).
Optional filters (use EXACT values from these lists, omit a filter if not mentioned):
- department: ${JSON.stringify(opts.departments)}
- month (YYYY-MM): ${JSON.stringify(opts.months)}
- category: ${JSON.stringify(opts.categories)}
- employee: ${JSON.stringify(opts.employees)}
If the question cannot be answered with these functions, use "function": "none" and give a short "reason".

Reply with JSON only, e.g.
{"function": "spendBy", "groupBy": "department", "n": null, "filters": {"category": "Meals", "month": "2026-10"}}

Question: ${question}`;
}

/** Returns { plan } if the LLM's plan is safe to run, or { error } explaining what was wrong. */
function validatePlan(raw, opts) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { error: 'not a JSON object' };
  if (raw.function === 'none') return { none: String(raw.reason || 'That question is outside what SpendSense can calculate.') };
  if (!FUNCTIONS.includes(raw.function)) return { error: `unknown function "${raw.function}"` };
  const plan = { function: raw.function, filters: {} };
  if (plan.function === 'spendBy') {
    if (!GROUP_BY.includes(raw.groupBy)) return { error: `invalid groupBy "${raw.groupBy}"` };
    plan.groupBy = raw.groupBy;
  }
  if (plan.function === 'topEmployees') {
    const n = Number(raw.n ?? 5);
    plan.n = Number.isInteger(n) && n >= 1 && n <= 20 ? n : 5;
  }
  const filters = raw.filters && typeof raw.filters === 'object' ? raw.filters : {};
  for (const [key, value] of Object.entries(filters)) {
    if (value === null || value === '' || value === undefined) continue;
    if (!FILTER_KEYS[key]) return { error: `unknown filter "${key}"` };
    if (!opts[FILTER_KEYS[key]].includes(value)) return { error: `"${value}" is not a valid ${key}` };
    plan.filters[key] = value;
  }
  return { plan };
}

function runPlan(plan) {
  const claims = getAllClaims();
  switch (plan.function) {
    case 'totals': return totals(plan.filters, claims);
    case 'spendBy': return spendBy(plan.groupBy, plan.filters, claims);
    case 'topEmployees': return topEmployees(plan.n, plan.filters, claims);
    case 'flagSummary': {
      // flags are checked on all claims (duplicates need the full list), then narrowed by the filters.
      // Unlike spend, rejected claims ARE included here, so the status counts match the Policy Review page.
      const f = plan.filters;
      const scoped = withFlags(claims).filter((c) =>
        c.flags.length > 0 &&
        (!f.department || c.department === f.department) &&
        (!f.month || c.claim_date.startsWith(f.month)) &&
        (!f.category || (c.category || 'Uncategorised') === f.category) &&
        (!f.employee || c.employee_name === f.employee));
      const byFlag = {};
      const byStatus = { Pending: 0, Approved: 0, Rejected: 0 };
      scoped.forEach((c) => {
        byStatus[c.status] += 1;
        c.flags.forEach((f) => { byFlag[f.code] = (byFlag[f.code] || 0) + 1; });
      });
      return { flaggedClaims: scoped.length, byFlag, byStatus };
    }
    default: throw new Error('unreachable');
  }
}

router.post('/ask', async (req, res) => {
  const question = String((req.body && req.body.question) || '').trim();
  if (!question) return res.status(400).json({ error: 'Please type a question.' });
  if (question.length > 500) return res.status(400).json({ error: 'Please keep questions under 500 characters.' });

  const claims = getAllClaims();
  if (claims.length === 0) return res.status(400).json({ error: 'No data loaded yet. Upload the claims CSV first.' });
  const opts = options(claims);

  // Step 1: LLM chooses the calculation
  const planned = await callLLM({
    system: 'You convert questions into calculation plans. Reply with JSON only.',
    prompt: planPrompt(question, opts),
    maxTokens: 500,
    json: true,
  });
  if (!planned.ok) return res.status(502).json({ error: planned.userMessage });

  const parsed = parseJson(planned.text);
  const checked = validatePlan(parsed, opts);
  if (checked.none) return res.json({ answer: `I can't answer that from the claims data: ${checked.none}`, plan: null, result: null });
  if (checked.error) {
    console.warn('[ask] invalid plan:', checked.error, planned.text);
    return res.status(502).json({ error: 'The AI picked a calculation SpendSense could not run. Try rephrasing, e.g. "Which department spent the most on Meals in 2026-10?"' });
  }

  // Step 2: OUR code calculates the numbers
  const result = runPlan(checked.plan);

  // Step 3: LLM explains the real numbers
  const explained = await callLLM({
    system: 'You are SpendSense, a finance assistant. Answer in 1-3 short sentences using ONLY the numbers in the result. Amounts are Indian Rupees; format like ₹12,345. Never invent numbers. Rejected claims are excluded from spend.',
    prompt: `Question: ${question}\nCalculation: ${JSON.stringify(checked.plan)}\nResult: ${JSON.stringify(result)}`,
    maxTokens: 500,
  });
  if (!explained.ok) {
    // numbers are still correct — show them even if the explanation failed
    return res.json({ answer: null, plan: checked.plan, result, warning: `Numbers calculated, but the AI explanation failed: ${explained.userMessage}` });
  }
  res.json({ answer: explained.text, plan: checked.plan, result });
});

module.exports = router;
module.exports.validatePlan = validatePlan;
