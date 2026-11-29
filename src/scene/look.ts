export type QualitySettings = Readonly<{
  renderScaleCap: number; shadowMapSize: number; samples: number; bloom: boolean; detailDensity: number;
}>;

export const QUALITY: Readonly<Record<'low' | 'medium' | 'high', QualitySettings>> = {
  low: { renderScaleCap: 1, shadowMapSize: 1024, samples: 2, bloom: false, detailDensity: 0.45 },
  medium: { renderScaleCap: 1.5, shadowMapSize: 1024, samples: 4, bloom: true, detailDensity: 0.7 },
  high: { renderScaleCap: 2, shadowMapSize: 2048, samples: 4, bloom: true, detailDensity: 1 },
};

export function qualitySettings(search: string): QualitySettings {
  const name = new URLSearchParams(search).get('quality');
  return name === 'low' || name === 'medium' || name === 'high' ? QUALITY[name] : QUALITY.high;
}
