// Owner: Member 3 — side panel with every detail and flag of one claim
import FlagBadge, { StatusPill } from './FlagBadge.jsx';
import { inr } from '../api/http.js';

const FIELDS = [
  ['Claim ID', 'claim_id'],
  ['Employee', (c) => `${c.employee_name} (${c.employee_id})`],
  ['Department', 'department'],
  ['Date', 'claim_date'],
  ['Merchant', 'merchant'],
  ['Description', 'description'],
  ['Amount', (c) => inr(c.amount_inr)],
  ['Payment mode', 'payment_mode'],
];

export default function ClaimDrawer({ claim, onClose }) {
  if (!claim) return null;
  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <h2>{claim.claim_id}</h2>
          <button className="btn btn-ghost" onClick={onClose}>Close</button>
        </div>

        <dl className="details">
          {FIELDS.map(([label, f]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{typeof f === 'function' ? f(claim) : claim[f]}</dd>
            </div>
          ))}
          <div>
            <dt>Category</dt>
            <dd>
              {claim.category || <em>Uncategorised</em>}{' '}
              {claim.category_source === 'ai' && <span className="tag tag-ai">AI-categorised</span>}
              {claim.category_source === 'reviewer' && <span className="tag">Set by reviewer</span>}
            </dd>
          </div>
          <div>
            <dt>Review status</dt>
            <dd><StatusPill status={claim.status} /></dd>
          </div>
          {claim.comment && (
            <div>
              <dt>Reviewer comment</dt>
              <dd>{claim.comment}</dd>
            </div>
          )}
        </dl>

        <h3>Policy flags ({claim.flags.length})</h3>
        {claim.flags.length === 0 ? (
          <p className="muted">No policy issues — this claim is within policy.</p>
        ) : (
          claim.flags.map((f, i) => <FlagBadge key={i} flag={f} />)
        )}
      </aside>
    </div>
  );
}
