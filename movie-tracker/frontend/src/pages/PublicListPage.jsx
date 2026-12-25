import { useEffect, useState } from 'react';
import { getPublicList } from '../api';
import PublicLayout from '../components/PublicLayout';
import TitleFace from '../components/TitleFace';
import { titleCount } from '../lib/lists';
import { mediaKey } from '../lib/media';

// A shared list, for anyone with the link
export default function PublicListPage({ shareId }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getPublicList(shareId).then(setList, err => setError(err.response?.status === 404
      ? 'This list doesn\'t exist or is no longer shared.' : 'Could not load this list. Please try again.'));
  }, [shareId]);

  return (
    <PublicLayout error={error} loading={!list}>
      {list && (
        <>
          <h1 style={{ fontSize: 28, fontWeight: 700, overflowWrap: 'anywhere' }}>{list.name}</h1>
          <p className="muted" style={{ fontSize: 13, margin: '6px 0 12px' }}>
            {titleCount(list.items.length)}
            {list.by && <> · by <a href={`/u/${list.by.username}`} style={{ color: 'var(--text)' }}>{list.by.displayName || list.by.username}</a></>}
          </p>
          {list.description && <p className="list-description">{list.description}</p>}
          <div className="title-grid" style={{ marginTop: 24 }}>
            {list.items.map(m => <div key={mediaKey(m)} style={{ minWidth: 0 }}><TitleFace movie={m} /></div>)}
          </div>
        </>
      )}
    </PublicLayout>
  );
}
