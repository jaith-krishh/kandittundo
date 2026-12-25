import { GENRES } from '../lib/constants';

// Any number of genres. value: array of names
export default function GenrePicker({ value, onChange }) {
  const toggle = (g) => onChange(value.includes(g) ? value.filter(x => x !== g) : [...value, g]);
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
      {GENRES.map(g => (
        <button key={g} type="button" onClick={() => toggle(g)} aria-pressed={value.includes(g)}
          className={`btn btn-ghost btn-sm ${value.includes(g) ? 'is-picked' : ''}`}>{g}</button>
      ))}
    </div>
  );
}
