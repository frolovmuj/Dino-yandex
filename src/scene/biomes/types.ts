import type { Scene } from '@babylonjs/core/scene.js';
import type { CourseRuntime, BiomeId } from '../../levels/types.ts';
import type { QualitySettings } from '../look.ts';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';

export type BiomeLook = Readonly<{
  exposure: number; contrast: number; saturation: number;
  fireEmission: Readonly<Record<string, number>>;
  skyIntensity: number; sunIntensity: number;
  skyColor: string; groundColor: string; sunColor: string;
  fogColor: string; fogStart: number; fogEnd: number;
  bloomThreshold: number; bloomWeight: number; bloomKernel: number; bloomScale: number;
  shadowBias: number; shadowNormalBias: number; shadowDarkness: number;
  waterShallow: string; waterMid: string; waterDeep: string; waterDepth: number;
  waterVariation: number; waterFlow: number; waterStreaks: number; foamColor: string; foamStrength: number;
}>;
export type BiomeHandle = Readonly<{
  casters: readonly AbstractMesh[];
  update(time: number, courseZ?: number): void;
}>;
export type BiomeBuilder = (scene: Scene, course: CourseRuntime, quality: QualitySettings) => BiomeHandle;
export type BiomeDefinition = Readonly<{ id: BiomeId; look: BiomeLook; build: BiomeBuilder }>;
