import { thumbnail } from '../lib/media';

// A poster, or a placeholder of the same size when TMDB has none
export default function Poster({ movie, width, height, radius = 4, placeholder = '?', style }) {
  const box = { width, height, borderRadius: radius, flexShrink: 0, ...style };
  if (!movie?.poster_url) return <div className="poster-empty" style={box}>{placeholder}</div>;
  return (
    <img src={width <= 46 ? thumbnail(movie.poster_url) : movie.poster_url} alt={movie.title} loading="lazy"
      style={{ ...box, objectFit: 'cover', display: 'block' }} />
  );
}
