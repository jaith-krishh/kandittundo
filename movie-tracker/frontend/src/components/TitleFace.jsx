import Poster from './Poster';

// Poster, name and year of a film or show. children: extra labels on the poster.
export default function TitleFace({ movie, note, children }) {
  return (
    <>
      <span className="title-card-poster">
        <Poster movie={movie} width="100%" radius={8} style={{ aspectRatio: '2/3' }} />
        {movie.imdb_rating && <span className="card-tag card-score" title="IMDb rating">★ {movie.imdb_rating}</span>}
        {children}
      </span>
      <span className="ellipsis title-card-name">{movie.title}</span>
      <span className="ellipsis muted title-card-note">
        {[movie.release_year !== 'N/A' && movie.release_year, movie.media_type === 'tv' && 'TV', note].filter(Boolean).join(' · ')}
      </span>
    </>
  );
}
