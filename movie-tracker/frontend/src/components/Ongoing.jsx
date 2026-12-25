// Shows being watched: they are on the watchlist and in Watched until they are finished
export function OngoingToggle({ count, on, onChange }) {
  if (!count && !on) return null;
  return (
    <button onClick={() => onChange(!on)} aria-pressed={on} className={`btn btn-ghost btn-sm btn-ongoing ${on ? 'is-on' : ''}`}>
      <span className="ongoing-dot" />
      Ongoing ({count})
    </button>
  );
}

export function OngoingActions({ onContinue }) {
  return (
    <>
      <span className="tag-ongoing">Ongoing</span>
      <button onClick={onContinue} className="btn btn-primary btn-sm">Continue</button>
    </>
  );
}
