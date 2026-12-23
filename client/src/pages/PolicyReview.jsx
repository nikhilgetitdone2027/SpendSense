// Owner: Member 4 — Screen 4: Policy Review (flagged claims, approve / reject with comment)
import { useEffect, useState } from 'react';
import FlagBadge, { StatusPill } from '../components/FlagBadge.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import { getReview, decide } from '../api/reviewApi.js';
import { inr } from '../api/http.js';
import './PolicyReview.css';

const TABS = ['Pending', 'Approved', 'Rejected', ''];

function ReviewCard({ claim, onDone }) {
  const [comment, setComment] = useState(claim.comment || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function act(status) {
    setBusy(true);
    setError('');
    try {
      await decide(claim.claim_id, status, comment);
      onDone(`${claim.claim_id} ${status === 'Pending' ? 're-opened' : status.toLowerCase()}.`);
    } catch (e) {
      setError(e.message); // business-rule message from the server, e.g. "A rejection needs a comment"
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="review-card">
      <div className="review-top">
        <div>
          <strong>{claim.claim_id}</strong> · {claim.employee_name} ({claim.department}) · {claim.claim_date}
          <div className="muted">
            {claim.category || 'Uncategorised'} · {claim.merchant} · {claim.description}
          </div>
        </div>
        <div className="review-amount">
          {inr(claim.amount_inr)}
          <StatusPill status={claim.status} />
        </div>
      </div>

      {claim.flags.map((f, i) => <FlagBadge key={i} flag={f} />)}

      {claim.status === 'Pending' ? (
        <>
          <textarea
            placeholder="Comment (required to reject, and to approve an exception)"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={2}
          />
          <div className="review-actions">
            <button className="btn btn-approve" disabled={busy} onClick={() => act('Approved')}>Approve</button>
            <button className="btn btn-reject" disabled={busy} onClick={() => act('Rejected')}>Reject</button>
          </div>
        </>
      ) : (
        <div className="review-decided">
          <span>Comment: {claim.comment || <em className="muted">none</em>}</span>
          <button className="btn btn-ghost btn-small" disabled={busy} onClick={() => act('Pending')}>Re-open</button>
        </div>
      )}
      <ErrorBanner message={error} onClose={() => setError('')} />
    </div>
  );
}

export default function PolicyReview() {
  const [tab, setTab] = useState('Pending');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const load = () => getReview(tab).then(setData).catch((e) => setError(e.message));
  useEffect(() => { load(); }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  const onDone = (msg) => { setInfo(msg); load(); };

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Policy Review</h1>
          <p className="muted">Claims that break a rule. Decisions are saved on the server and survive a refresh.</p>
        </div>
      </div>

      <ErrorBanner message={error} />
      <ErrorBanner message={info} kind="info" onClose={() => setInfo('')} />

      {data && (
        <>
          <div className="kpis">
            <div className="kpi"><div className="kpi-label">Flagged claims</div><div className="kpi-value">{data.totalFlagged}</div></div>
            <div className="kpi kpi-warn"><div className="kpi-label">Pending</div><div className="kpi-value">{data.counts.Pending}</div></div>
            <div className="kpi kpi-good"><div className="kpi-label">Approved</div><div className="kpi-value">{data.counts.Approved}</div></div>
            <div className="kpi kpi-danger"><div className="kpi-label">Rejected</div><div className="kpi-value">{data.counts.Rejected}</div></div>
          </div>

          <div className="tabs">
            {TABS.map((t) => (
              <button key={t || 'all'} className={tab === t ? 'tab active' : 'tab'} onClick={() => setTab(t)}>
                {t || 'All'} {t ? `(${data.counts[t]})` : `(${data.totalFlagged})`}
              </button>
            ))}
          </div>

          {data.claims.length === 0 && <p className="muted">Nothing here.</p>}
          {data.claims.map((c) => (
            <ReviewCard key={`${c.claim_id}-${c.status}`} claim={c} onDone={onDone} />
          ))}
        </>
      )}
    </section>
  );
}
