import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';

export type WorldHandle = Readonly<{
  casters: readonly AbstractMesh[];
  update(time: number, elapsed: number, reachedZ: number, courseZ?: number, animationDt?: number): void;
}>;
