import { useEffect, useMemo, useState } from 'react';
import GameTile from './GameTile.jsx';
import CollectionMenu from './CollectionMenu.jsx';
import Settings from './Settings.jsx';
import Notices from './Notices.jsx';
import RailMenu from './RailMenu.jsx';
import UpdateBanner from './UpdateBanner.jsx';
import { useLibrary } from './useLibrary.js';
import { appearanceVars } from './appearance.js';

const SOURCE_ORDER = ['steam', 'epic', 'xbox', 'ubisoft', 'riot', 'rockstar', 'roblox'];
const SOURCE_LABEL = {
  steam: 'Steam',
  epic: 'Epic',
  xbox: 'Xbox',
  ubisoft: 'Ubisoft',
  riot: 'Riot',
  rockstar: 'Rockstar',
  roblox: 'Roblox',
  app: 'App',
};

const SORTS = {
  name: { label: 'Name', compare: (a, b) => a.name.localeCompare(b.name) },
  recent: {
    label: 'Recently played',
    // Never-played entries sort last rather than jumbling in among old dates.
    compare: (a, b) => (b.lastPlayed ?? -1) - (a.lastPlayed ?? -1) || a.name.localeCompare(b.name),
  },
  size: {
    label: 'Size',
    compare: (a, b) => (b.sizeBytes ?? -1) - (a.sizeBytes ?? -1) || a.name.localeCompare(b.name),
  },
};

const ALL = { type: 'all' };

export default function App() {
  const [games, setGames] = useState([]);
  const [apps, setApps] = useState([]);
  const [errors, setErrors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('games');
  const [query, setQuery] = useState('');
  const [view, setView] = useState(ALL);
  const [sort, setSort] = useState('name');
  const [menu, setMenu] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const [editing, setEditing] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [railMenu, setRailMenu] = useState(null);

  const library = useLibrary();
  const { collections, hidden, settings, setSetting, readNotices, markNoticesRead } = library;
  const { create, rename, remove, toggleGame, addGame, hide, unhide } = library;

  async function rescan() {
    setLoading(true);
    try {
      const result = await window.shelf.scan();
      setGames(result.games);
      setApps(result.apps ?? []);
      setErrors(result.errors);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    rescan();
  }, []);

  // Appearance lands on the document root, not on .app: body declares the
  // base font, and custom properties only cascade downwards - set on a
  // descendant, body would keep resolving the stylesheet default.
  useEffect(() => {
    const root = document.documentElement;
    for (const [name, value] of Object.entries(appearanceVars(settings))) {
      root.style.setProperty(name, value);
    }
  }, [settings]);

  // A deleted collection shouldn't leave the shelf showing nothing.
  useEffect(() => {
    if (view.type === 'collection' && !collections.some((c) => c.id === view.id)) setView(ALL);
  }, [collections, view]);

  const all = tab === 'games' ? games : apps;
  const hiddenSet = useMemo(() => new Set(hidden), [hidden]);
  const shown = useMemo(() => all.filter((i) => !hiddenSet.has(i.id)), [all, hiddenSet]);

  // A collection is the user's own grouping and deliberately ignores the tab -
  // a shelf holding a game and the app you run alongside it should show both.
  const everything = useMemo(
    () => [...games, ...apps].filter((i) => !hiddenSet.has(i.id)),
    [games, apps, hiddenSet],
  );
  const membersOf = (id) => {
    const collection = collections.find((c) => c.id === id);
    if (!collection) return [];
    return everything.filter((item) => collection.gameIds.includes(item.id));
  };

  const counts = useMemo(() => {
    const c = {};
    for (const item of shown) c[item.source] = (c[item.source] ?? 0) + 1;
    return c;
  }, [shown]);

  const hiddenItems = useMemo(() => all.filter((i) => hiddenSet.has(i.id)), [all, hiddenSet]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool =
      view.type === 'hidden' ? hiddenItems : view.type === 'collection' ? everything : shown;
    const inView = (item) => {
      if (view.type === 'source') return item.source === view.id;
      if (view.type === 'collection') {
        return collections.find((c) => c.id === view.id)?.gameIds.includes(item.id) ?? false;
      }
      return true;
    };
    return pool
      .filter((item) => inView(item) && (!q || item.name.toLowerCase().includes(q)))
      .sort(SORTS[sort].compare);
  }, [shown, hiddenItems, everything, query, view, sort, collections]);

  const sources = SOURCE_ORDER.filter((s) => counts[s]);
  const isActive = (v) => v.type === view.type && v.id === view.id;

  function switchTab(next) {
    setTab(next);
    setView(ALL);
    setQuery('');
  }

  function launch(item) {
    window.shelf.launch(item);
    if (settings.closeOnLaunch) window.shelf.quit();
  }

  /**
   * Start everything on a shelf at once - the game plus the voice app plus
   * whatever else you always open alongside it.
   */
  async function launchAll(collection) {
    const items = membersOf(collection.id).filter((item) => item.launch);
    if (items.length === 0) return;

    // Opening a couple of things is obviously what you meant; opening fifteen
    // might not be, and it is not undoable once the launchers start.
    if (items.length > 4) {
      const ok = confirm(`Open all ${items.length} things in "${collection.name}"?`);
      if (!ok) return;
    }

    for (const [index, item] of items.entries()) {
      window.shelf.launch(item);
      // Spaced out on purpose: several launchers starting at the same instant
      // fight each other for focus, and Windows throttles a burst of new
      // processes.
      if (index < items.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 600));
      }
    }

    // Quit after the last one, never after the first - otherwise closing on
    // launch would cancel the rest of the shelf.
    if (settings.closeOnLaunch) window.shelf.quit();
  }

  function handleDrop(e, collectionId) {
    e.preventDefault();
    setDropTarget(null);
    const gameId = e.dataTransfer.getData('text/shelf-game-id');
    if (gameId) addGame(collectionId, gameId);
  }

  return (
    <div className="app">
      <div className="app-bg" />
      <header className="titlebar">
        <span className="wordmark">Shelf</span>
        <div className="tabs">
          <button
            className={`tab ${tab === 'games' ? 'active' : ''}`}
            onClick={() => switchTab('games')}
          >
            Games <span className="tab-count">{games.length}</span>
          </button>
          <button className={`tab ${tab === 'apps' ? 'active' : ''}`} onClick={() => switchTab('apps')}>
            Apps <span className="tab-count">{apps.length}</span>
          </button>
        </div>

        <div className="titlebar-actions">
          <Notices readNotices={readNotices} onRead={markNoticesRead} />

        <button className="gear" title="Appearance" onClick={() => setShowSettings(true)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M19.4 13a7.7 7.7 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-1.7-1l-.4-2.6h-3.9l-.4 2.6a7.6 7.6 0 0 0-1.7 1l-2.4-1-2 3.4L6.6 11a7.7 7.7 0 0 0 0 2l-2 1.6 2 3.4 2.4-1c.5.4 1.1.8 1.7 1l.4 2.6h3.9l.4-2.6c.6-.2 1.2-.6 1.7-1l2.4 1 2-3.4-2-1.6z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
          </button>
        </div>
      </header>

      {/* Below the title bar, not above it: the window controls are drawn
          over the top-right of that row and would clip the buttons. */}
      <UpdateBanner />

      <div className="body">
        <nav className="rail">
          <button
            className={`rail-item ${view.type === 'all' ? 'active' : ''}`}
            onClick={() => setView(ALL)}
          >
            <span className="rail-label">{tab === 'games' ? 'All games' : 'All apps'}</span>
            <span className="rail-count">{shown.length}</span>
          </button>

          {hiddenItems.length > 0 && (
            <button
              className={`rail-item ${view.type === 'hidden' ? 'active' : ''}`}
              onClick={() => setView({ type: 'hidden' })}
            >
              <span className="rail-label">Hidden</span>
              <span className="rail-count">{hiddenItems.length}</span>
            </button>
          )}

          <div className="rail-heading">
            Collections
            <button
              className="rail-add"
              title="New collection"
              onClick={() => {
                const id = create('New collection');
                if (id) setEditing(id);
              }}
            >
              +
            </button>
          </div>

          {collections.length === 0 && <p className="rail-hint">Drag anything here to start one.</p>}

          {collections.map((c) => (
            <div
              key={c.id}
              className={`rail-item drop ${isActive({ type: 'collection', id: c.id }) ? 'active' : ''} ${
                dropTarget === c.id ? 'over' : ''
              }`}
              onClick={() => setView({ type: 'collection', id: c.id })}
              onDoubleClick={() => setEditing(c.id)}
              onContextMenu={(e) => {
                e.preventDefault();
                setRailMenu({ collection: c, x: e.clientX, y: e.clientY });
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
                setDropTarget(c.id);
              }}
              onDragLeave={() => setDropTarget((t) => (t === c.id ? null : t))}
              onDrop={(e) => handleDrop(e, c.id)}
            >
              {editing === c.id ? (
                <input
                  className="rail-rename"
                  autoFocus
                  defaultValue={c.name}
                  onBlur={(e) => {
                    rename(c.id, e.target.value);
                    setEditing(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.target.blur();
                    if (e.key === 'Escape') setEditing(null);
                  }}
                  onClick={(e) => e.stopPropagation()}
                />
              ) : (
                <>
                  <span className="rail-label">{c.name}</span>
                  <span className="rail-count">{c.gameIds.length}</span>
                  <button
                    className="rail-remove"
                    title={`Delete ${c.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm(`Delete the collection “${c.name}”?\n\nNothing is uninstalled.`))
                        remove(c.id);
                    }}
                  >
                    ×
                  </button>
                </>
              )}
            </div>
          ))}

          {sources.length > 1 && (
            <>
              <div className="rail-heading">Sources</div>
              {sources.map((s) => (
                <button
                  key={s}
                  className={`rail-item ${isActive({ type: 'source', id: s }) ? 'active' : ''}`}
                  onClick={() => setView({ type: 'source', id: s })}
                >
                  <span className={`dot src-${s}`} />
                  <span className="rail-label">{SOURCE_LABEL[s]}</span>
                  <span className="rail-count">{counts[s]}</span>
                </button>
              ))}
            </>
          )}

          <button className="rescan" onClick={rescan} disabled={loading}>
            {loading ? 'Scanning…' : 'Rescan library'}
          </button>
        </nav>

        <main className="main">
          <div className="toolbar">
            <input
              className="search"
              type="search"
              placeholder={tab === 'games' ? 'Search your library' : 'Search your apps'}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div className="sorts">
              {Object.entries(SORTS).map(([key, { label }]) => (
                <button
                  key={key}
                  className={`sort ${sort === key ? 'active' : ''}`}
                  onClick={() => setSort(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {errors.length > 0 && (
            <div className="errors">
              {errors.map((e) => (
                <span key={e.source}>Couldn’t read {e.source}</span>
              ))}
            </div>
          )}

          {loading ? (
            <div className="grid">
              {Array.from({ length: 12 }, (_, i) => (
                <div key={i} className="tile skeleton" />
              ))}
            </div>
          ) : visible.length === 0 ? (
            <p className="empty">
              {view.type === 'collection'
                ? 'Nothing on this shelf yet — drag things onto it, or right-click for a menu.'
                : all.length === 0
                  ? `Nothing found. If that’s wrong, the ${tab === 'games' ? 'launcher' : 'app'} may not be supported yet.`
                  : `Nothing matches “${query}”.`}
            </p>
          ) : (
            <div className="grid">
              {visible.map((item) => (
                <GameTile
                  key={item.id}
                  game={item}
                  hidden={view.type === 'hidden'}
                  onLaunch={(g) => (view.type === 'hidden' ? unhide(g.id) : launch(g))}
                  onContextMenu={(g, x, y) => setMenu({ game: g, x, y })}
                />
              ))}
            </div>
          )}
        </main>
      </div>

      {menu && (
        <CollectionMenu
          game={menu.game}
          x={menu.x}
          y={menu.y}
          collections={collections}
          onToggle={toggleGame}
          onCreate={(name, gameId) => {
            const id = create(name);
            if (id) addGame(id, gameId);
          }}
          onHide={hide}
          onClose={() => setMenu(null)}
        />
      )}

      {railMenu && (
        <RailMenu
          collection={railMenu.collection}
          count={membersOf(railMenu.collection.id).filter((i) => i.launch).length}
          x={railMenu.x}
          y={railMenu.y}
          onOpenAll={() => launchAll(railMenu.collection)}
          onRename={() => setEditing(railMenu.collection.id)}
          onDelete={() => {
            if (confirm(`Delete the collection “${railMenu.collection.name}”?

Nothing is uninstalled.`))
              remove(railMenu.collection.id);
          }}
          onClose={() => setRailMenu(null)}
        />
      )}

      {showSettings && (
        <Settings settings={settings} setSetting={setSetting} onClose={() => setShowSettings(false)} />
      )}
    </div>
  );
}
