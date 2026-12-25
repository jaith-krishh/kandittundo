import { useState } from 'react';
import { errorMessage } from '../api';
import { addToList, createList, removeFromList, titleCount, useLists } from '../lib/lists';
import { mediaKey } from '../lib/media';
import Overlay from './Overlay';

function ListPicker({ movie, onClose }) {
  const { data: lists, error: failed, retry } = useLists();
  const [ticks, setTicks] = useState({}); // changes made here, shown before the server has answered
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const isIn = (list) => ticks[list._id] ?? list.keys.includes(mediaKey(movie));

  const toggle = async (list) => {
    const add = !isIn(list);
    setError('');
    setTicks(prev => ({ ...prev, [list._id]: add }));
    try {
      await (add ? addToList : removeFromList)(list._id, movie);
    } catch (err) {
      setTicks(prev => ({ ...prev, [list._id]: !add }));
      setError(errorMessage(err));
    }
  };

  const create = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await createList({ name: name.trim(), item: movie });
      setName('');
    } catch (err) {
      setError(errorMessage(err));
    }
    setSaving(false);
  };

  return (
    <Overlay onClose={onClose}>
      <div className="panel-dialog" role="dialog" aria-label="Add to list" style={{ padding: 24, maxWidth: 400 }}>
        <h2 style={{ fontSize: 18 }}>Add to list</h2>
        <p className="ellipsis muted" style={{ fontSize: 13, margin: '4px 0 16px' }}>{movie.title}</p>
        {!lists ? (
          failed
            ? <button type="button" onClick={retry} className="btn btn-ghost btn-sm">Could not load your lists. Try again</button>
            : <p className="muted" style={{ fontSize: 13 }}>Loading...</p>
        ) : lists.length > 0 && (
          <div className="list-choices">
            {/* A-Z, so a list doesn't move while it is being ticked */}
            {[...lists].sort((a, b) => a.name.localeCompare(b.name)).map(list => (
              <label key={list._id}>
                <input type="checkbox" checked={isIn(list)} onChange={() => toggle(list)} />
                <span className="ellipsis" style={{ flex: 1 }}>{list.name}</span>
                <span className="muted" style={{ fontSize: 12 }}>{titleCount(list.count)}</span>
              </label>
            ))}
          </div>
        )}
        <form onSubmit={create} style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <input className="input" value={name} maxLength={80} onChange={e => setName(e.target.value)}
            placeholder="New list..." aria-label="New list name" />
          <button type="submit" disabled={saving || !name.trim()} className="btn btn-ghost">Create</button>
        </form>
        {error && <div className="error-text" role="alert" style={{ marginTop: 8 }}>{error}</div>}
        <button type="button" onClick={onClose} className="btn btn-primary" style={{ marginTop: 16 }}>Done</button>
      </div>
    </Overlay>
  );
}

export default function AddToList({ movie }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn btn-ghost btn-sm">Add to list</button>
      {open && <ListPicker movie={movie} onClose={() => setOpen(false)} />}
    </>
  );
}
