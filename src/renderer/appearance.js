// Accent drives the focus ring, active states and drop targets; the two wash
// colours are the soft gradient behind the whole shelf.
export const THEMES = {
  indigo: { label: 'Indigo', accent: '#6d8bff', washA: '109 139 255', washB: '255 70 85' },
  blue: { label: 'Blue', accent: '#3aa0ff', washA: '58 160 255', washB: '0 210 255' },
  teal: { label: 'Teal', accent: '#2fd4c0', washA: '47 212 192', washB: '58 160 255' },
  green: { label: 'Green', accent: '#54c46a', washA: '84 196 106', washB: '212 200 60' },
  amber: { label: 'Amber', accent: '#f5a623', washA: '245 166 35', washB: '255 92 60' },
  red: { label: 'Red', accent: '#ff4655', washA: '255 70 85', washB: '255 140 60' },
  pink: { label: 'Pink', accent: '#ff5fa8', washA: '255 95 168', washB: '150 90 255' },
  purple: { label: 'Purple', accent: '#a06bff', washA: '160 107 255', washB: '80 120 255' },
  slate: { label: 'Slate', accent: '#8b93a8', washA: '139 147 168', washB: '110 120 140' },
};

// Restricted to faces that ship with Windows, so a chosen font never silently
// falls back to something else on another machine.
export const FONTS = {
  system: {
    label: 'System',
    stack: "'Segoe UI Variable Display', 'Segoe UI', system-ui, sans-serif",
  },
  rounded: {
    label: 'Rounded',
    stack: "'Segoe UI Variable Display', 'Nunito', 'Trebuchet MS', sans-serif",
  },
  serif: { label: 'Serif', stack: "Georgia, Cambria, 'Times New Roman', serif" },
  mono: { label: 'Mono', stack: "'Cascadia Code', Consolas, 'Courier New', monospace" },
  condensed: {
    label: 'Condensed',
    stack: "Bahnschrift, 'Franklin Gothic Medium', 'Arial Narrow', sans-serif",
  },
};

export const TILE_SIZES = {
  small: { label: 'Small', min: 128 },
  medium: { label: 'Medium', min: 168 },
  large: { label: 'Large', min: 220 },
};

export const DEFAULTS = {
  theme: 'indigo',
  font: 'system',
  tileSize: 'medium',
  tileBorders: true,
  closeOnLaunch: false,
  background: null,
  backgroundDim: 0.55,
};

/**
 * Turn stored settings into the custom properties the stylesheet reads.
 * Unknown values fall back to defaults rather than producing an unstyled app,
 * which matters because this file is user-editable JSON on disk.
 */
export function appearanceVars(settings = {}) {
  const theme = THEMES[settings.theme] ?? THEMES[DEFAULTS.theme];
  const font = FONTS[settings.font] ?? FONTS[DEFAULTS.font];
  const tile = TILE_SIZES[settings.tileSize] ?? TILE_SIZES[DEFAULTS.tileSize];
  const dim = typeof settings.backgroundDim === 'number' ? settings.backgroundDim : DEFAULTS.backgroundDim;

  return {
    '--accent': theme.accent,
    '--wash-a': theme.washA,
    '--wash-b': theme.washB,
    '--font': font.stack,
    '--tile-min': `${tile.min}px`,
    '--tile-border-width': settings.tileBorders === false ? '0px' : '3px',
    '--bg-image': settings.background ? `url("${settings.background}")` : 'none',
    '--bg-dim': String(dim),
  };
}
