export type PipPalette = 'hunter' | 'sage' | 'oxblood' | 'brass' | 'midnight' | 'walnut';

export interface PipPaletteTokens {
  name: string;
  body: string;
  dark: string;
  highlight: string;
  segment: string;
  brass: string;
  accent: string;
  cheek: string;
}

export const PIP_PALETTES: Record<PipPalette, PipPaletteTokens> = {
  hunter: {
    name: 'B&N Hunter Green',
    body: '#1F5C48',
    dark: '#153F31',
    highlight: '#2E7D63',
    segment: '#E9E2CE',
    brass: '#D4A54F',
    accent: '#8E3232',
    cheek: '#E69B8F',
  },
  sage: {
    name: 'Botanical Sage',
    body: '#3F7657',
    dark: '#2B563E',
    highlight: '#569471',
    segment: '#EFE9D9',
    brass: '#D9A74A',
    accent: '#7D2E2E',
    cheek: '#EAA092',
  },
  oxblood: {
    name: 'Oxblood Cloth',
    body: '#843232',
    dark: '#5E2020',
    highlight: '#A34747',
    segment: '#F1E6D6',
    brass: '#DBA94F',
    accent: '#1F5C48',
    cheek: '#F2A29B',
  },
  brass: {
    name: 'Antique Brass',
    body: '#B58134',
    dark: '#8A5E1E',
    highlight: '#CF9B4E',
    segment: '#F6EEDC',
    brass: '#F3D27A',
    accent: '#1F5C48',
    cheek: '#EC9D88',
  },
  midnight: {
    name: 'Midnight Study',
    body: '#283E52',
    dark: '#1A2A38',
    highlight: '#3B5873',
    segment: '#EAE3D7',
    brass: '#D9A74A',
    accent: '#943232',
    cheek: '#E89B9B',
  },
  walnut: {
    name: 'Mahogany Walnut',
    body: '#66412C',
    dark: '#472B1B',
    highlight: '#82563C',
    segment: '#F0E6D6',
    brass: '#DBA94F',
    accent: '#1F5C48',
    cheek: '#E89B8C',
  },
};

function parseHexToRgb(hex: string): [number, number, number] | null {
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    return [r, g, b];
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned) || /^[0-9a-fA-F]{8}$/.test(cleaned)) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    return [r, g, b];
  }
  return null;
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function mixChannel(a: number, b: number, weight: number): number {
  return a + (b - a) * weight;
}

/**
 * Resolve library palette tokens, deriving smooth shadow and highlight shades
 * whenever a valid custom shelf accent hex is supplied.
 */
export function resolvePipPaletteTokens(
  palette: PipPalette = 'hunter',
  customColor?: string
): PipPaletteTokens {
  const base = PIP_PALETTES[palette] ?? PIP_PALETTES.hunter;
  if (!customColor) return base;

  const rgb = parseHexToRgb(customColor);
  if (!rgb) return base;

  const [r, g, b] = rgb;
  return {
    ...base,
    name: 'Custom Accent',
    body: rgbToHex(r, g, b),
    dark: rgbToHex(mixChannel(r, 0, 0.32), mixChannel(g, 0, 0.32), mixChannel(b, 0, 0.32)),
    highlight: rgbToHex(
      mixChannel(r, 255, 0.2),
      mixChannel(g, 255, 0.2),
      mixChannel(b, 255, 0.2)
    ),
  };
}
