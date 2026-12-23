// Owner: Member 5 — one chat bubble; AI answers also show the calculation and real numbers used
import { inr, monthLabel } from '../api/http.js';

function ResultTable({ plan, result }) {
  if (!result) return null;
  if (Array.isArray(result)) {
    const isMonth = plan.groupBy === 'month';
    return (
      <table className="mini-table">
        <thead>
          <tr><th>{plan.groupBy || 'employee'}</th><th>Claims</th><th>Amount</th></tr>
        </thead>
        <tbody>
          {result.map((r) => (
            <tr key={r.key}>
              <td>{isMonth ? monthLabel(r.key) : r.key}</td>
              <td>{r.count}</td>
              <td>{inr(r.amount)}</td>
            </tr>
          ))}
          {result.length === 0 && <tr><td colSpan={3}>No matching claims</td></tr>}
        </tbody>
      </table>
    );
  }
  if ('amount' in result) {
    return <p className="mini">Claims: {result.count} · Total: {inr(result.amount)} · Average: {inr(result.average)}</p>;
  }
  return <pre className="mini">{JSON.stringify(result, null, 2)}</pre>;
}

export default function ChatMessage({ msg }) {
  if (msg.role === 'user') return <div className="bubble bubble-user">{msg.text}</div>;
  return (
    <div className={`bubble bubble-ai ${msg.error ? 'bubble-error' : ''}`}>
      {msg.text && <p>{msg.text}</p>}
      {msg.warning && <p className="warn">{msg.warning}</p>}
      {msg.plan && (
        <details open={!msg.text}>
          <summary>Numbers used (calculated by SpendSense, not by the AI)</summary>
          <p className="mini">
            Calculation: <code>{msg.plan.function}{msg.plan.groupBy ? ` by ${msg.plan.groupBy}` : ''}</code>
            {Object.keys(msg.plan.filters).length > 0 && (
              <> · Filters: {Object.entries(msg.plan.filters).map(([k, v]) => `${k} = ${v}`).join(', ')}</>
            )}
          </p>
          <ResultTable plan={msg.plan} result={msg.result} />
        </details>
      )}
    </div>
  );
}
