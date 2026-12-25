// Single-colour bar charts in plain HTML. data: [{ name, count }]

const countLabel = (n) => `${n} title${n === 1 ? '' : 's'}`;

// Upright bars for things with a natural order (months, years, ratings). label(name) shortens the axis text.
export function ColumnChart({ data, label = (n) => n, fullLabel = label }) {
  const max = Math.max(...data.map(d => d.count), 1);
  // Too many labels would collide, so show every 2nd, 3rd...
  const every = Math.ceil(data.length / 12);
  return (
    <ul className="columns">
      {data.map((d, i) => (
        <li key={d.name} tabIndex={0} aria-label={`${fullLabel(d.name)}: ${countLabel(d.count)}`}>
          <span className="chart-tip" aria-hidden="true">{fullLabel(d.name)}<strong>{countLabel(d.count)}</strong></span>
          <span className="column-track">
            {d.count === max && <span className="column-value">{d.count}</span>}
            <span className="column-bar" style={{ height: `${d.count / max * 100}%` }} />
          </span>
          <span className="column-label" aria-hidden="true">{(data.length - 1 - i) % every === 0 ? label(d.name) : ''}</span>
        </li>
      ))}
    </ul>
  );
}

// Sideways bars for categories with longer names (genres, languages)
export function RowChart({ data, label = (n) => n }) {
  const max = Math.max(...data.map(d => d.count), 1);
  return (
    <ul className="rows">
      {data.map(d => (
        <li key={d.name}>
          <span className="ellipsis">{label(d.name)}</span>
          <span className="row-track"><span className="row-bar" style={{ width: `${d.count / max * 100}%` }} /></span>
          <span className="row-value">{d.count}</span>
        </li>
      ))}
    </ul>
  );
}
