// Owner: Member 1 — CSV upload + overview numbers
const fs = require('fs');
const path = require('path');
const express = require('express');
const { parseCsv, loadClaims, getAllClaims } = require('../db');
const { findDuplicates } = require('../rules');

const router = express.Router();

function load(csvText, res) {
  try {
    const count = loadClaims(parseCsv(csvText));
    res.json({ ok: true, loaded: count });
  } catch (err) {
    res.status(400).json({ error: `Upload failed: ${err.message}` });
  }
}

// Body: { csv: "<file text>" }
router.post('/upload', (req, res) => {
  const csv = req.body && req.body.csv;
  if (typeof csv !== 'string' || !csv.trim()) return res.status(400).json({ error: 'Please choose a non-empty CSV file.' });
  load(csv, res);
});

// Loads the bundled data pack (handy for the demo)
router.post('/upload/sample', (req, res) => {
  load(fs.readFileSync(path.join(__dirname, '..', 'data', 'expense_claims.csv'), 'utf8'), res);
});

router.get('/overview', (req, res) => {
  const claims = getAllClaims();
  if (claims.length === 0) return res.json({ loaded: false });
  const dates = claims.map((c) => c.claim_date).sort();
  res.json({
    loaded: true,
    totalClaims: claims.length,
    totalAmount: claims.reduce((s, c) => s + c.amount_inr, 0),
    dateFrom: dates[0],
    dateTo: dates[dates.length - 1],
    employees: new Set(claims.map((c) => c.employee_id)).size,
    departments: new Set(claims.map((c) => c.department)).size,
    // empty in the CSV = still empty, or filled by AI/reviewer since upload
    emptyCategoryInCsv: claims.filter((c) => !c.category || c.category_source !== 'csv').length,
    stillUncategorised: claims.filter((c) => !c.category).length,
    duplicates: findDuplicates(claims).size,
    preview: claims.slice(0, 20),
  });
});

module.exports = router;
