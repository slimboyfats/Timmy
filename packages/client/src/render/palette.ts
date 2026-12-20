/**
 * Colours of the parts kit and the scene. Each swatch has a highlight, three
 * body shades for the gradient, a rim (bounced light near the bottom edge)
 * and a deep outline, so every part gets the same soft, glossy, outlined,
 * toy-like finish (REQUIREMENTS §5 art direction).
 */
export type Swatch = {
  shine: string;
  light: string;
  base: string;
  dark: string;
  rim: string;
  outline: string;
};

export const SWATCHES: Record<string, Swatch> = {
  wood: { shine: '#ffe7bf', light: '#f7c785', base: '#e29a4f', dark: '#b8692c', rim: '#f0b06a', outline: '#5a2f12' },
  metal: { shine: '#ffffff', light: '#e9eff7', base: '#b3c1d4', dark: '#7a8ba3', rim: '#d5e0ee', outline: '#2c3a4f' },
  rubber: { shine: '#9aa0b4', light: '#5d6274', base: '#3d4150', dark: '#25272f', rim: '#5a5f72', outline: '#121318' },
  red: { shine: '#ffe2d9', light: '#ff8a72', base: '#f4473e', dark: '#b8222a', rim: '#ff7a6a', outline: '#5c0f16' },
  blue: { shine: '#e0f4ff', light: '#7fcbff', base: '#3796f0', dark: '#1d5fb8', rim: '#6db8ff', outline: '#0f2f63' },
  green: { shine: '#eaffd8', light: '#9df07a', base: '#4cc94a', dark: '#24912f', rim: '#86e070', outline: '#0e4a1b' },
  yellow: { shine: '#fffbe0', light: '#ffe680', base: '#ffc531', dark: '#e48d12', rim: '#ffd968', outline: '#6a3a06' },
  purple: { shine: '#f2e6ff', light: '#c9a2ff', base: '#9a66f0', dark: '#6435c0', rim: '#b98cff', outline: '#2e145f' },
};

export const SCENE = {
  skyTop: '#4fb6ec',
  skyMid: '#8fd6f6',
  skyBottom: '#e6f8ff',
  sunGlow: 'rgba(255, 246, 196, 0.85)',
  mountain: '#c4e5f4',
  mountainShade: '#a6d2e8',
  hillFar: '#a8e2a0',
  hillFarShade: '#8fd08c',
  hillMid: '#7fd06e',
  hillMidShade: '#62b955',
  hillNear: '#5cbf4f',
  hillOutline: 'rgba(30, 90, 40, 0.35)',
  treeTrunk: '#8a5a32',
  treeLeaf: '#3fae4a',
  treeLeafLight: '#6fd45e',
  grass: '#6fd04e',
  grassLight: '#a6f07a',
  grassDark: '#3d9b35',
  soil: '#c98a52',
  soilMid: '#a96a3a',
  soilDark: '#7d4a26',
  stone: '#e2c9a6',
  outline: '#2a4a22',
  shadow: 'rgba(25, 45, 70, 0.28)',
  select: '#ffffff',
  selectGlow: 'rgba(255, 225, 90, 0.95)',
};

export function swatch(name: string): Swatch {
  return SWATCHES[name] ?? SWATCHES['red']!;
}
