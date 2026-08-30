import { useEffect, useState } from 'react';
import { CUSTOM, DEFAULTS, FONTS, THEMES, TILE_SIZES, normalizeHex } from './appearance.js';

export default function Settings({ settings, setSetting, onClose }) {
  const value = (key) => settings[key] ?? DEFAULTS[key];
  const customColor = normalizeHex(settings.customColor) ?? '#6d8bff';

  // Typing a hex passes through states that aren't a colour yet ("#6d8"), so
  // the field keeps its own draft and only commits once it parses.
  const [hexDraft, setHexDraft] = useState(customColor);
  const [url, setUrl] = useState('');
  const [urlError, setUrlError] = useState(null);
  const [fetching, setFetching] = useState(false);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function pickColor(hex) {
    const clean = normalizeHex(hex);
    if (!clean) return;
    setSetting('customColor', clean);
    setSetting('theme', CUSTOM);
  }

  function typeHex(next) {
    setHexDraft(next);
    if (normalizeHex(next)) pickColor(next);
  }

  async function chooseBackground() {
    const picked = await window.shelf.pickBackground();
    if (picked) {
      setSetting('background', picked);
      setUrlError(null);
    }
  }

  async function backgroundFromUrl() {
    if (!url.trim()) return;
    setFetching(true);
    setUrlError(null);
    try {
      const result = await window.shelf.backgroundFromUrl(url);
      if (result?.error) setUrlError(result.error);
      else if (result?.url) {
        setSetting('background', result.url);
        setUrl('');
      }
    } finally {
      setFetching(false);
    }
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
          <h3>Color</h3>
          <div className="themes">
            {Object.entries(THEMES).map(([key, theme]) => (
              <button
                key={key}
                className={`theme ${value('theme') === key ? 'active' : ''}`}
                onClick={() => setSetting('theme', key)}
                title={theme.label}
              >
                <span className="swatch" style={{ background: theme.accent }} />
                <span className="theme-name">{theme.label}</span>
              </button>
            ))}

            <button
              className={`theme ${value('theme') === CUSTOM ? 'active' : ''}`}
              onClick={() => setSetting('theme', CUSTOM)}
              title="Custom"
            >
              <span className="swatch" style={{ background: customColor }} />
              <span className="theme-name">Custom</span>
            </button>
          </div>

          <div className="custom-color">
            <input
              type="color"
              value={customColor}
              onChange={(e) => {
                setHexDraft(e.target.value);
                pickColor(e.target.value);
              }}
              title="Pick a color"
            />
            <input
              className="field"
              value={hexDraft}
              onChange={(e) => typeHex(e.target.value)}
              onBlur={() => setHexDraft(customColor)}
              placeholder="#6d8bff"
              spellCheck="false"
            />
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
          <h3>Tiles</h3>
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

          <label className="toggle">
            <input
              type="checkbox"
              checked={value('tileBorders') !== false}
              onChange={(e) => setSetting('tileBorders', e.target.checked)}
            />
            <span>Colored borders</span>
          </label>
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

          <div className="url-row">
            <input
              className="field"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && backgroundFromUrl()}
              placeholder="…or paste an image address"
              spellCheck="false"
            />
            <button className="chip" onClick={backgroundFromUrl} disabled={fetching}>
              {fetching ? '…' : 'Use'}
            </button>
          </div>
          {urlError && <p className="field-error">{urlError}</p>}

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
            Images are copied into Shelf — moving, deleting or unpublishing the original
            won’t break it.
          </p>
        </section>

        <section className="setting">
          <h3>Startup</h3>
          <label className="toggle">
            <input
              type="checkbox"
              checked={value('startOnBoot') !== false}
              onChange={(e) => setSetting('startOnBoot', e.target.checked)}
            />
            <span>Start Shelf when Windows starts</span>
          </label>

          {value('startOnBoot') !== false && (
            <label className="toggle">
              <input
                type="checkbox"
                checked={value('startMinimized') !== false}
                onChange={(e) => setSetting('startMinimized', e.target.checked)}
              />
              <span>Start quietly in the tray</span>
            </label>
          )}
          <p className="setting-note">
            With this on, Shelf waits in the system tray instead of opening a window at
            every boot. Double-click the tray icon to open it.
          </p>
        </section>

        <section className="setting">
          <h3>Launching</h3>
          <label className="toggle">
            <input
              type="checkbox"
              checked={value('closeOnLaunch') === true}
              onChange={(e) => setSetting('closeOnLaunch', e.target.checked)}
            />
            <span>Close Shelf after launching</span>
          </label>
          <p className="setting-note">
            Applies to apps as well as games. Whatever you started keeps running — Shelf
            hands over and gets out of the way.
          </p>
        </section>
      </aside>
    </div>
  );
}
