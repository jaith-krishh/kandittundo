import { useState } from 'react';
import ListForm from '../components/ListForm';
import Poster from '../components/Poster';
import { createList, titleCount, useLists } from '../lib/lists';
import { useNav } from '../lib/nav';

// The user's own lists, such as "Best Malayalam thrillers"
export default function ListsPage() {
  const { data: lists, error, retry } = useLists();
  const { openPage } = useNav();
  const [creating, setCreating] = useState(false);

  const create = async (body) => openPage(`lists/${(await createList(body))._id}`);

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 24 }}>
        <h1 className="page-title">Lists</h1>
        <button type="button" onClick={() => setCreating(true)} className="btn btn-primary">+ New list</button>
      </div>

      {!lists ? (
        error
          ? <div className="empty-state"><p style={{ marginBottom: 12 }}>Could not load your lists.</p>
              <button type="button" onClick={retry} className="btn btn-ghost btn-sm">Try again</button></div>
          : <p className="muted">Loading...</p>
      ) : !lists.length ? (
        <div className="empty-state">
          <p>No lists yet. Make one like "Best Malayalam thrillers" or "Watch with family", and share it if you want.</p>
        </div>
      ) : (
        <div className="lists-grid">
          {lists.map(list => (
            <button key={list._id} type="button" className="panel list-card" onClick={() => openPage(`lists/${list._id}`)}>
              <span className="list-card-posters">
                {Array.from({ length: 4 }, (_, i) => (
                  <Poster key={i} movie={{ title: '', poster_url: list.posters[i] }} width="100%" radius={6} placeholder="" style={{ aspectRatio: '2/3' }} />
                ))}
              </span>
              <span className="ellipsis" style={{ display: 'block', fontSize: 15, fontWeight: 600 }}>{list.name}</span>
              <span className="muted" style={{ fontSize: 12 }}>{titleCount(list.count)}{list.isPublic && ' · Shared'}</span>
            </button>
          ))}
        </div>
      )}

      {creating && <ListForm onSave={create} onClose={() => setCreating(false)} />}
    </div>
  );
}
