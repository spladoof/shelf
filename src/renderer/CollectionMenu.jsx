import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const MARGIN = 8;

/**
 * Right-click menu for putting one game on shelves. Membership toggles apply
 * immediately - there's no confirm step, because every action here is one
 * click to undo.
 */
export default function CollectionMenu({
  game,
  x,
  y,
  collections,
  onToggle,
  onCreate,
  onHide,
  onClose,
}) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ x, y });
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');

  // Flip the menu back inside the window when opened near an edge.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    setPos({
      x: Math.min(x, window.innerWidth - width - MARGIN),
      y: Math.min(y, window.innerHeight - height - MARGIN),
    });
  }, [x, y, creating, collections.length]);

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

  function submit(e) {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate(name, game.id);
    onClose();
  }

  return (
    <div ref={ref} className="menu" style={{ left: pos.x, top: pos.y }}>
      <div className="menu-title">{game.name}</div>

      {collections.length > 0 && (
        <div className="menu-list">
          {collections.map((c) => {
            const has = c.gameIds.includes(game.id);
            return (
              <button key={c.id} className="menu-item" onClick={() => onToggle(c.id, game.id)}>
                <span className={`check ${has ? 'on' : ''}`}>
                  {has && (
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        d="M20 6L9 17l-5-5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </span>
                {c.name}
              </button>
            );
          })}
        </div>
      )}

      {creating ? (
        <form className="menu-form" onSubmit={submit}>
          <input
            autoFocus
            value={name}
            placeholder="Collection name"
            onChange={(e) => setName(e.target.value)}
          />
        </form>
      ) : (
        <button className="menu-item new" onClick={() => setCreating(true)}>
          <span className="check plus">+</span>
          New collection
        </button>
      )}

      <button
        className="menu-item danger"
        onClick={() => {
          onHide(game.id);
          onClose();
        }}
      >
        <span className="check plus">×</span>
        Hide from shelf
      </button>
    </div>
  );
}
