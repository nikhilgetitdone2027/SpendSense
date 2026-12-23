// Owner: Member 3 — Claims Explorer API (search, sort, filter, detail)
const express = require('express');
const { getAllClaims } = require('../db');
const { withFlags } = require('../rules');

const router = express.Router();

const SORTABLE = ['claim_date', 'amount_inr', 'employee_name', 'merchant', 'department', 'category', 'claim_id'];

// GET /api/claims?search=uber&department=Sales&category=Meals&status=Pending&flagged=true&sort=amount_inr&order=desc
router.get('/claims', (req, res) => {
  const { search = '', department, category, status, flagged, sort = 'claim_date', order = 'asc' } = req.query;
  if (!SORTABLE.includes(sort)) return res.status(400).json({ error: `Cannot sort by "${sort}".` });

  const q = String(search).trim().toLowerCase();
  let rows = withFlags(getAllClaims()).filter((c) =>
    (!q || [c.employee_name, c.merchant, c.claim_id, c.employee_id, c.description].some((v) => v.toLowerCase().includes(q))) &&
    (!department || c.department === department) &&
    (!category || (category === 'Uncategorised' ? !c.category : c.category === category)) &&
    (!status || c.status === status) &&
    (flagged !== 'true' || c.flags.length > 0),
  );

  const dir = order === 'desc' ? -1 : 1;
  rows = rows.sort((a, b) => {
    const x = a[sort];
    const y = b[sort];
    const cmp = typeof x === 'number' ? x - y : String(x).localeCompare(String(y));
    return cmp * dir || a.claim_id.localeCompare(b.claim_id);
  });
  res.json(rows);
});

router.get('/claims/:id', (req, res) => {
  const claim = withFlags(getAllClaims()).find((c) => c.claim_id === req.params.id);
  if (!claim) return res.status(404).json({ error: `Claim ${req.params.id} not found.` });
  res.json(claim);
});

module.exports = router;
