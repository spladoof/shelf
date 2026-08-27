import { useEffect } from 'react';
import { DEFAULTS, FONTS, THEMES, TILE_SIZES } from './appearance.js';

export default function Settings({ settings, setSetting, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const value = (key) => settings[key] ?? DEFAULTS[key];

  async function chooseBackground() {
    const url = await window.shelf.pickBackground();
    if (url) setSetting('background', url);
  }

  return (
    <div className="sheet-backdrop" onMouseDown={onClose}>
      <aside className="sheet" onMouseDown={(e) => e.stopPropagation()}>
        <header className="sheet-head">
          <h2>Appearance</h2>
          <button className="sheet-close" onClick={onClose} title="Close">
            ×
          </button>
        </header>

        <section className="setting">
          <h3>Colour</h3>
          <div className="themes">
            {Object.entries(THEMES).map(([key, theme]) => (
              <button
                key={key}
                className={`theme ${value('theme') === key ? 'active' : ''}`}
                onClick={() => setSetting('theme', key)}
              >
                {/* Preview both theme colours rather than the accent alone -
                    the wash is most of what you actually see on the shelf. */}
                <span
                  className="theme-chip"
                  style={{
                    background: `linear-gradient(135deg, ${theme.accent}, rgb(${theme.washB} / 0.75))`,
                  }}
                />
                <span className="theme-name">{theme.label}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="setting">
          <h3>Font</h3>
          <div className="chips">
            {Object.entries(FONTS).map(([key, font]) => (
              <button
                key={key}
                className={`chip ${value('font') === key ? 'active' : ''}`}
                style={{ fontFamily: font.stack }}
                onClick={() => setSetting('font', key)}
              >
                {font.label}
              </button>
            ))}
          </div>
        </section>

        <section className="setting">
          <h3>Tile size</h3>
          <div className="chips">
            {Object.entries(TILE_SIZES).map(([key, size]) => (
              <button
                key={key}
                className={`chip ${value('tileSize') === key ? 'active' : ''}`}
                onClick={() => setSetting('tileSize', key)}
              >
                {size.label}
              </button>
            ))}
          </div>
        </section>

        <section className="setting">
          <h3>Background</h3>
          <div className="chips">
            <button className="chip" onClick={chooseBackground}>
              Choose image…
            </button>
            {value('background') && (
              <button className="chip" onClick={() => setSetting('background', null)}>
                Remove
              </button>
            )}
          </div>

          {value('background') && (
            <label className="slider">
              <span>Darken</span>
              <input
                type="range"
                min="0"
                max="0.9"
                step="0.05"
                value={value('backgroundDim')}
                onChange={(e) => setSetting('backgroundDim', Number(e.target.value))}
              />
              <span className="slider-value">{Math.round(value('backgroundDim') * 100)}%</span>
            </label>
          )}
          {/* A bright photo behind pale text is unreadable, so the dim control
              appears with the background rather than being buried elsewhere. */}
          <p className="setting-note">
            Images are copied into Shelf, so moving or deleting the original won’t break it.
          </p>
        </section>
      </aside>
    </div>
  );
}
