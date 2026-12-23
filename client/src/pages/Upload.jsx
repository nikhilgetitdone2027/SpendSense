// Owner: Member 1 — Screen 1: Upload & Overview + AI auto-categorise
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import ErrorBanner from '../components/ErrorBanner.jsx';
import {
  uploadCsv, loadSample, getOverview, getCategories, getUncategorised, runAutoCategorise, setCategory,
} from '../api/uploadApi.js';
import { inr } from '../api/http.js';
import './Upload.css';

// "2026-09-01" -> "1 Sep 2026"
const shortDate = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function Upload() {
  const [overview, setOverview] = useState(null);
  const [pending, setPending] = useState([]);
  const [categories, setCategories] = useState([]);
  const [choice, setChoice] = useState({}); // claim_id -> category chosen in the dropdown
  const [reasons, setReasons] = useState({}); // claim_id -> AI reason
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const fileRef = useRef(null);

  async function refresh() {
    try {
      const [ov, pend, cats] = await Promise.all([getOverview(), getUncategorised(), getCategories()]);
      setOverview(ov);
      setPending(pend);
      setCategories(cats);
      setChoice((prev) => {
        const next = { ...prev };
        pend.forEach((c) => { if (!next[c.claim_id]) next[c.claim_id] = c.ai_suggested_category || ''; });
        return next;
      });
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => { refresh(); }, []);

  async function run(label, fn) {
    setBusy(label);
    setError('');
    setInfo('');
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  }

  const onFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('Please choose a .csv file.');
      return;
    }
    run('upload', async () => {
      const r = await uploadCsv(await file.text());
      setInfo(`Loaded ${r.loaded} claims from ${file.name}.`);
      await refresh();
    });
    e.target.value = '';
  };

  const onSample = () => run('upload', async () => {
    const r = await loadSample();
    setInfo(`Loaded ${r.loaded} claims from the bundled data pack.`);
    await refresh();
  });

  const onSuggest = () => run('ai', async () => {
    const r = await runAutoCategorise();
    const rs = {};
    r.suggestions.forEach((s) => { rs[s.claim_id] = s.reason; });
    setReasons(rs);
    setChoice((prev) => {
      const next = { ...prev };
      r.suggestions.forEach((s) => { next[s.claim_id] = s.category; });
      return next;
    });
    setInfo(r.message);
    await refresh();
  });

  const onSave = (claim) => run(`save-${claim.claim_id}`, async () => {
    const cat = choice[claim.claim_id];
    if (!cat) throw new Error(`Pick a category for ${claim.claim_id} first.`);
    await setCategory(claim.claim_id, cat);
    setInfo(`${claim.claim_id} saved as "${cat}"${cat === claim.ai_suggested_category ? ' (AI suggestion accepted)' : ''}.`);
    await refresh();
  });

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Upload & Overview</h1>
          <p className="muted">Load the expense claims CSV exported from the expense system.</p>
        </div>
        <div className="actions">
          <input ref={fileRef} type="file" accept=".csv" hidden onChange={onFile} />
          <button className="btn btn-primary" disabled={!!busy} onClick={() => fileRef.current.click()}>
            {busy === 'upload' ? 'Loading…' : 'Upload CSV'}
          </button>
          <button className="btn" disabled={!!busy} onClick={onSample}>Load sample data pack</button>
        </div>
      </div>

      <ErrorBanner message={error} onClose={() => setError('')} />
      <ErrorBanner message={info} kind="info" onClose={() => setInfo('')} />

      {overview && !overview.loaded && (
        <div className="empty-state">No claims loaded yet. Upload <code>expense_claims.csv</code> to begin.</div>
      )}

      {overview && overview.loaded && (
        <>
          <div className="kpis">
            <div className="kpi"><div className="kpi-label">Total claims</div><div className="kpi-value">{overview.totalClaims}</div></div>
            <div className="kpi"><div className="kpi-label">Total amount</div><div className="kpi-value">{inr(overview.totalAmount)}</div></div>
            <div className="kpi"><div className="kpi-label">Date range</div><div className="kpi-value small">{shortDate(overview.dateFrom)} – {shortDate(overview.dateTo)}</div></div>
            <div className="kpi kpi-warn">
              <div className="kpi-label">Empty categories</div>
              <div className="kpi-value">{overview.emptyCategoryInCsv}</div>
              <div className="kpi-hint">{overview.stillUncategorised} still to categorise</div>
            </div>
            <div className="kpi kpi-danger">
              <div className="kpi-label">Duplicates</div>
              <div className="kpi-value">{overview.duplicates}</div>
              <div className="kpi-hint"><Link to="/review">Review them →</Link></div>
            </div>
          </div>
          <p className="muted">{overview.employees} employees · {overview.departments} departments</p>

          <div className="card">
            <div className="card-head">
              <h2>AI auto-categorise</h2>
              <button className="btn btn-primary" disabled={!!busy || pending.length === 0} onClick={onSuggest}>
                {busy === 'ai' ? 'Asking the AI…' : 'Suggest categories with AI'}
              </button>
            </div>
            {pending.length === 0 ? (
              <p className="muted">Every claim has a category. ✔</p>
            ) : (
              <table className="table">
                <thead>
                  <tr><th>Claim</th><th>Merchant</th><th>Description</th><th>Amount</th><th>AI suggestion</th><th>Category</th><th /></tr>
                </thead>
                <tbody>
                  {pending.map((c) => (
                    <tr key={c.claim_id}>
                      <td>{c.claim_id}</td>
                      <td>{c.merchant}</td>
                      <td>{c.description}</td>
                      <td>{inr(c.amount_inr)}</td>
                      <td>
                        {c.ai_suggested_category ? (
                          <span className="tag tag-ai" title={reasons[c.claim_id] || ''}>{c.ai_suggested_category}</span>
                        ) : <span className="muted">—</span>}
                      </td>
                      <td>
                        <select value={choice[c.claim_id] || ''} onChange={(e) => setChoice({ ...choice, [c.claim_id]: e.target.value })}>
                          <option value="">Choose…</option>
                          {categories.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                        </select>
                      </td>
                      <td>
                        <button className="btn btn-small" disabled={!!busy} onClick={() => onSave(c)}>
                          {choice[c.claim_id] && choice[c.claim_id] === c.ai_suggested_category ? 'Accept' : 'Save'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="card">
            <h2>Preview (first 20 rows)</h2>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Claim</th><th>Date</th><th>Employee</th><th>Dept</th><th>Category</th><th>Merchant</th><th>Amount</th><th>Payment</th></tr>
                </thead>
                <tbody>
                  {overview.preview.map((c) => (
                    <tr key={c.claim_id}>
                      <td>{c.claim_id}</td>
                      <td>{c.claim_date}</td>
                      <td>{c.employee_name}</td>
                      <td>{c.department}</td>
                      <td>
                        {c.category || <em className="muted">empty</em>}
                        {c.category_source === 'ai' && <span className="tag tag-ai">AI</span>}
                      </td>
                      <td>{c.merchant}</td>
                      <td className="num">{inr(c.amount_inr)}</td>
                      <td>{c.payment_mode}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
