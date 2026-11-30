import type { BiomeLook } from './types.ts';

export const WINTER_LOOK: BiomeLook & Readonly<{
  treeSpacing: number;
  groveDensity: number;
  snowColors: readonly string[];
}> = {
  exposure: 1.22, contrast: 1.04, saturation: 8,
  fireEmission: { 'fire orange glow': 1.15, 'fire golden core': 1.65, 'fire hot center': 2.5 },
  skyIntensity: 0.68, sunIntensity: 1.05,
  skyColor: '#bdd9fa', groundColor: '#9eb9d0', sunColor: '#fff0d4',
  fogColor: '#cedee7', fogStart: 56, fogEnd: 140,
  bloomThreshold: 1.2, bloomWeight: 0.05, bloomKernel: 44, bloomScale: 0.5,
  shadowBias: 0.003, shadowNormalBias: 0.035, shadowDarkness: 0.12,
  waterShallow: '#b8e9eb', waterMid: '#64b8cb', waterDeep: '#3889aa', waterDepth: 9,
  waterVariation: 0.08, waterFlow: 1.08, waterStreaks: 0.07, foamColor: '#edf7fc', foamStrength: 0.66,
  treeSpacing: 22, groveDensity: 1,
  snowColors: ['#e6f0f6', '#d6e5ef', '#c3d6e3', '#849caf', '#a9bdca'],
};
