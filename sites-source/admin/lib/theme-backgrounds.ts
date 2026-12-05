export const backgroundOptions = [
  ['', 'Theme default'], ['dither', 'Pixel dither'], ['glow', 'Soft glow'],
  ['ledger', 'Ruled ledger'], ['grid', 'Graph paper'], ['stripes', 'Counter stripes'], ['confetti', 'Confetti'],
  ['scanlines', 'Scanlines'], ['gradient', 'Color gradient'], ['solid', 'Solid color'],
] as const;

const defaults: Record<string, string> = {
  '8bit': 'dither', aero: 'glow', professional: 'gradient', profile: 'grid',
  'lost-found': 'ledger', 'sari-sari': 'stripes', fiesta: 'confetti', 'last-trip': 'scanlines',
};

function color(value: string | undefined, fallback: string) {
  return value && /^#[\da-f]{6}$/i.test(value) ? value : fallback;
}

function dither(from: string, to: string) {
  const ranks = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const bands = [1, 3, 5, 7, 9, 11, 13, 15];
  const patterns = bands.map((limit, index) => {
    const squares = ranks.map((rank, pixel) => rank < limit
      ? `<rect x="${pixel % 4 * 8}" y="${Math.floor(pixel / 4) * 8}" width="8" height="8" fill="${to}"/>`
      : '').join('');
    return `<pattern id="p${index}" width="32" height="32" patternUnits="userSpaceOnUse">${squares}</pattern>`;
  }).join('');
  const strips = bands.map((_, index) => `<rect y="${index * 12.5}%" width="100%" height="12.5%" fill="url(#p${index})"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><defs>${patterns}</defs><rect width="100%" height="100%" fill="${from}"/>${strips}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") center / 100% 100% no-repeat ${from}`;
}

export function themeBackground(theme: Record<string, string> = {}, area: 'page' | 'loading' | 'hero' = 'page') {
  const arcade = theme.layout === '8bit';
  const loading = area === 'loading';
  const base = color(loading ? theme['loading-background'] || theme.background : theme.background, arcade ? '#dcd4f5' : '#e9f0ec');
  const end = color(arcade ? theme['rack-tone'] : theme.surface, arcade ? '#f5beda' : '#ffffff');
  const accent = color(theme.accent, arcade ? '#51436c' : '#366765');
  const pattern = area === 'hero' ? 'dither' :
    (loading ? theme['loading-pattern'] : theme['background-pattern']) || defaults[theme.layout || 'aero'] || 'glow';
  const tint = `color-mix(in srgb, ${accent} 21%, transparent)`;
  const gradient = `linear-gradient(165deg, ${base}, ${end})`;
  switch (pattern) {
    case 'solid': return base;
    case 'dither': return dither(area === 'hero' ? color(theme.sky, base) : base, end);
    case 'ledger': return `linear-gradient(90deg, transparent 0 34px, #ad545b55 34px 36px, transparent 36px), repeating-linear-gradient(0deg, #5d77932d 0 1px, transparent 1px 26px), ${gradient}`;
    case 'grid': return `linear-gradient(${tint} 1px, transparent 1px) 0 0 / 20px 20px, linear-gradient(90deg, ${tint} 1px, transparent 1px) 0 0 / 20px 20px, ${gradient}`;
    case 'stripes': return `repeating-linear-gradient(90deg, ${tint} 0 13px, transparent 13px 27px), ${gradient}`;
    case 'scanlines': return `repeating-linear-gradient(0deg, ${tint} 0 1px, transparent 1px 9px), ${gradient}`;
    case 'confetti': return `radial-gradient(circle, ${tint} 0 2px, transparent 3px) 0 0 / 24px 24px, radial-gradient(circle, ${tint} 0 1px, transparent 2px) 12px 12px / 24px 24px, ${gradient}`;
    case 'gradient': return gradient;
    default: return `radial-gradient(ellipse at 18% 12%, #ffffff9c, transparent 58%), ${gradient}`;
  }
}
