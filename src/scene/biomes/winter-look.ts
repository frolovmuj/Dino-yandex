import type { BiomeLook } from './types.ts';

export const WINTER_LOOK: BiomeLook & Readonly<{
  treeSpacing: number;
  groveDensity: number;
  snowColors: readonly string[];
}> = {
  exposure: 1.02, contrast: 1.18, saturation: 20,
  fireEmission: { 'fire orange glow': 1.15, 'fire golden core': 1.65, 'fire hot center': 2.5 },
  skyIntensity: 0.72, sunIntensity: 0.76,
  skyColor: '#c7d9ee', groundColor: '#52677d', sunColor: '#bed5f2',
  fogColor: '#a9bfd7', fogStart: 44, fogEnd: 116,
  bloomThreshold: 1.16, bloomWeight: 0.1, bloomKernel: 44, bloomScale: 0.5,
  shadowBias: 0.003, shadowNormalBias: 0.035, shadowDarkness: 0.58,
  waterShallow: '#63879b', waterMid: '#244b62', waterDeep: '#102b42', waterDepth: 9,
  waterVariation: 0.13, waterFlow: 1.08, waterStreaks: 0.11, foamColor: '#d9e8f3', foamStrength: 0.66,
  treeSpacing: 22, groveDensity: 1,
  snowColors: ['#e6f0f6', '#d6e5ef', '#c3d6e3', '#849caf', '#a9bdca'],
};
