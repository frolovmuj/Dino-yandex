// Art direction lives here; quality changes GPU cost, never course geometry.
export const LOOK = {
  exposure: 1.2,
  contrast: 1.12,
  saturation: 28,
  fireEmission: { 'fire orange glow': 1.35, 'fire golden core': 1.9, 'fire hot center': 3 },
  skyIntensity: 0.85,
  sunIntensity: 0.9,
  skyColor: '#e3ecff',
  groundColor: '#f2cfae',
  sunColor: '#ffd9a3',
  fogColor: '#f0c49e',
  fogStart: 45,
  fogEnd: 100,
  bloomThreshold: 1.05,
  bloomWeight: 0.16,
  bloomKernel: 48,
  bloomScale: 0.5,
  shadowBias: 0.003,
  shadowNormalBias: 0.035,
  shadowDarkness: 0.45,
  strata: ['#efbb7c', '#b9d06b', '#bedb85', '#d98a6b', '#eab596', '#e8b08a', '#cc7556', '#e3a283', '#ecb893', '#bd6a50', '#d99375', '#f0c49e'],
  aoStrength: 0.18,
  rimLight: 0.05,
  plateauColors: ['#ecb893', '#e3a47e', '#f2c7a3'],
  outcropColors: ['#c77e60', '#e6b18d', '#b86c53', '#d39170', '#dca482'],
  rockColors: ['#8fa8b4', '#7896a8', '#9aabb7'],
  rockMoss: '#98b96a',
  waterShallow: '#a3e8cc',
  waterMid: '#3dbdc4',
  waterDeep: '#147a99',
  waterDepth: 7,
  waterVariation: 0.1,
  waterFlow: 1.3,
  waterStreaks: 0.16,
  foamColor: '#e3f5e9',
  foamStrength: 0.78,
  reedDensity: 1.2,
  lilyDensity: 0.35,
  groveSpacing: 14,
  grassDensity: 0.9,
  pebbleDensity: 0.65,
  driftwoodSpacing: 25,
  mesaDistance: 26,
} as const;

export const QUALITY = {
  low: { renderScaleCap: 1, shadowMapSize: 1024, samples: 2, bloom: false, detailDensity: 0.45 },
  medium: { renderScaleCap: 1.5, shadowMapSize: 1024, samples: 4, bloom: true, detailDensity: 0.7 },
  high: { renderScaleCap: 2, shadowMapSize: 2048, samples: 4, bloom: true, detailDensity: 1 },
} as const;

export function qualitySettings(search: string) {
  const name = new URLSearchParams(search).get('quality');
  return name === 'low' || name === 'medium' || name === 'high' ? QUALITY[name] : QUALITY.high;
}
