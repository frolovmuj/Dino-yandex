import type { BiomeLook } from './types.ts';

export const JUNGLE_LOOK: BiomeLook & Readonly<{
  bankColors: readonly string[];
  treeSpacing: number;
  lianaSpacing: number;
  lilySpacing: number;
}> = {
  exposure: 1.08, contrast: 1.13, saturation: 34,
  fireEmission: { 'fire orange glow': 1.25, 'fire golden core': 1.8, 'fire hot center': 2.8 },
  skyIntensity: 0.78, sunIntensity: 0.82,
  skyColor: '#d7f3e1', groundColor: '#55834d', sunColor: '#f1d99b',
  fogColor: '#79ae81', fogStart: 42, fogEnd: 112,
  bloomThreshold: 1.08, bloomWeight: 0.12, bloomKernel: 48, bloomScale: 0.5,
  shadowBias: 0.003, shadowNormalBias: 0.035, shadowDarkness: 0.52,
  waterShallow: '#72d4a2', waterMid: '#239d78', waterDeep: '#12644f', waterDepth: 8,
  waterVariation: 0.12, waterFlow: 1.15, waterStreaks: 0.14, foamColor: '#d6f2d9', foamStrength: 0.7,
  bankColors: ['#426f43', '#4e8547', '#36733f', '#60934b', '#2e673c', '#7ba454'],
  treeSpacing: 17, lianaSpacing: 13, lilySpacing: 8,
};
