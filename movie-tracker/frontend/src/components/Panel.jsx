// A titled box; wide ones span the whole chart grid
export default function Panel({ title, action, wide, children }) {
  return (
    <section className="panel" style={{ padding: 20, minWidth: 0, ...(wide && { gridColumn: '1 / -1' }) }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <h2 style={{ fontSize: 16, fontWeight: 600 }}>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Tiles({ tiles }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 16, marginBottom: 16 }}>
      {tiles.map(([label, value]) => (
        <div key={label} className="panel" style={{ padding: '20px 12px', textAlign: 'center' }}>
          <div className="ellipsis" style={{ fontSize: 28, fontWeight: 700 }}>{value}</div>
          <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>{label}</div>
        </div>
      ))}
    </div>
  );
}
