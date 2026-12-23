// Owner: Member 5 — one consistent way to show errors (server, rule blocks, LLM failures)
export default function ErrorBanner({ message, kind = 'error', onClose }) {
  if (!message) return null;
  return (
    <div className={`banner banner-${kind}`} role="alert">
      <span>{message}</span>
      {onClose && (
        <button className="banner-close" onClick={onClose} aria-label="Dismiss">
          ×
        </button>
      )}
    </div>
  );
}
