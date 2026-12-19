/**
 * Colours of the parts kit. Each entry has a light and dark shade for the
 * gradient and a deep outline colour, so every part gets the same soft,
 * outlined, toy-like finish (REQUIREMENTS §5 art direction).
 */
export type Swatch = { light: string; base: string; dark: string; outline: string };

export const SWATCHES: Record<string, Swatch> = {
  wood: { light: '#f6c98a', base: '#e3a35b', dark: '#c27d3a', outline: '#6b3f1c' },
  metal: { light: '#eef3fa', base: '#b9c6d8', dark: '#8797ae', outline: '#3c4a5e' },
  rubber: { light: '#5d6170', base: '#3d404c', dark: '#272932', outline: '#15161b' },
  red: { light: '#ff8f7a', base: '#f2554a', dark: '#c73832', outline: '#6e1a1d' },
  blue: { light: '#8fd0ff', base: '#4aa3f0', dark: '#2a78c7', outline: '#173f6e' },
  green: { light: '#9cf0a4', base: '#4fcf6b', dark: '#2ea34c', outline: '#145a29' },
  yellow: { light: '#fff0a0', base: '#ffd24a', dark: '#f0a92a', outline: '#7a4a0c' },
  purple: { light: '#d3b2ff', base: '#a074f0', dark: '#7448c7', outline: '#3a1f6e' },
};

export const SCENE = {
  skyTop: '#9fd8f0',
  skyBottom: '#e9f7fb',
  hill: '#bfe6c4',
  hillFar: '#d6efd9',
  ground: '#7cc96b',
  groundDark: '#4f9e48',
  soil: '#c98f5a',
  soilDark: '#8a5a32',
  outline: '#2f4f2a',
  shadow: 'rgba(30, 50, 70, 0.22)',
  select: '#ffffff',
};

export function swatch(name: string): Swatch {
  return SWATCHES[name] ?? SWATCHES['red']!;
}
