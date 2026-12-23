// Owner: Member 4 — Policy Review API (flagged claims, approve / reject)
const express = require('express');
const { db, getAllClaims } = require('../db');
const { withFlags, checkReviewAction } = require('../rules');

const router = express.Router();

// GET /api/review?status=Pending  → flagged claims + status counts
router.get('/review', (req, res) => {
  const flagged = withFlags(getAllClaims()).filter((c) => c.flags.length > 0);
  const counts = { Pending: 0, Approved: 0, Rejected: 0 };
  flagged.forEach((c) => { counts[c.status] += 1; });
  const status = req.query.status;
  res.json({
    counts,
    totalFlagged: flagged.length,
    claims: status ? flagged.filter((c) => c.status === status) : flagged,
  });
});

// POST /api/review/:id  { status: "Approved" | "Rejected" | "Pending", comment }
router.post('/review/:id', (req, res) => {
  const all = withFlags(getAllClaims());
  const claim = all.find((c) => c.claim_id === req.params.id);
  if (!claim) return res.status(404).json({ error: `Claim ${req.params.id} not found.` });

  const { status, comment = '' } = req.body || {};
  const blocked = checkReviewAction(claim, claim.flags, status, comment);
  if (blocked) return res.status(400).json({ error: blocked });

  db.prepare(`
    INSERT INTO reviews (claim_id, status, comment, updated_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(claim_id) DO UPDATE SET status = excluded.status, comment = excluded.comment, updated_at = excluded.updated_at`)
    .run(claim.claim_id, status, String(comment).trim(), new Date().toISOString());

  const updated = withFlags(getAllClaims()).find((c) => c.claim_id === claim.claim_id);
  res.json(updated);
});

module.exports = router;
