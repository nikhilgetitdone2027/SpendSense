// Owner: Member 2 — department + month filters
import { monthLabel } from '../api/http.js';

export default function FilterBar({ options, value, onChange }) {
  const set = (key) => (e) => onChange({ ...value, [key]: e.target.value });
  return (
    <div className="filterbar">
      <label>
        Department
        <select value={value.department} onChange={set('department')}>
          <option value="">All departments</option>
          {options.departments.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
      </label>
      <label>
        Month
        <select value={value.month} onChange={set('month')}>
          <option value="">All months</option>
          {options.months.map((m) => (
            <option key={m} value={m}>{monthLabel(m)}</option>
          ))}
        </select>
      </label>
      {(value.department || value.month) && (
        <button className="btn btn-ghost" onClick={() => onChange({ department: '', month: '' })}>
          Clear filters
        </button>
      )}
    </div>
  );
}
