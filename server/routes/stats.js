// Owner: Member 2 — dashboard numbers
const express = require('express');
const { dashboard } = require('../analytics');

const router = express.Router();

// GET /api/stats?department=Sales&month=2026-10   (both optional)
router.get('/stats', (req, res) => {
  const filters = {};
  if (req.query.department) filters.department = String(req.query.department);
  if (req.query.month) {
    if (!/^\d{4}-\d{2}$/.test(req.query.month)) return res.status(400).json({ error: 'Month must look like 2026-10.' });
    filters.month = String(req.query.month);
  }
  res.json(dashboard(filters));
});

module.exports = router;
