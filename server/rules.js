// Owner: Member 4 — business rules (policy limits, Finance review, duplicates)
// A claim can have MORE THAN ONE flag; every flag carries its own reason.
const { loadPolicy } = require('./policy');

const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

/** Number of nights from a description like "Hotel stay Mumbai - 2 nights". Defaults to 1. */
function nightsFrom(description) {
  const m = /(\d+)\s*nights?/i.exec(description || '');
  const n = m ? Number(m[1]) : 1;
  return n > 0 ? n : 1;
}

const dupKey = (c) => `${c.employee_id}|${c.claim_date}|${c.merchant}|${c.amount_inr}`;

/**
 * Duplicate = same employee_id + claim_date + merchant + amount_inr.
 * The lowest claim_id in a group is treated as the original; the rest are duplicates of it.
 * Returns Map<duplicateClaimId, originalClaimId>.
 */
function findDuplicates(claims) {
  const groups = new Map();
  for (const c of claims) {
    const k = dupKey(c);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(c.claim_id);
  }
  const dups = new Map();
  for (const ids of groups.values()) {
    if (ids.length < 2) continue;
    const [original, ...copies] = [...ids].sort();
    copies.forEach((id) => dups.set(id, original));
  }
  return dups;
}

/** Flags for one claim, given the duplicate map and policy. */
function flagsFor(claim, duplicates, policy) {
  const flags = [];
  for (const rule of policy.categoryLimits) {
    if (claim.category !== rule.category) continue;
    if (rule.perNight) {
      const nights = nightsFrom(claim.description);
      const perNight = Math.round(claim.amount_inr / nights);
      if (perNight > rule.limit) {
        flags.push({
          code: 'OVER_LIMIT',
          reason: `${rule.category}: ${inr(perNight)} per night (${nights} night${nights > 1 ? 's' : ''}) exceeds the ${inr(rule.limit)} per-night limit`,
        });
      }
    } else if (claim.amount_inr > rule.limit) {
      flags.push({
        code: 'OVER_LIMIT',
        reason: `${rule.category}: ${inr(claim.amount_inr)} exceeds the ${inr(rule.limit)} per-claim limit`,
      });
    }
  }
  if (policy.reviewThreshold && claim.amount_inr > policy.reviewThreshold) {
    flags.push({
      code: 'FINANCE_REVIEW',
      reason: `${inr(claim.amount_inr)} is above ${inr(policy.reviewThreshold)} and needs Finance review`,
    });
  }
  if (policy.duplicateCheck && duplicates.has(claim.claim_id)) {
    flags.push({
      code: 'DUPLICATE',
      reason: `Duplicate of ${duplicates.get(claim.claim_id)} (same employee, date, merchant and amount)`,
    });
  }
  if (!claim.category) {
    flags.push({ code: 'NO_CATEGORY', reason: 'Category is empty — use AI auto-categorise on the Upload page' });
  }
  return flags;
}

/** Adds a `flags` array to every claim. Policy is re-read each call so CSV edits apply immediately. */
function withFlags(claims) {
  const policy = loadPolicy();
  const duplicates = findDuplicates(claims);
  return claims.map((c) => ({ ...c, flags: flagsFor(c, duplicates, policy) }));
}

/** Flags for a single claim (needs all claims for the duplicate check). */
function getFlags(claim, allClaims) {
  return flagsFor(claim, findDuplicates(allClaims), loadPolicy());
}

/**
 * Business rules for a review action. Returns null if allowed, or a message explaining why it is blocked.
 */
function checkReviewAction(claim, flags, status, comment) {
  const text = (comment || '').trim();
  if (!['Approved', 'Rejected', 'Pending'].includes(status)) return 'Status must be Approved, Rejected or Pending.';
  if (status === 'Pending') return null; // re-open is always allowed
  if (claim.status !== 'Pending') {
    return `This claim is already ${claim.status}. Re-open it first if you need to change the decision.`;
  }
  if (status === 'Rejected' && text.length < 5) return 'A rejection needs a comment (at least 5 characters) explaining why.';
  if (status === 'Approved') {
    if (!claim.category) return 'Cannot approve a claim with no category. Categorise it first on the Upload page.';
    if (flags.some((f) => f.code === 'DUPLICATE')) return 'Cannot approve a duplicate claim. Reject it as a duplicate instead.';
    if (flags.some((f) => f.code === 'FINANCE_REVIEW') && text.length < 5) {
      return 'Claims above the Finance review threshold need an approval comment (at least 5 characters).';
    }
    if (flags.some((f) => f.code === 'OVER_LIMIT') && text.length < 5) {
      return 'Approving a claim that breaks a policy limit needs a comment justifying the exception.';
    }
  }
  return null;
}

module.exports = { nightsFrom, findDuplicates, withFlags, getFlags, checkReviewAction };
