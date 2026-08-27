import { useState } from 'react';

const SOURCE_LABEL = {
  steam: 'Steam',
  epic: 'Epic',
  xbox: 'Xbox',
  ubisoft: 'Ubisoft',
  riot: 'Riot',
  rockstar: 'Rockstar',
  roblox: 'Roblox',
};

// Only Steam publishes cover art we can fetch. Everything else gets a tile
// built from its own name, which should read as designed rather than broken:
// a stable hue per title, so a game always looks the same on the shelf.
function hue(name) {
  let h = 0;
  for (let i = 0; i < name.length; i += 1) h = (h * 31 + name.charCodeAt(i)) % 360;
  return h;
}

// "Minecraft for Windows" should read MW, not MF.
const SKIP_WORD = /^(for|of|the|and|a|an|to|in|on|at|with)$/i;

function initials(name) {
  const words = name.replace(/[^\w\s]/g, ' ').split(/\s+/).filter(Boolean);
  const meaningful = words.filter((w) => !SKIP_WORD.test(w));
  const useful = meaningful.length ? meaningful : words;
  if (useful.length === 1) return useful[0].slice(0, 2).toUpperCase();
  return useful.slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

export default function GameTile({ game, onLaunch, onContextMenu, hidden = false }) {
  const [artFailed, setArtFailed] = useState(false);
  const showArt = game.cover && !artFailed;
  const h = hue(game.name);

  return (
    <button
      className={`tile ${hidden ? 'is-hidden' : ''}`}
      onClick={() => onLaunch(game)}
      onContextMenu={(e) => {
        e.preventDefault();
        onContextMenu(game, e.clientX, e.clientY);
      }}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/shelf-game-id', game.id);
        e.dataTransfer.effectAllowed = 'copy';
      }}
      style={{ '--tile-hue': h }}
      title={hidden ? `Restore ${game.name}` : `Play ${game.name}`}
    >
      <div className="tile-art">
        {showArt ? (
          <img src={game.cover} alt="" loading="lazy" onError={() => setArtFailed(true)} />
        ) : (
          <div className="tile-fallback">
            {game.icon ? (
              <img className="tile-icon" src={game.icon} alt="" loading="lazy" />
            ) : (
              <span className="tile-initials">{initials(game.name)}</span>
            )}
            <span className="tile-fallback-name">{game.name}</span>
          </div>
        )}

        <div className="tile-overlay">
          {hidden ? (
            <span className="tile-restore">Restore</span>
          ) : (
            <svg className="tile-play" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8 5.14v13.72L19 12 8 5.14z" fill="currentColor" />
            </svg>
          )}
        </div>

        <span className={`tile-source src-${game.source}`}>{SOURCE_LABEL[game.source]}</span>
      </div>

      <span className="tile-name">{game.name}</span>
    </button>
  );
}
