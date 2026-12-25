import { createPortal } from 'react-dom';

// Full-screen backdrop on top of everything else; clicking outside the content closes it
export default function Overlay({ onClose, children }) {
  return createPortal(
    <div className="overlay" onClick={onClose}>
      <div className="overlay-content" onClick={e => e.stopPropagation()}>{children}</div>
    </div>,
    document.body
  );
}
