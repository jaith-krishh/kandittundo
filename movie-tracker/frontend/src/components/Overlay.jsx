import { createPortal } from 'react-dom';
import { useEscape } from '../lib/useEscape';

// Full-screen backdrop on top of everything else; clicking outside the content or Esc closes it
export default function Overlay({ onClose, children }) {
  useEscape(onClose);
  return createPortal(
    <div className="overlay" onClick={onClose}>
      <div className="overlay-content" onClick={e => e.stopPropagation()}>{children}</div>
    </div>,
    document.body
  );
}
