// Tick off seasons and rate each one
export default function SeasonRatings({ form, title }) {
  const { seasons, updateSeason } = form;
  const watched = seasons.filter(s => s.watched).length;
  return (
    <div>
      <div className="section-label">
        {title}
        <span style={{ fontWeight: 400, marginLeft: 8 }}>{watched}/{seasons.length} watched</span>
      </div>
      <div className="season-list">
        {seasons.map(s => (
          <div key={s.season} className={`season-row ${s.watched ? 'is-watched' : ''}`}>
            <label>
              <input type="checkbox" checked={s.watched} aria-label={`Season ${s.season} watched`}
                onChange={e => updateSeason(s.season, { watched: e.target.checked })} />
              S{s.season}
            </label>
            <input type="number" min="0" max="10" step="0.1" placeholder="Rating" aria-label={`Season ${s.season} rating`}
              className="input input-sm" style={{ width: 76 }} value={s.rating} disabled={!s.watched}
              onChange={e => updateSeason(s.season, { rating: e.target.value })} />
            <input type="text" placeholder="Notes" maxLength={1000} aria-label={`Season ${s.season} notes`}
              className="input input-sm" style={{ flex: 1 }} value={s.remarks} disabled={!s.watched}
              onChange={e => updateSeason(s.season, { remarks: e.target.value })} />
          </div>
        ))}
      </div>
    </div>
  );
}
