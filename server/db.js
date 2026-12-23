// Owner: Member 1 — data loading & persistence
// SQLite (built into Node 22) so data survives page refresh and server restart.
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

// Tests set SPENDSENSE_DB=:memory: so they never touch the real database file.
const db = new DatabaseSync(process.env.SPENDSENSE_DB || path.join(__dirname, 'spendsense.db'));
db.exec('PRAGMA busy_timeout = 5000');

db.exec(`
  CREATE TABLE IF NOT EXISTS claims (
    claim_id              TEXT PRIMARY KEY,
    employee_id           TEXT NOT NULL,
    employee_name         TEXT NOT NULL,
    department            TEXT NOT NULL,
    claim_date            TEXT NOT NULL,
    category              TEXT NOT NULL DEFAULT '',
    merchant              TEXT NOT NULL,
    description           TEXT NOT NULL DEFAULT '',
    amount_inr            INTEGER NOT NULL,
    payment_mode          TEXT NOT NULL DEFAULT '',
    category_source       TEXT NOT NULL DEFAULT 'csv',   -- csv | ai | reviewer
    ai_suggested_category TEXT
  );
  CREATE TABLE IF NOT EXISTS reviews (
    claim_id   TEXT PRIMARY KEY,
    status     TEXT NOT NULL DEFAULT 'Pending',          -- Pending | Approved | Rejected
    comment    TEXT NOT NULL DEFAULT '',
    updated_at TEXT
  );
`);

const REQUIRED_COLUMNS = [
  'claim_id', 'employee_id', 'employee_name', 'department', 'claim_date',
  'category', 'merchant', 'description', 'amount_inr', 'payment_mode',
];

/** Minimal CSV parser that also handles quoted fields with commas. */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, ''); // strip BOM
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((v) => v.trim() !== '')) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((v) => v.trim() !== '')) rows.push(row);
  if (rows.length === 0) return [];
  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? '').trim()])));
}

/** Validates parsed rows; throws an Error with a user-friendly message. */
function validateRows(rows) {
  if (rows.length === 0) throw new Error('The file has no claim rows.');
  const missing = REQUIRED_COLUMNS.filter((c) => !(c in rows[0]));
  if (missing.length) throw new Error(`The CSV is missing required columns: ${missing.join(', ')}`);
  rows.forEach((r, i) => {
    if (!r.claim_id) throw new Error(`Row ${i + 2}: claim_id is empty.`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.claim_date)) throw new Error(`Row ${i + 2} (${r.claim_id}): claim_date must be YYYY-MM-DD.`);
    if (!/^\d+$/.test(r.amount_inr)) throw new Error(`Row ${i + 2} (${r.claim_id}): amount_inr must be a whole number.`);
  });
}

/**
 * Replaces the claims table with the uploaded rows.
 * Reviewer decisions and AI/reviewer categories for the same claim_id are kept,
 * so re-uploading the same file never wipes work already done.
 */
function loadClaims(rows) {
  validateRows(rows);
  const existing = new Map(db.prepare('SELECT * FROM claims').all().map((c) => [c.claim_id, c]));
  const insert = db.prepare(`
    INSERT INTO claims (claim_id, employee_id, employee_name, department, claim_date, category,
      merchant, description, amount_inr, payment_mode, category_source, ai_suggested_category)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const addReview = db.prepare(`INSERT OR IGNORE INTO reviews (claim_id, status, comment) VALUES (?, 'Pending', '')`);

  db.exec('BEGIN');
  try {
    db.exec('DELETE FROM claims');
    const seen = new Set();
    for (const r of rows) {
      if (seen.has(r.claim_id)) throw new Error(`claim_id ${r.claim_id} appears twice in the file.`);
      seen.add(r.claim_id);
      const prev = existing.get(r.claim_id);
      let category = r.category;
      let source = 'csv';
      let suggestion = null;
      if (!category && prev) {
        // keep a category the AI or reviewer already filled in
        if (prev.category_source !== 'csv') { category = prev.category; source = prev.category_source; }
        suggestion = prev.ai_suggested_category;
      }
      insert.run(r.claim_id, r.employee_id, r.employee_name, r.department, r.claim_date, category,
        r.merchant, r.description, Number(r.amount_inr), r.payment_mode, source, suggestion);
      addReview.run(r.claim_id);
    }
    db.exec('DELETE FROM reviews WHERE claim_id NOT IN (SELECT claim_id FROM claims)');
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return rows.length;
}

/** All claims joined with their review status, oldest first. */
function getAllClaims() {
  return db.prepare(`
    SELECT c.*, COALESCE(r.status, 'Pending') AS status, COALESCE(r.comment, '') AS comment, r.updated_at
    FROM claims c LEFT JOIN reviews r ON r.claim_id = c.claim_id
    ORDER BY c.claim_date, c.claim_id`).all().map((row) => ({ ...row }));
}

function getClaim(id) {
  const row = db.prepare(`
    SELECT c.*, COALESCE(r.status, 'Pending') AS status, COALESCE(r.comment, '') AS comment, r.updated_at
    FROM claims c LEFT JOIN reviews r ON r.claim_id = c.claim_id WHERE c.claim_id = ?`).get(id);
  return row ? { ...row } : null;
}

module.exports = { db, parseCsv, loadClaims, getAllClaims, getClaim };
