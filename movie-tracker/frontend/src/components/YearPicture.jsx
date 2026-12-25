import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { drawYearPicture } from '../lib/yearPicture';
import Overlay from './Overlay';

// The year as one picture, to save or share
export default function YearPicture({ review, people, onClose }) {
  const { user } = useAuth();
  const canvas = useRef(null);
  const [file, setFile] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    drawYearPicture(canvas.current, { review, people, name: user.displayName || user.username, site: window.location.host })
      .then(blob => { if (current) setFile(new File([blob], `my-${review.year}-in-review.png`, { type: 'image/png' })); },
        err => { console.error(err); if (current) setFailed(true); });
    return () => { current = false; };
  }, [review, people, user]);

  const save = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  const canShare = file && navigator.canShare?.({ files: [file] });

  return (
    <Overlay onClose={onClose}>
      <div className="panel-dialog" role="dialog" aria-label="Share your year" style={{ padding: 20, maxWidth: 400, textAlign: 'center' }}>
        <canvas ref={canvas} className="year-picture" role="img" aria-label={`Your ${review.year}: ${review.total} titles watched`} />
        {failed && <p className="error-text" role="alert" style={{ marginTop: 12 }}>Could not make the picture. Please try again.</p>}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 16 }}>
          {canShare && (
            // Closing the share window without choosing anything also ends up in catch
            <button type="button" className="btn btn-primary" onClick={() => navigator.share({ files: [file] }).catch(() => {})}>Share</button>
          )}
          <button type="button" className={`btn ${canShare ? 'btn-ghost' : 'btn-primary'}`} disabled={!file} onClick={save}>Save picture</button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </Overlay>
  );
}
