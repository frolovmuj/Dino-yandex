import type { Scene } from '@babylonjs/core/scene.js';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';
import type { CourseRuntime } from '../../levels/types.ts';
import { WINTER_FRAME_SCALE } from '../../game/winter-hazards.ts';
import { createIcePressModel } from '../winter-models/ice-press.ts';
import { createSawmillModel } from '../winter-models/sawmill.ts';
import { createIcicleArchModel } from '../winter-models/icicle-arch.ts';
import { createDriftIceModel } from '../winter-models/drift-ice.ts';

export function createWinterHazards(scene: Scene, course: CourseRuntime, casters: AbstractMesh[]) {
  const entries = (course.definition.winterHazards ?? []).map((hazard, index) => {
    const models = hazard.kind === 'ice-press' ? [createIcePressModel(scene)] :
      hazard.kind === 'sawmill' ? [createSawmillModel(scene)] :
      hazard.kind === 'icicle-arch' ? [createIcicleArchModel(scene)] :
      [createDriftIceModel(scene, 0), createDriftIceModel(scene, 1)];
    models.forEach((model, i) => {
      model.root.position.set(course.center(hazard.z), 0, hazard.z + (hazard.kind === 'drift-ice' ? (i ? 4 : -4) : 0));
      if (hazard.kind === 'sawmill' || hazard.kind === 'icicle-arch') model.root.scaling.x = WINTER_FRAME_SCALE;
      model.root.metadata = { biomeId: 'winter', role: 'obstacle', winterHazardIndex: index, kind: hazard.kind };
      for (const mesh of model.root.getChildMeshes()) {
        const decoration = /warning-ring|shard|fringe|snow|lintel|chain|glint|fissure|crest|collar|brace|bearing|shaft|drum|spoke/.test(mesh.name);
        mesh.metadata = { ...model.root.metadata, role: decoration ? 'decoration' : 'obstacle', physical: !decoration };
        if (!/warning-ring|shard/.test(mesh.name)) casters.push(mesh);
      }
      model.update(hazard.phase ?? 0);
    });
    return { hazard, models };
  });
  return (elapsed: number, courseZ: number) => entries.forEach(({ hazard, models }) => {
    const visible = Math.abs(hazard.z - courseZ) < 100;
    for (const model of models) {
      model.root.setEnabled(visible);
      if (visible) model.update(elapsed + (hazard.phase ?? 0));
    }
  });
}
