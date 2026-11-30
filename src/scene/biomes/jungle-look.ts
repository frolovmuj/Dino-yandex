import type { BiomeLook } from './types.ts';

export const JUNGLE_LOOK: BiomeLook & Readonly<{
  bankColors: readonly string[];
  treeSpacing: number;
  lianaSpacing: number;
  lilySpacing: number;
}> = {
  exposure: 1.22, contrast: 1.06, saturation: 16,
  fireEmission: { 'fire orange glow': 1.25, 'fire golden core': 1.8, 'fire hot center': 2.8 },
  skyIntensity: 0.62, sunIntensity: 1.16,
  skyColor: '#c2e3f2', groundColor: '#81976e', sunColor: '#ffe7b4',
  fogColor: '#b4ccaa', fogStart: 52, fogEnd: 132,
  bloomThreshold: 1.15, bloomWeight: 0.07, bloomKernel: 48, bloomScale: 0.5,
  shadowBias: 0.003, shadowNormalBias: 0.035, shadowDarkness: 0.16,
  waterShallow: '#9de8ce', waterMid: '#48bea9', waterDeep: '#24958c', waterDepth: 8,
  waterVariation: 0.08, waterFlow: 1.15, waterStreaks: 0.08, foamColor: '#e5f7e9', foamStrength: 0.7,
  bankColors: ['#426f43', '#4e8547', '#36733f', '#60934b', '#2e673c', '#7ba454'],
  treeSpacing: 12, lianaSpacing: 13, lilySpacing: 6,
};
