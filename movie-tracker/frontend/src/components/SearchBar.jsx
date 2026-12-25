import { useState, useEffect, useRef } from 'react';
import { searchPeople, searchTMDB } from '../api';
import { LANGUAGES, MORE_LANGUAGES, POPULAR_LANGUAGES, languageName } from '../lib/constants';
import { useNav } from '../lib/nav';
import { getCached, setCached } from '../lib/searchCache';
import PersonPhoto from './PersonPhoto';
import Poster from './Poster';
import SearchPreviewModal from './SearchPreviewModal';

const ALL_LANGUAGES = { code: '', label: 'All Languages' };
const LANG_OPTIONS = [ALL_LANGUAGES, ...LANGUAGES];

function LangPicker({ lang, setLang }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const dropRef = useRef();
  const searchRef = useRef();

  useEffect(() => {
    const handler = (e) => { if (!dropRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    if (open) setTimeout(() => searchRef.current?.focus(), 50);
    else setSearch('');
  }, [open]);

  const selected = LANG_OPTIONS.find(l => l.code === lang) || ALL_LANGUAGES;

  const filtered = search.trim()
    ? LANG_OPTIONS.filter(l => l.label.toLowerCase().includes(search.toLowerCase()))
    : null;

  const pick = (code) => { setLang(code); setOpen(false); setSearch(''); };

  return (
    <div ref={dropRef} style={{ position: 'relative', flexShrink: 0 }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          display: 'flex', alignItems: 'center', gap: 6,
          padding: '13px 12px',
          background: 'var(--bg2)',
          border: `1px solid ${lang ? 'var(--accent)' : 'var(--border)'}`,
          borderRadius: 10, color: lang ? 'var(--text)' : 'var(--text2)',
          fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap',
          transition: 'border-color 0.2s'
        }}
      >
        {selected.label}
        <svg width="10" height="10" viewBox="0 0 10 10" style={{ opacity: 0.5, flexShrink: 0 }}>
          <path d="M1 3l4 4 4-4" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
        </svg>
      </button>

      {open && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 6px)', right: 0,
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 10, zIndex: 300, width: 200,
          boxShadow: '0 8px 32px rgba(0,0,0,0.5)', overflow: 'hidden'
        }}>
          {/* Search input */}
          <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)' }}>
            <input
              ref={searchRef}
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search language..."
              style={{
                width: '100%', padding: '6px 8px', boxSizing: 'border-box',
                background: 'var(--bg3)', border: '1px solid var(--border)',
                borderRadius: 6, color: 'var(--text)', fontSize: 12, outline: 'none'
              }}
              onFocus={e => e.target.style.borderColor = 'var(--accent)'}
              onBlur={e => e.target.style.borderColor = 'var(--border)'}
            />
          </div>

          <div style={{ maxHeight: 240, overflowY: 'auto' }}>
            {filtered ? (
              // Search results
              filtered.length === 0
                ? <div style={{ padding: '12px', fontSize: 12, color: 'var(--text2)', textAlign: 'center' }}>No match</div>
                : filtered.map(l => (
                  <LangOption key={l.code} l={l} active={lang === l.code} onClick={() => pick(l.code)} />
                ))
            ) : (
              <>
                {/* All Languages */}
                <LangOption l={ALL_LANGUAGES} active={lang === ''} onClick={() => pick('')} />
                {/* Pinned divider */}
                <div style={{ padding: '4px 12px', fontSize: 10, color: 'var(--text2)',
                  textTransform: 'uppercase', letterSpacing: '0.06em', background: 'var(--bg3)' }}>
                  Popular
                </div>
                {POPULAR_LANGUAGES.map(l => (
                  <LangOption key={l.code} l={l} active={lang === l.code} onClick={() => pick(l.code)} />
                ))}
                {/* Rest */}
                <div style={{ padding: '4px 12px', fontSize: 10, color: 'var(--text2)',
                  textTransform: 'uppercase', letterSpacing: '0.06em', background: 'var(--bg3)' }}>
                  More
                </div>
                {MORE_LANGUAGES.map(l => (
                  <LangOption key={l.code} l={l} active={lang === l.code} onClick={() => pick(l.code)} />
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function LangOption({ l, active, onClick }) {
  return (
    <div
      onClick={onClick}
      style={{
        padding: '9px 14px', fontSize: 13, cursor: 'pointer',
        color: active ? 'var(--accent)' : 'var(--text)',
        background: active ? 'rgba(229,9,20,0.08)' : 'transparent',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        transition: 'background 0.1s'
      }}
      onMouseEnter={e => { if (!active) e.currentTarget.style.background = 'var(--bg3)'; }}
      onMouseLeave={e => { if (!active) e.currentTarget.style.background = 'transparent'; }}
    >
      {l.label}
      {active && <span style={{ fontSize: 10 }}>✓</span>}
    </div>
  );
}

const CATEGORIES = [
  ['title', 'Movies & TV', 'Search movies & TV shows...'],
  ['director', 'Directors', 'Search directors...'],
  ['actor', 'Actors', 'Search actors & actresses...']
];

// withPeople adds a choice between films, directors and actors
// onPick(movie) receives the chosen title instead of opening its film card
export default function SearchBar({ withPeople = false, onAdded, onPick, placeholder }) {
  const [category, setCategory] = useState('title');
  const { openPerson } = useNav();
  const [query, setQuery] = useState('');
  const [lang, setLang] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(null);
  const timer = useRef(null);
  const latestSearch = useRef(0);
  const ref = useRef(null);

  useEffect(() => {
    clearTimeout(timer.current);
    // Any response still in flight is now for an outdated query
    const searchId = ++latestSearch.current;
    setError('');
    setLoading(false);
    const q = query.trim();
    if (!q) { setResults([]); setOpen(false); return; }

    const cacheKey = category !== 'title' ? `${category}::${q}` : lang ? `${q}::${lang}` : q;
    const cached = getCached(cacheKey);
    if (cached) { setResults(cached); setOpen(true); return; }

    timer.current = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await (category === 'title' ? searchTMDB(q, lang) : searchPeople(q, category));
        setCached(cacheKey, data);
        if (searchId !== latestSearch.current) return;
        setResults(data);
        setOpen(true);
      } catch {
        if (searchId === latestSearch.current) setError('Search failed. Check your connection.');
      } finally {
        if (searchId === latestSearch.current) setLoading(false);
      }
    }, 400);

    return () => clearTimeout(timer.current);
  }, [query, lang, category]);

  useEffect(() => {
    const handler = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const clear = () => { setQuery(''); setResults([]); };
  const handleSelect = (movie) => {
    setOpen(false);
    if (!onPick) return setPreview(movie);
    clear();
    onPick(movie);
  };
  const handleAdded = () => { clear(); onAdded?.(); };

  const titleCounts = results.reduce((acc, m) => {
    acc[m.title] = (acc[m.title] || 0) + 1;
    return acc;
  }, {});

  return (
    <>
      <div ref={ref} style={{ position: 'relative', marginBottom: 32, maxWidth: 600 }}>
        <div className="search-bar">
          {withPeople && (
            <select value={category} aria-label="Search for" className="search-category"
              onChange={e => { setCategory(e.target.value); setResults([]); setOpen(false); }}>
              {CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          )}
          {/* Search input */}
          <div className="search-input" style={{ position: 'relative', flex: 1 }}>
            <svg style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
              width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text2)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              onFocus={e => { e.target.style.borderColor = 'var(--accent)'; e.target.style.boxShadow = '0 0 0 3px rgba(229,9,20,0.15)'; results.length && setOpen(true); }}
              onBlur={e => { e.target.style.borderColor = error ? 'var(--accent)' : 'var(--border)'; e.target.style.boxShadow = 'none'; }}
              placeholder={placeholder || CATEGORIES.find(([value]) => value === category)[2]}
              style={{
                width: '100%', padding: '13px 44px 13px 42px',
                background: 'var(--bg2)',
                border: `1px solid ${error ? 'var(--accent)' : 'var(--border)'}`,
                borderRadius: 10, color: 'var(--text)', fontSize: 15, outline: 'none',
                boxSizing: 'border-box', transition: 'border-color 0.2s, box-shadow 0.2s'
              }}
            />
            {loading ? (
              <span style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)',
                color: 'var(--text2)', fontSize: 12 }}>searching...</span>
            ) : query.length > 0 && (
              <button onClick={() => { setQuery(''); setResults([]); setOpen(false); }}
                style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text2)',
                  fontSize: 18, lineHeight: 1, padding: '0 2px' }}>×</button>
            )}
          </div>

          {/* Searchable language picker */}
          {category === 'title' && <LangPicker lang={lang} setLang={(val) => { setLang(val); setResults([]); setOpen(false); }} />}
        </div>

        {error && <div style={{ color: 'var(--accent)', fontSize: 12, marginTop: 4 }}>{error}</div>}

        {open && results.length > 0 && (
          <div style={{
            position: 'absolute', top: 'calc(100% + 6px)', left: 0, right: 0,
            background: 'var(--bg2)', border: '1px solid var(--border)',
            borderRadius: 10, zIndex: 200, overflowY: 'auto', maxHeight: 'min(70vh, 760px)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.5)'
          }}>
            {category !== 'title' && results.map(p => (
              <button key={p.person_id} type="button" className="menu-item person-result" onClick={() => openPerson(p.person_id)}>
                <PersonPhoto person={p} size={44} />
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontWeight: 500, fontSize: 14 }}>{p.name}</span>
                  <span className="ellipsis muted" style={{ display: 'block', fontSize: 12 }}>{p.known_for.join(', ') || p.department}</span>
                </span>
              </button>
            ))}
            {category === 'title' && results.map(m => (
              <div key={`${m.media_type}-${m.movie_id}`} onClick={() => handleSelect(m)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px',
                  cursor: 'pointer', borderBottom: '1px solid var(--border)', transition: 'background 0.15s'
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg3)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                <Poster movie={m} width={36} height={54} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {m.title}
                    </span>
                    {titleCounts[m.title] > 1 && m.original_language && (
                      <span style={{ fontSize: 10, background: 'var(--bg3)', color: 'var(--text2)',
                        padding: '1px 5px', borderRadius: 3, flexShrink: 0 }}>
                        {languageName(m.original_language)}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 2 }}>
                    {m.release_year}{m.genres?.length ? ` · ${m.genres.slice(0, 2).join(', ')}` : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, flexShrink: 0 }}>
                  <span className={m.media_type === 'tv' ? 'tag-tv' : 'tag-film'}>
                    {m.media_type === 'tv' ? 'TV' : 'FILM'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {open && !loading && results.length === 0 && query.trim() && (
          <div style={{
            position: 'absolute', top: 'calc(100% + 6px)', left: 0, right: 0,
            background: 'var(--bg2)', border: '1px solid var(--border)',
            borderRadius: 10, zIndex: 200, padding: '20px', textAlign: 'center',
            color: 'var(--text2)', fontSize: 14, boxShadow: '0 8px 32px rgba(0,0,0,0.5)'
          }}>
            No results found for "{query}"
          </div>
        )}
      </div>

      {preview && (
        <SearchPreviewModal
          movie={preview}
          onClose={() => setPreview(null)}
          onAdded={handleAdded}
        />
      )}
    </>
  );
}
