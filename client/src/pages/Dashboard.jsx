// Owner: Member 2 — Screen 2: Spend Dashboard
// One filter state drives EVERY chart and number (all come from one /api/stats call).
import { useEffect, useState } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line,
} from 'recharts';
import KpiCard from '../components/KpiCard.jsx';
import FilterBar from '../components/FilterBar.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import { getStats, getCfoSummary } from '../api/statsApi.js';
import { inr, monthLabel } from '../api/http.js';
import './Dashboard.css';

const SERIES = '#257de0'; // single series per chart → one hue, no legend
const compact = (n) => (n >= 100000 ? `₹${(n / 100000).toFixed(1)}L` : n >= 1000 ? `₹${Math.round(n / 1000)}k` : `₹${n}`);

function ChartTooltip({ active, payload, label, labelFn }) {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0].payload;
  return (
    <div className="chart-tip">
      <strong>{labelFn ? labelFn(label) : label}</strong>
      <div>{inr(row.amount)}</div>
      <div className="muted">{row.count} claim{row.count === 1 ? '' : 's'}</div>
    </div>
  );
}

function SpendBars({ data, horizontal }) {
  if (!data.length) return <p className="muted">No spend for these filters.</p>;
  return (
    <ResponsiveContainer width="100%" height={horizontal ? Math.max(220, data.length * 34) : 260}>
      {horizontal ? (
        <BarChart data={data} layout="vertical" margin={{ left: 20, right: 20 }}>
          <CartesianGrid horizontal={false} stroke="#eee" />
          <XAxis type="number" tickFormatter={compact} tick={{ fill: '#666', fontSize: 12 }} />
          <YAxis type="category" dataKey="key" width={150} tick={{ fill: '#191919', fontSize: 12 }} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(37,125,224,0.08)' }} />
          <Bar isAnimationActive={false} dataKey="amount" fill={SERIES} radius={[0, 4, 4, 0]} barSize={18} />
        </BarChart>
      ) : (
        <BarChart data={data} margin={{ right: 10 }}>
          <CartesianGrid vertical={false} stroke="#eee" />
          <XAxis dataKey="key" tick={{ fill: '#191919', fontSize: 12 }} />
          <YAxis tickFormatter={compact} tick={{ fill: '#666', fontSize: 12 }} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(37,125,224,0.08)' }} />
          <Bar isAnimationActive={false} dataKey="amount" fill={SERIES} radius={[4, 4, 0, 0]} barSize={36} />
        </BarChart>
      )}
    </ResponsiveContainer>
  );
}

export default function Dashboard() {
  const [filters, setFilters] = useState({ department: '', month: '' });
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState({ loading: false, text: '', error: '' });

  useEffect(() => {
    let cancelled = false;
    getStats(filters)
      .then((d) => { if (!cancelled) { setData(d); setError(''); } })
      .catch((e) => !cancelled && setError(e.message));
    return () => { cancelled = true; };
  }, [filters]);

  async function onSummary() {
    setSummary({ loading: true, text: '', error: '' });
    try {
      const r = await getCfoSummary(filters.month);
      setSummary({ loading: false, text: r.summary, error: '' });
    } catch (e) {
      setSummary({ loading: false, text: '', error: e.message });
    }
  }

  if (error) return <ErrorBanner message={error} />;
  if (!data) return <p className="muted">Loading…</p>;
  if (data.options.departments.length === 0) {
    return <div className="empty-state">No claims loaded yet. Go to <a href="/upload">Upload</a> first.</div>;
  }

  const t = data.totals;
  const scope = [filters.department || 'All departments', filters.month ? monthLabel(filters.month) : 'Sep–Nov 2026'].join(' · ');

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Spend Dashboard</h1>
          <p className="muted">{scope} · Rejected claims are excluded from spend.</p>
        </div>
      </div>

      <FilterBar options={data.options} value={filters} onChange={setFilters} />

      <div className="kpis">
        <KpiCard label="Total spend" value={inr(t.amount)} />
        <KpiCard label="Claims" value={t.count} />
        <KpiCard label="Average claim" value={inr(t.average)} />
        <KpiCard label="Departments in view" value={data.byDepartment.length} hint={`${data.topEmployees.length} top spenders shown`} />
        <KpiCard label="Top category" value={data.byCategory[0] ? data.byCategory[0].key : '—'} hint={data.byCategory[0] && inr(data.byCategory[0].amount)} />
      </div>

      <div className="grid-2">
        <div className="card">
          <h2>Spend by category</h2>
          <SpendBars data={data.byCategory} horizontal />
        </div>
        <div className="card">
          <h2>Spend by department</h2>
          <SpendBars data={data.byDepartment} />
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2>Spend by month</h2>
          {data.byMonth.length < 2 ? (
            <SpendBars data={data.byMonth.map((m) => ({ ...m, key: monthLabel(m.key) }))} />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={data.byMonth} margin={{ right: 20, top: 10 }}>
                <CartesianGrid vertical={false} stroke="#eee" />
                <XAxis dataKey="key" tickFormatter={monthLabel} tick={{ fill: '#191919', fontSize: 12 }} />
                <YAxis tickFormatter={compact} tick={{ fill: '#666', fontSize: 12 }} />
                <Tooltip content={<ChartTooltip labelFn={monthLabel} />} />
                <Line isAnimationActive={false} type="linear" dataKey="amount" stroke={SERIES} strokeWidth={2} dot={{ r: 4, fill: SERIES }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
        <div className="card">
          <h2>Top 5 employees by spend</h2>
          <table className="table">
            <thead><tr><th>#</th><th>Employee</th><th>Department</th><th>Claims</th><th className="num">Spend</th></tr></thead>
            <tbody>
              {data.topEmployees.map((e, i) => (
                <tr key={e.key}>
                  <td>{i + 1}</td><td>{e.key}</td><td>{e.department}</td><td>{e.count}</td><td className="num">{inr(e.amount)}</td>
                </tr>
              ))}
              {data.topEmployees.length === 0 && <tr><td colSpan={5} className="muted">No spend for these filters.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h2>CFO monthly summary (AI)</h2>
          <button className="btn btn-primary" disabled={!filters.month || summary.loading} onClick={onSummary}>
            {summary.loading ? 'Writing…' : 'Generate summary'}
          </button>
        </div>
        {!filters.month && <p className="muted">Pick a month in the filter above to generate a summary.</p>}
        <ErrorBanner message={summary.error} />
        {summary.text && <p className="summary">{summary.text}</p>}
      </div>
    </section>
  );
}
