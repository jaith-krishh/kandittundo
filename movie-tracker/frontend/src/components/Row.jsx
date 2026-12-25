import { useRef } from 'react';

// A titled row that scrolls sideways: swipe on phones, arrows on computers.
// data: undefined while loading. children: the cards.
export default function Row({ title, controls, data, error, retry, empty, children }) {
  const track = useRef(null);
  const scroll = (direction) =>
    track.current?.scrollBy({ left: direction * track.current.clientWidth * 0.8, behavior: 'smooth' });

  return (
    <section className="home-section" aria-label={title}>
      <div className="row-head">
        <h2>{title}</h2>
        {controls}
        {data?.length > 0 && (
          <div className="row-arrows">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => scroll(-1)} aria-label={`${title}: back`}>‹</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => scroll(1)} aria-label={`${title}: more`}>›</button>
          </div>
        )}
      </div>
      {data?.length > 0 ? <div className="row-track-x" ref={track}>{children}</div>
        : error ? (
          <p className="muted row-message">Could not load this.{' '}
            <button type="button" className="btn btn-ghost btn-sm" onClick={retry}>Try again</button>
          </p>
        )
        : <p className="muted row-message">{data ? empty : 'Loading...'}</p>}
    </section>
  );
}
