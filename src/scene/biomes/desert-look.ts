import type { BiomeLook } from './types.ts';

export const DESERT_LOOK: BiomeLook & Readonly<{
  strata: readonly string[]; aoStrength: number; rimLight: number;
  plateauColors: readonly string[]; outcropColors: readonly string[];
  rockColors: readonly string[]; rockMoss: string;
  reedDensity: number; lilyDensity: number; groveSpacing: number; grassDensity: number;
  pebbleDensity: number; driftwoodSpacing: number; mesaDistance: number;
}> = {
  exposure: 1.28, contrast: 1.04, saturation: 16, fireEmission: { 'fire orange glow': 1.35, 'fire golden core': 1.9, 'fire hot center': 3 },
  skyIntensity: 0.7, sunIntensity: 1.1, skyColor: '#bfdcff', groundColor: '#b8977a', sunColor: '#ffe5b5', fogColor: '#f3cfa8', fogStart: 52, fogEnd: 132,
  bloomThreshold: 1.15, bloomWeight: 0.08, bloomKernel: 48, bloomScale: 0.5,
  shadowBias: 0.003, shadowNormalBias: 0.035, shadowDarkness: 0.15,
  strata: ['#efbb7c', '#b9d06b', '#bedb85', '#d98a6b', '#eab596', '#e8b08a', '#cc7556', '#e3a283', '#ecb893', '#bd6a50', '#d99375', '#f0c49e'],
  aoStrength: 0.18, rimLight: 0.05, plateauColors: ['#ecb893', '#e3a47e', '#f2c7a3'], outcropColors: ['#c77e60', '#e6b18d', '#b86c53', '#d39170', '#dca482'],
  rockColors: ['#8fa8b4', '#7896a8', '#9aabb7'], rockMoss: '#98b96a',
  waterShallow: '#8cece0', waterMid: '#42d3dc', waterDeep: '#2aafc6', waterDepth: 9, waterVariation: 0.08, waterFlow: 1.3, waterStreaks: 0.08, foamColor: '#ecfcf4', foamStrength: 0.78,
  reedDensity: 1.2, lilyDensity: 0.35, groveSpacing: 14, grassDensity: 0.9, pebbleDensity: 0.65, driftwoodSpacing: 25, mesaDistance: 26,
};
