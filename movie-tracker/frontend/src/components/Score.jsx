// The IMDb score. Shows nothing when it couldn't be looked up, rather than another site's number.
export default function Score({ details, style }) {
  if (details.imdb_rating === undefined) return null;
  return (
    <span style={{ fontSize: 13, fontWeight: 600, color: details.imdb_rating ? 'var(--gold)' : 'var(--text2)', ...style }}>
      {details.imdb_rating ? `IMDb ${details.imdb_rating} / 10` : 'IMDb: not rated yet'}
    </span>
  );
}
