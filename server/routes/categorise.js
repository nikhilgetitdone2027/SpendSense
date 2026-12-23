// Owner: Member 1 — AI auto-categorise (LLM feature #1)
// The LLM only SUGGESTS a category; the reviewer accepts it or picks another.
const express = require('express');
const { db, getAllClaims, getClaim } = require('../db');
const { callLLM, parseJson } = require('../llm');

const router = express.Router();

// The categories that exist in the data pack. The LLM must answer with one of these.
const ALLOWED_CATEGORIES = [
  'Meals',
  'Travel - Local',
  'Travel - Air',
  'Hotel',
  'Internet & Phone',
  'Office Supplies',
  'Software & Subscriptions',
  'Client Entertainment',
];

router.get('/categories', (req, res) => res.json(ALLOWED_CATEGORIES));

// Claims that still need a category (plus any AI suggestion already made)
router.get('/categorise/pending', (req, res) => {
  res.json(getAllClaims().filter((c) => !c.category));
});

// Ask the LLM to suggest categories for every uncategorised claim (one call for all)
router.post('/categorise', async (req, res) => {
  const pending = getAllClaims().filter((c) => !c.category);
  if (pending.length === 0) return res.json({ suggestions: [], message: 'No claims need a category.' });

  const lines = pending.map((c) => `${c.claim_id} | merchant: ${c.merchant} | description: ${c.description} | amount: ₹${c.amount_inr}`);
  const result = await callLLM({
    system: 'You categorise company expense claims. Reply with JSON only, no prose.',
    prompt:
      `Allowed categories (use the exact spelling):\n${ALLOWED_CATEGORIES.map((c) => `- ${c}`).join('\n')}\n\n` +
      `For each claim below, choose the single best category from the allowed list, based on the merchant and description.\n` +
      `Reply with a JSON object like {"suggestions": [{"claim_id": "CLM0000", "category": "Meals", "reason": "short reason"}]}.\n\n` +
      `Claims:\n${lines.join('\n')}`,
    maxTokens: 2000,
    json: true,
  });
  if (!result.ok) return res.status(502).json({ error: result.userMessage });

  const data = parseJson(result.text);
  const parsed = Array.isArray(data) ? data : data && data.suggestions;
  if (!Array.isArray(parsed)) {
    return res.status(502).json({ error: 'The AI returned an answer in an unexpected format. Please try again or pick categories manually.' });
  }

  // Validate every suggestion: known claim + category from the allowed list. Anything else is ignored.
  const pendingIds = new Set(pending.map((c) => c.claim_id));
  const save = db.prepare('UPDATE claims SET ai_suggested_category = ? WHERE claim_id = ?');
  const suggestions = [];
  const rejected = [];
  for (const s of parsed) {
    if (!s || !pendingIds.has(s.claim_id)) continue;
    if (ALLOWED_CATEGORIES.includes(s.category)) {
      save.run(s.category, s.claim_id);
      suggestions.push({ claim_id: s.claim_id, category: s.category, reason: String(s.reason || '') });
    } else {
      rejected.push(s.claim_id);
    }
  }
  const missing = pending.filter((c) => !suggestions.some((s) => s.claim_id === c.claim_id)).map((c) => c.claim_id);
  res.json({
    suggestions,
    message: missing.length
      ? `The AI could not give a valid category for ${missing.join(', ')}. Please pick those manually.`
      : `AI suggested categories for ${suggestions.length} claim(s). Review and accept or change each one.`,
  });
});

// Reviewer accepts the AI suggestion (source = "ai") or chooses another one (source = "reviewer")
router.post('/claims/:id/category', (req, res) => {
  const claim = getClaim(req.params.id);
  if (!claim) return res.status(404).json({ error: `Claim ${req.params.id} not found.` });
  const { category } = req.body || {};
  if (!ALLOWED_CATEGORIES.includes(category)) {
    return res.status(400).json({ error: `"${category}" is not a valid category. Choose one from the list.` });
  }
  const source = category === claim.ai_suggested_category ? 'ai' : 'reviewer';
  db.prepare('UPDATE claims SET category = ?, category_source = ? WHERE claim_id = ?').run(category, source, claim.claim_id);
  res.json(getClaim(claim.claim_id));
});

module.exports = router;
module.exports.ALLOWED_CATEGORIES = ALLOWED_CATEGORIES;
