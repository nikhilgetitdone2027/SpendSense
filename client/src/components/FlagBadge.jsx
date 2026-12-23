// Owner: Member 4 — shows one policy flag with its reason
const LABELS = {
  OVER_LIMIT: 'Over limit',
  FINANCE_REVIEW: 'Finance review',
  DUPLICATE: 'Duplicate',
  NO_CATEGORY: 'No category',
};

export default function FlagBadge({ flag, showReason = true }) {
  return (
    <div className={`flag flag-${flag.code.toLowerCase()}`}>
      <span className="flag-label">{LABELS[flag.code] || flag.code}</span>
      {showReason && <span className="flag-reason">{flag.reason}</span>}
    </div>
  );
}

export function StatusPill({ status }) {
  return <span className={`pill pill-${status.toLowerCase()}`}>{status}</span>;
}
