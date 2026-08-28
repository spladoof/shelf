import { useEffect, useMemo, useRef, useState } from 'react';

function when(date) {
  if (!date) return null;
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Announcements from the project, read from a JSON file in the repository.
 *
 * Notice text is printed, never interpreted as markup - it arrives over the
 * network, and a message worth reading is never markup worth running.
 */
export default function Notices({ readNotices, onRead }) {
  const [notices, setNotices] = useState([]);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    window.shelf.fetchNotices().then(setNotices);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    const onDown = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onDown);
    };
  }, [open]);

  const read = useMemo(() => new Set(readNotices), [readNotices]);
  const unread = notices.filter((n) => !read.has(n.id));

  // Nothing published yet, and nothing to say about it.
  if (notices.length === 0) return null;

  function toggle() {
    const next = !open;
    setOpen(next);
    // Marked read on open rather than on close: the panel stays visibly
    // highlighted while it's in front of you, and clears once you've seen it.
    if (next && unread.length > 0) onRead(unread.map((n) => n.id));
  }

  return (
    <div className="notices" ref={ref}>
      <button
        className={`bell ${unread.length > 0 ? 'has-unread' : ''}`}
        onClick={toggle}
        title={unread.length > 0 ? `${unread.length} new` : 'Announcements'}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {unread.length > 0 && <span className="bell-badge">{unread.length}</span>}
      </button>

      {open && (
        <div className="notice-panel">
          <div className="notice-head">Announcements</div>
          <ul className="notice-list">
            {notices.map((notice) => (
              <li key={notice.id} className={`notice ${read.has(notice.id) ? '' : 'unread'}`}>
                <div className="notice-title">{notice.title}</div>
                {notice.body && <p className="notice-body">{notice.body}</p>}
                {when(notice.date) && <div className="notice-date">{when(notice.date)}</div>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
