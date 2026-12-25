// The score comes from TMDB; the IMDb label is the site owner's choice
export default function Score({ rating, style }) {
  if (!rating) return null;
  return <span style={{ fontSize: 13, color: 'var(--gold)', fontWeight: 600, ...style }}>IMDb {rating} / 10</span>;
}
