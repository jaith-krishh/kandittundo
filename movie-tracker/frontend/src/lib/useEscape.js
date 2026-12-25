import { useEffect, useRef } from 'react';

const open = []; // windows on screen, the top one last

// Closes a window with the Esc key. With several on top of each other, only the top one closes.
export function useEscape(onClose) {
  const latest = useRef(onClose);
  useEffect(() => { latest.current = onClose; });

  useEffect(() => {
    const me = {};
    open.push(me);
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented || open.at(-1) !== me) return;
      e.preventDefault(); // so the window below doesn't react to the same key press
      latest.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      open.splice(open.indexOf(me), 1);
    };
  }, []);
}
