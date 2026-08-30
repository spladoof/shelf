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

export const CUSTOM = 'custom';

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function normalizeHex(value) {
  const match = HEX.exec(String(value ?? '').trim());
  if (!match) return null;
  const digits = match[1];
  const full = digits.length === 3 ? [...digits].map((d) => d + d).join('') : digits;
  return `#${full.toLowerCase()}`;
}

const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// The shelf is lit by two washes. With a preset those are chosen by hand; for
// a custom colour the second is derived by rotating the hue, which keeps the
// background feeling lit rather than flat without asking for a second pick.
function rotateHue(rgb, degrees) {
  const [r, g, b] = rgb.map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  h = (h * 60 + degrees + 360) % 360;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));

  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const table = [
    [c, x, 0],
    [x, c, 0],
    [0, c, x],
    [0, x, c],
    [x, 0, c],
    [c, 0, x],
  ];
  return table[Math.floor(h / 60) % 6].map((v) => Math.round((v + m) * 255));
}

function customTheme(hex) {
  const rgb = toRgb(hex);
  return {
    label: 'Custom',
    accent: hex,
    washA: rgb.join(' '),
    washB: rotateHue(rgb, 45).join(' '),
  };
}

export const DEFAULTS = {
  theme: 'indigo',
  font: 'system',
  tileSize: 'medium',
  tileBorders: true,
  closeOnLaunch: false,
  startOnBoot: true,
  startMinimized: true,
  background: null,
  backgroundDim: 0.55,
};

/**
 * Turn stored settings into the custom properties the stylesheet reads.
 * Unknown values fall back to defaults rather than producing an unstyled app,
 * which matters because this file is user-editable JSON on disk.
 */
export function appearanceVars(settings = {}) {
  const custom = settings.theme === CUSTOM ? normalizeHex(settings.customColor) : null;
  const theme = custom ? customTheme(custom) : (THEMES[settings.theme] ?? THEMES[DEFAULTS.theme]);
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
