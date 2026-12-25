import { useState } from 'react';
import { deleteList, errorMessage } from '../api';
import ListForm from '../components/ListForm';
import SearchBar from '../components/SearchBar';
import TitleCard from '../components/TitleCard';
import TitleModal from '../components/TitleModal';
import { useMovies } from '../context/MovieContext';
import { addToList, removeFromList, shareUrl, titleCount, updateList, useList } from '../lib/lists';
import { mediaKey } from '../lib/media';
import { useNav } from '../lib/nav';
import { forgetData } from '../lib/useData';

// One of the user's lists
export default function ListPage({ id }) {
  const { data: list, error, retry } = useList(id);
  const { findSaved } = useMovies();
  const { openPage } = useNav();
  const [title, setTitle] = useState(null);
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [problem, setProblem] = useState('');

  if (!list) return error
    ? <div className="empty-state"><p style={{ marginBottom: 12 }}>Could not load this list.</p>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
          <button type="button" onClick={retry} className="btn btn-ghost btn-sm">Try again</button>
          <button type="button" onClick={() => openPage('lists')} className="btn btn-ghost btn-sm">All lists</button>
        </div></div>
    : <p className="muted">Loading...</p>;

  const attempt = async (action) => {
    setProblem('');
    try {
      await action();
    } catch (err) {
      setProblem(errorMessage(err));
    }
  };
  const watched = list.items.filter(m => findSaved(m)?.status === 'watched').length;

  const copyLink = () => navigator.clipboard.writeText(shareUrl(list)).then(() => {
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, () => setProblem('Could not copy. Select the link and copy it yourself.'));

  const remove = () => {
    if (!confirm(`Delete the list "${list.name}"? The titles stay in your watchlist and watched list.`)) return;
    attempt(async () => {
      await deleteList(id);
      forgetData('lists');
      forgetData(`list:${id}`);
      openPage('lists');
    });
  };

  return (
    <div>
      <button type="button" onClick={() => openPage('lists')} className="btn btn-ghost btn-sm" style={{ marginBottom: 16 }}>‹ All lists</button>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap', marginBottom: 20 }}>
        <div style={{ flex: '1 1 300px', minWidth: 0 }}>
          <h1 className="page-title" style={{ overflowWrap: 'anywhere' }}>{list.name}</h1>
          <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>
            {titleCount(list.items.length)}{list.items.length > 0 && ` · you've watched ${watched}`}
          </p>
          {list.description && <p className="list-description" style={{ marginTop: 8 }}>{list.description}</p>}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className={`btn btn-sm ${list.isPublic ? 'btn-ghost' : 'btn-primary'}`}
            onClick={() => attempt(() => updateList(id, { isPublic: !list.isPublic }))}>
            {list.isPublic ? 'Stop sharing' : 'Share'}
          </button>
          <button type="button" onClick={() => setEditing(true)} className="btn btn-ghost btn-sm">Edit</button>
          <button type="button" onClick={remove} className="btn btn-ghost btn-sm" style={{ color: 'var(--accent)' }}>Delete</button>
        </div>
      </div>

      {list.isPublic && (
        <div className="panel share-link">
          <span className="muted" style={{ fontSize: 13 }}>Anyone with this link can see the list:</span>
          <input readOnly className="input input-sm" value={shareUrl(list)} onFocus={e => e.target.select()} aria-label="Link to this list" />
          <button type="button" onClick={copyLink} className="btn btn-primary btn-sm">{copied ? 'Copied!' : 'Copy link'}</button>
        </div>
      )}
      {problem && <div className="error-text" role="alert" style={{ marginBottom: 12 }}>{problem}</div>}

      <SearchBar placeholder="Search to add a film or show..." onPick={m => attempt(() => addToList(id, m))} />

      {list.items.length
        ? <div className="title-grid">
            {list.items.map(m => (
              <TitleCard key={mediaKey(m)} movie={m} onClick={() => setTitle(m)}
                onRemove={() => attempt(() => removeFromList(id, m))} />
            ))}
          </div>
        : <div className="empty-state"><p>This list is empty. Search above, or use "Add to list" on any film card.</p></div>}

      {title && <TitleModal movie={title} onClose={() => setTitle(null)} />}
      {editing && <ListForm list={list} onSave={body => updateList(id, body)} onClose={() => setEditing(false)} />}
    </div>
  );
}
