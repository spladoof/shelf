import { useEffect, useMemo, useState } from 'react';
import GameTile from './GameTile.jsx';
import CollectionMenu from './CollectionMenu.jsx';
import { useCollections } from './useCollections.js';

const SOURCE_ORDER = ['steam', 'epic', 'xbox', 'ubisoft', 'riot', 'rockstar', 'roblox'];
const SOURCE_LABEL = {
  steam: 'Steam',
  epic: 'Epic',
  xbox: 'Xbox',
  ubisoft: 'Ubisoft',
  riot: 'Riot',
  rockstar: 'Rockstar',
  roblox: 'Roblox',
};

const SORTS = {
  name: { label: 'Name', compare: (a, b) => a.name.localeCompare(b.name) },
  recent: {
    label: 'Recently played',
    // Never-played games sort last rather than jumbling in among old dates.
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
  const [errors, setErrors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [view, setView] = useState(ALL);
  const [sort, setSort] = useState('name');
  const [menu, setMenu] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const [editing, setEditing] = useState(null);

  const { collections, create, rename, remove, toggleGame, addGame } = useCollections();

  async function rescan() {
    setLoading(true);
    try {
      const result = await window.shelf.scan();
      setGames(result.games);
      setErrors(result.errors);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    rescan();
  }, []);

  // A deleted collection shouldn't leave the shelf showing nothing.
  useEffect(() => {
    if (view.type === 'collection' && !collections.some((c) => c.id === view.id)) setView(ALL);
  }, [collections, view]);

  const counts = useMemo(() => {
    const c = {};
    for (const g of games) c[g.source] = (c[g.source] ?? 0) + 1;
    return c;
  }, [games]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const inView = (g) => {
      if (view.type === 'source') return g.source === view.id;
      if (view.type === 'collection') {
        return collections.find((c) => c.id === view.id)?.gameIds.includes(g.id) ?? false;
      }
      return true;
    };
    return games
      .filter((g) => inView(g) && (!q || g.name.toLowerCase().includes(q)))
      .sort(SORTS[sort].compare);
  }, [games, query, view, sort, collections]);

  const sources = SOURCE_ORDER.filter((s) => counts[s]);
  const isActive = (v) => v.type === view.type && v.id === view.id;

  function handleDrop(e, collectionId) {
    e.preventDefault();
    setDropTarget(null);
    const gameId = e.dataTransfer.getData('text/shelf-game-id');
    if (gameId) addGame(collectionId, gameId);
  }

  return (
    <div className="app">
      <header className="titlebar">
        <span className="wordmark">Shelf</span>
      </header>

      <div className="body">
        <nav className="rail">
          <button
            className={`rail-item ${view.type === 'all' ? 'active' : ''}`}
            onClick={() => setView(ALL)}
          >
            <span>All games</span>
            <span className="rail-count">{games.length}</span>
          </button>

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

          {collections.length === 0 && <p className="rail-hint">Drag a game here to start one.</p>}

          {collections.map((c) => (
            <div
              key={c.id}
              className={`rail-item drop ${isActive({ type: 'collection', id: c.id }) ? 'active' : ''} ${
                dropTarget === c.id ? 'over' : ''
              }`}
              onClick={() => setView({ type: 'collection', id: c.id })}
              onDoubleClick={() => setEditing(c.id)}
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
                      if (confirm(`Delete the collection “${c.name}”?\n\nYour games stay installed.`))
                        remove(c.id);
                    }}
                  >
                    ×
                  </button>
                </>
              )}
            </div>
          ))}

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

          <button className="rescan" onClick={rescan} disabled={loading}>
            {loading ? 'Scanning…' : 'Rescan library'}
          </button>
        </nav>

        <main className="main">
          <div className="toolbar">
            <input
              className="search"
              type="search"
              placeholder="Search your library"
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
                ? 'Nothing on this shelf yet — drag games onto it, or right-click a game to add it.'
                : games.length === 0
                  ? 'No games found. If that’s wrong, the launcher you use may not be supported yet.'
                  : `Nothing matches “${query}”.`}
            </p>
          ) : (
            <div className="grid">
              {visible.map((g) => (
                <GameTile
                  key={g.id}
                  game={g}
                  onLaunch={(game) => window.shelf.launch(game)}
                  onContextMenu={(game, x, y) => setMenu({ game, x, y })}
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
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  );
}
