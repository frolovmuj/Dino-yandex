import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';

// The river is long, but the camera and its shadow map only see a short stretch.
// Index world meshes once, not once per frame. Babylon still does the exact
// frustum/visibility tests on the conservative candidates returned here.
const CHUNK_LENGTH = 32;
const ANIMATION_MARGIN = 16;

type Chunk = { meshes: AbstractMesh[]; casters: AbstractMesh[] };

// World animations must stay within ANIMATION_MARGIN of their initial Z bounds.
// Pass the player and free-moving particles separately so they are never culled.
export function createCourseVisibility(
  worldMeshes: readonly AbstractMesh[],
  shadowCasters: readonly AbstractMesh[],
  movingMeshes: readonly AbstractMesh[],
) {
  const chunks = new Map<number, Chunk>();
  const alwaysMeshes = [...movingMeshes], alwaysCasters: AbstractMesh[] = [];
  const casterSet = new Set(shadowCasters);
  for (const mesh of movingMeshes) if (casterSet.has(mesh)) alwaysCasters.push(mesh);
  for (const mesh of worldMeshes) {
    // Instance sources must be evaluated before their instances, even when the
    // source's own placement is far away (Babylon shares their render batches).
    const source = mesh instanceof Mesh && mesh.instances.length > 0;
    mesh.computeWorldMatrix(true);
    const bounds = mesh.getBoundingInfo().boundingBox;
    const min = Math.floor((bounds.minimumWorld.z - ANIMATION_MARGIN) / CHUNK_LENGTH);
    const max = Math.floor((bounds.maximumWorld.z + ANIMATION_MARGIN) / CHUNK_LENGTH);
    if (source || max - min > 16) {
      alwaysMeshes.push(mesh);
      if (casterSet.has(mesh)) alwaysCasters.push(mesh);
      continue;
    }
    for (let index = min; index <= max; index++) {
      let chunk = chunks.get(index);
      if (!chunk) { chunk = { meshes: [], casters: [] }; chunks.set(index, chunk); }
      chunk.meshes.push(mesh);
      if (casterSet.has(mesh)) chunk.casters.push(mesh);
    }
  }
  const candidates = { data: [] as AbstractMesh[], length: 0 };
  const casters: AbstractMesh[] = [];
  const seen = new Set<AbstractMesh>();
  let previousChunk = Number.NaN;
  const gather = (target: AbstractMesh[], always: readonly AbstractMesh[], from: number, to: number, key: keyof Chunk) => {
    target.length = 0; seen.clear();
    for (const mesh of always) { seen.add(mesh); target.push(mesh); }
    for (let index = from; index <= to; index++) {
      const chunk = chunks.get(index);
      if (!chunk) continue;
      for (const mesh of chunk[key]) {
        if (seen.has(mesh)) continue;
        seen.add(mesh); target.push(mesh);
      }
    }
  };
  return {
    candidates,
    casters,
    update(courseZ: number) {
      const chunk = Math.floor(courseZ / CHUNK_LENGTH);
      if (chunk === previousChunk) return;
      previousChunk = chunk;
      // Include the full far plane, camera lag, tall bank scenery and shadows
      // cast by objects outside the camera frustum. Chunk overlap hides seams.
      gather(candidates.data, alwaysMeshes, chunk - 3, chunk + 5, 'meshes');
      candidates.length = candidates.data.length;
      gather(casters, alwaysCasters, chunk - 2, chunk + 3, 'casters');
    },
  };
}
