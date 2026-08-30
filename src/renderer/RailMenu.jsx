import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const MARGIN = 8;

/**
 * Right-click menu for a collection in the rail.
 *
 * Rename and delete used to be a double-click and a hover-only ×, both of
 * which are easy to miss. Putting them here alongside "open everything" makes
 * the whole set discoverable from one gesture.
 */
export default function RailMenu({ collection, count, x, y, onOpenAll, onRename, onDelete, onClose }) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ x, y });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    setPos({
      x: Math.min(x, window.innerWidth - width - MARGIN),
      y: Math.min(y, window.innerHeight - height - MARGIN),
    });
  }, [x, y]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    const onDown = (e) => {
      if (!ref.current?.contains(e.target)) onClose();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onDown);
    };
  }, [onClose]);

  const run = (action) => () => {
    action();
    onClose();
  };

  return (
    <div ref={ref} className="menu" style={{ left: pos.x, top: pos.y }}>
      <div className="menu-title">{collection.name}</div>

      <button className="menu-item" onClick={run(onOpenAll)} disabled={count === 0}>
        <span className="check plus">▶</span>
        {count === 0 ? 'Nothing to open' : `Open all ${count}`}
      </button>

      <button className="menu-item" onClick={run(onRename)}>
        <span className="check plus">✎</span>
        Rename
      </button>

      <button className="menu-item danger" onClick={run(onDelete)}>
        <span className="check plus">×</span>
        Delete collection
      </button>
    </div>
  );
}
