import type { CourseBase, CourseSection, Identified } from './layout-types.ts';
import type {
  WinterHazardDefinition, Blower, Chasm, CourseDefinition, CurrentZone, GateDefinition, PendulumDefinition, RockDefinition, ShuttleDefinition,
} from './types.ts';
import { validateCourseLayout } from './validate-layout.ts';

export function compileCourseLayout(base: CourseBase, sections: readonly CourseSection[]): CourseDefinition {
  if (sections.length < 2) throw new Error('Invalid layout sections: at least two sections are required');
  const rocks: Identified<RockDefinition>[] = [], gates: Identified<GateDefinition>[] = [];
  const blowers: Identified<Blower>[] = [], chasms: Identified<Chasm>[] = [];
  const shuttles: Identified<ShuttleDefinition>[] = [], pendulums: Identified<PendulumDefinition>[] = [];
  const currentZones: Identified<CurrentZone>[] = [];
  const winterHazards: Identified<WinterHazardDefinition>[] = [];
  const metadata = [], encounters = [];
  const ids = new Set<string>();
  for (const [index, section] of sections.entries()) {
    const fail = (field: string): never => { throw new Error(`Invalid layout ${section.id}.${field}`); };
    if (!section.id || ids.has(section.id)) fail('id');
    ids.add(section.id);
    if (section.span !== 240) fail('span');
    const startZ = base.startZ + index * 240;
    const endZ = startZ + 240;
    const localIds = new Set<string>();
    const identify = <T extends { id: string }>(object: T): T => {
      if (!object.id || localIds.has(object.id)) fail(`${object.id}.id`);
      localIds.add(object.id);
      return { ...object, id: `${section.id}/${object.id}` };
    };
    for (const rock of section.rocks) rocks.push({ ...identify(rock), z: startZ + rock.z });
    for (const gate of section.gates) gates.push({ ...identify(gate), z: startZ + gate.z });
    for (const fan of section.blowers) blowers.push({ ...identify(fan), z: startZ + fan.z });
    for (const gap of section.chasms) chasms.push({ ...identify(gap), startZ: startZ + gap.startZ, endZ: startZ + gap.endZ });
    for (const shuttle of section.shuttles ?? []) shuttles.push({ ...identify(shuttle), z: startZ + shuttle.z });
    for (const pendulum of section.pendulums ?? []) pendulums.push({ ...identify(pendulum), z: startZ + pendulum.z });
    for (const hazard of section.winterHazards ?? []) winterHazards.push({ ...identify(hazard), z: startZ + hazard.z });
    for (const zone of section.currentZones ?? []) currentZones.push({ ...identify(zone),
      startZ: startZ + zone.startZ, endZ: startZ + zone.endZ });
    const encounterIds = new Set<string>();
    for (const encounter of section.encounters) {
      if (!encounter.id || encounterIds.has(encounter.id)) fail(`${encounter.id}.id`);
      encounterIds.add(encounter.id);
      if (encounter.hazardIds.some(id => !localIds.has(id))) fail(`${encounter.id}.hazardIds`);
      if (!(encounter.enterZ >= 0 && encounter.exitZ <= 240 && encounter.enterZ < encounter.exitZ)) fail(`${encounter.id}.bounds`);
      encounters.push({ ...encounter, id: `${section.id}/${encounter.id}`,
        enterZ: startZ + encounter.enterZ, exitZ: startZ + encounter.exitZ,
        hazardIds: encounter.hazardIds.map(id => `${section.id}/${id}`) });
    }
    metadata.push({ id: section.id, startZ, endZ, intensity: section.intensity, skill: section.skill });
  }
  const finishZ = base.startZ + sections.length * 240;
  const definition: CourseDefinition = { ...base, finishZ, length: finishZ + 16,
    checkpointZ: base.startZ + 240,
    additionalCheckpoints: metadata.slice(2).map(section => section.startZ),
     rocks, gate: gates[0] ?? null, additionalGates: gates.slice(1), blowers, chasms,
     shuttles, pendulums, currentZones, ...(winterHazards.length ? { winterHazards } : {}),
    sections: metadata, encounters };
  const issue = validateCourseLayout(definition)[0];
  if (issue) throw new Error(`Invalid layout ${issue.path}: ${issue.message}`);
  return definition;
}
