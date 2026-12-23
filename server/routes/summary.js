// Owner: Member 2 — stretch: AI-written one-paragraph monthly summary for the CFO
// Code calculates every number; the LLM only writes the paragraph.
const express = require('express');
const { totals, spendBy, topEmployees, options } = require('../analytics');
const { getAllClaims } = require('../db');
const { withFlags } = require('../rules');
const { callLLM } = require('../llm');

const router = express.Router();

router.post('/summary', async (req, res) => {
  const month = req.body && req.body.month;
  const claims = getAllClaims();
  if (!options(claims).months.includes(month)) return res.status(400).json({ error: 'Pick a month that exists in the data.' });

  const f = { month };
  const flagged = withFlags(claims).filter((c) => c.claim_date.startsWith(month) && c.flags.length);
  const facts = {
    month,
    totals: totals(f, claims),
    byCategory: spendBy('category', f, claims),
    byDepartment: spendBy('department', f, claims),
    topEmployees: topEmployees(3, f, claims),
    flaggedClaims: flagged.length,
    flaggedPending: flagged.filter((c) => c.status === 'Pending').length,
  };

  const result = await callLLM({
    system: 'You write concise finance summaries for a CFO. Use only the numbers given. Amounts are Indian Rupees (₹).',
    prompt: `Write ONE paragraph (4-6 sentences) summarising expense claims for ${month}. Mention total spend, the biggest category and department, notable employees, and policy flags still pending review. Use only these facts:\n${JSON.stringify(facts)}`,
    maxTokens: 2000,
  });
  if (!result.ok) return res.status(502).json({ error: result.userMessage, facts });
  res.json({ summary: result.text, facts });
});

module.exports = router;
