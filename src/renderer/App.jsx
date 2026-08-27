import { useEffect, useMemo, useState } from 'react';
import GameTile from './GameTile.jsx';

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

export default function App() {
  const [games, setGames] = useState([]);
  const [errors, setErrors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [source, setSource] = useState('all');
  const [sort, setSort] = useState('name');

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

  const counts = useMemo(() => {
    const c = {};
    for (const g of games) c[g.source] = (c[g.source] ?? 0) + 1;
    return c;
  }, [games]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return games
      .filter((g) => (source === 'all' || g.source === source) && (!q || g.name.toLowerCase().includes(q)))
      .sort(SORTS[sort].compare);
  }, [games, query, source, sort]);

  const sources = SOURCE_ORDER.filter((s) => counts[s]);

  return (
    <div className="app">
      <header className="titlebar">
        <span className="wordmark">Shelf</span>
      </header>

      <div className="body">
        <nav className="rail">
          <button
            className={`rail-item ${source === 'all' ? 'active' : ''}`}
            onClick={() => setSource('all')}
          >
            <span>All games</span>
            <span className="rail-count">{games.length}</span>
          </button>

          <div className="rail-heading">Sources</div>
          {sources.map((s) => (
            <button
              key={s}
              className={`rail-item ${source === s ? 'active' : ''}`}
              onClick={() => setSource(s)}
            >
              <span className={`dot src-${s}`} />
              <span>{SOURCE_LABEL[s]}</span>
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
              {games.length === 0
                ? 'No games found. If that’s wrong, the launcher you use may not be supported yet.'
                : `Nothing matches “${query}”.`}
            </p>
          ) : (
            <div className="grid">
              {visible.map((g) => (
                <GameTile key={g.id} game={g} onLaunch={(game) => window.shelf.launch(game)} />
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
