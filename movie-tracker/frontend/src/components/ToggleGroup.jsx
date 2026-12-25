// A row of buttons where exactly one is active. options: [[value, label], ...]
export default function ToggleGroup({ options, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} style={{ display: 'flex', gap: 4 }}>
      {options.map(([val, text]) => (
        <button key={val} type="button" onClick={() => onChange(val)} aria-pressed={value === val}
          className={`btn btn-ghost btn-sm ${value === val ? 'is-active' : ''}`}>
          {text}
        </button>
      ))}
    </div>
  );
}

export const MEDIA_TYPES = [['all', 'All'], ['movie', 'Films'], ['tv', 'TV']];
