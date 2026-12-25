import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { drawYearPicture } from '../lib/yearPicture';
import Overlay from './Overlay';

const SITE = window.location.origin;

// The year as one picture, to save or put in an Instagram story.
// Websites can't make a story tappable: only Instagram's own Link sticker does that, and it has to be
// added in the app. So the link is copied first, ready to paste into that sticker.
export default function YearPicture({ review, people, onClose }) {
  const { user } = useAuth();
  const canvas = useRef(null);
  const [file, setFile] = useState(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(null); // null = not tried yet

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
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(SITE);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  const share = async () => {
    await copyLink();
    // Closing the share window without choosing anything also ends up in catch
    navigator.share({ files: [file] }).catch(() => {});
  };
  // Phones can hand the picture to an app; most computers can't
  const canShare = file && navigator.canShare?.({ files: [file] });

  return (
    <Overlay onClose={onClose}>
      <div className="panel-dialog year-share" role="dialog" aria-label="Share your year">
        <canvas ref={canvas} className="year-picture" role="img" aria-label={`Your ${review.year}: ${review.total} titles watched`} />
        {failed && <p className="error-text" role="alert" style={{ marginTop: 12 }}>Could not make the picture. Please try again.</p>}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', marginTop: 16 }}>
          {canShare && <button type="button" className="btn btn-primary" onClick={share}>Share to story</button>}
          <button type="button" className={`btn ${canShare ? 'btn-ghost' : 'btn-primary'}`} disabled={!file} onClick={save}>Save picture</button>
          {!canShare && <button type="button" className="btn btn-ghost" onClick={copyLink}>Copy link</button>}
          <button type="button" className="btn btn-ghost" onClick={onClose}>Close</button>
        </div>
        <p role="status" className="muted" style={{ fontSize: 13, marginTop: copied == null ? 0 : 12 }}>
          {copied === true ? 'Link copied' : copied === false ? `Could not copy. The link is ${SITE}` : ''}
        </p>
      </div>
    </Overlay>
  );
}
