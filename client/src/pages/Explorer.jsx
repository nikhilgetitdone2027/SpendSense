// Owner: Member 3 — Screen 3: Claims Explorer (search, sort, filter, click for details)
import { useEffect, useState } from 'react';
import ClaimDrawer from '../components/ClaimDrawer.jsx';
import FlagBadge, { StatusPill } from '../components/FlagBadge.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import { getClaims, getClaim } from '../api/claimsApi.js';
import { getStats } from '../api/statsApi.js';
import { inr } from '../api/http.js';
import './Explorer.css';

const COLUMNS = [
  ['claim_id', 'Claim'],
  ['claim_date', 'Date'],
  ['employee_name', 'Employee'],
  ['department', 'Dept'],
  ['category', 'Category'],
  ['merchant', 'Merchant'],
  ['amount_inr', 'Amount'],
];

export default function Explorer() {
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [filters, setFilters] = useState({ department: '', category: '', status: '', flagged: false });
  const [sort, setSort] = useState({ key: 'claim_date', order: 'asc' });
  const [rows, setRows] = useState([]);
  const [opts, setOpts] = useState({ departments: [], categories: [] });
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');

  // wait 250 ms after typing before searching
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    getStats().then((d) => setOpts(d.options)).catch(() => {});
  }, []);

  useEffect(() => {
    getClaims({ search: debounced, ...filters, sort: sort.key, order: sort.order })
      .then((r) => { setRows(r); setError(''); })
      .catch((e) => setError(e.message));
  }, [debounced, filters, sort]);

  const toggleSort = (key) =>
    setSort((s) => ({ key, order: s.key === key && s.order === 'asc' ? 'desc' : 'asc' }));

  const open = async (id) => {
    try {
      setSelected(await getClaim(id));
    } catch (e) {
      setError(e.message);
    }
  };

  const setF = (k) => (e) => setFilters({ ...filters, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Claims Explorer</h1>
          <p className="muted">Search by employee, merchant or claim ID. Click a claim to see its details and flags.</p>
        </div>
      </div>

      <div className="filterbar">
        <input
          className="search"
          type="search"
          placeholder="Search employee, merchant, claim ID…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          autoFocus
        />
        <select value={filters.department} onChange={setF('department')}>
          <option value="">All departments</option>
          {opts.departments.map((d) => <option key={d}>{d}</option>)}
        </select>
        <select value={filters.category} onChange={setF('category')}>
          <option value="">All categories</option>
          {opts.categories.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select value={filters.status} onChange={setF('status')}>
          <option value="">Any status</option>
          <option>Pending</option>
          <option>Approved</option>
          <option>Rejected</option>
        </select>
        <label className="check">
          <input type="checkbox" checked={filters.flagged} onChange={setF('flagged')} /> Flagged only
        </label>
        {(search || filters.department || filters.category || filters.status || filters.flagged) && (
          <button
            className="btn btn-ghost"
            onClick={() => {
              setSearch('');
              setFilters({ department: '', category: '', status: '', flagged: false });
            }}
          >
            Clear filters
          </button>
        )}
      </div>

      <ErrorBanner message={error} />
      <p className="muted">{rows.length} claim{rows.length === 1 ? '' : 's'}</p>

      <div className="card table-wrap">
        <table className="table table-click">
          <thead>
            <tr>
              {COLUMNS.map(([key, label]) => (
                <th key={key} onClick={() => toggleSort(key)} className={`sortable ${key === 'amount_inr' ? 'num' : ''}`}>
                  {label} {sort.key === key ? (sort.order === 'asc' ? '▲' : '▼') : ''}
                </th>
              ))}
              <th>Flags</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.claim_id} onClick={() => open(c.claim_id)}>
                <td>{c.claim_id}</td>
                <td>{c.claim_date}</td>
                <td>{c.employee_name}</td>
                <td>{c.department}</td>
                <td>
                  {c.category || <em className="muted">Uncategorised</em>}
                  {c.category_source === 'ai' && <span className="tag tag-ai">AI</span>}
                </td>
                <td>{c.merchant}</td>
                <td className="num">{inr(c.amount_inr)}</td>
                <td>
                  <div className="flag-row">
                    {c.flags.map((f, i) => <FlagBadge key={i} flag={f} showReason={false} />)}
                  </div>
                </td>
                <td><StatusPill status={c.status} /></td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={9} className="muted center">No claims match your search and filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <ClaimDrawer claim={selected} onClose={() => setSelected(null)} />
    </section>
  );
}