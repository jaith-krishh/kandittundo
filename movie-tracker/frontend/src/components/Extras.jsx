import { countryName } from '../lib/constants';

export function TrailerLink({ trailer }) {
  if (!trailer) return null;
  return (
    <a href={`https://www.youtube.com/watch?v=${encodeURIComponent(trailer)}`} target="_blank" rel="noreferrer"
      className="btn btn-ghost btn-sm">Trailer</a>
  );
}

export function WhereToWatch({ watch }) {
  if (!watch?.providers.length) return null;
  return (
    <div style={{ marginBottom: 12 }}>
      <div className="section-label">
        Where to watch in {countryName(watch.country)}
        <span style={{ textTransform: 'none', fontWeight: 400 }}> · data by JustWatch</span>
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {watch.providers.slice(0, 5).map(p => p.logo_path
          ? <img key={p.provider_id} src={p.logo_path} alt={p.provider_name} title={p.provider_name}
              style={{ width: 28, height: 28, borderRadius: 6, objectFit: 'cover' }} />
          : <span key={p.provider_id} className="badge">{p.provider_name}</span>
        )}
      </div>
    </div>
  );
}
