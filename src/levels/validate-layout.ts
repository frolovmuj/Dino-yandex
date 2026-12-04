import type { CourseDefinition } from './types.ts';

export type CourseIssue = Readonly<{ code: string; path: string; message: string }>;

export function validateCourseLayout(definition: CourseDefinition): readonly CourseIssue[] {
  const issues: CourseIssue[] = [];
  const add = (code: string, path: string, message: string) => { issues.push({ code, path, message }); };
  const numbers = (value: unknown, path: string) => {
    if (typeof value === 'number' && !Number.isFinite(value)) add('finite', path, 'must be finite');
    if (Array.isArray(value)) value.forEach((item, index) => numbers(item, `${path}[${index}]`));
    else if (value && typeof value === 'object') {
      for (const [key, item] of Object.entries(value)) numbers(item, `${path}.${key}`);
    }
  };
  numbers(definition, 'course');
  const positive = (value: number, path: string) => {
    if (!(value > 0)) add('positive', path, 'must be greater than zero');
  };
  for (const [index, rock] of definition.rocks.entries()) positive(rock.radius, `rocks[${index}].radius`);
  const gateDefinitions = [...(definition.gate ? [definition.gate] : []), ...(definition.additionalGates ?? [])];
  for (const [index, gate] of gateDefinitions.entries()) {
    const path = index === 0 && definition.gate ? 'gate' : `additionalGates[${index - (definition.gate ? 1 : 0)}]`;
    positive(gate.halfLength, `${path}.halfLength`);
    positive(gate.radius, `${path}.radius`);
    if (!(gate.angularSpeed >= 0)) add('range', `${path}.angularSpeed`, 'must be nonnegative');
  }
  definition.blowers?.forEach((fan, index) => positive(fan.halfSpan, `blowers[${index}].halfSpan`));
  const sections = definition.sections;
  if (!sections) return issues;
  const checkpoints = [definition.startZ, definition.checkpointZ,
    ...(definition.additionalCheckpoints ?? []), definition.finishZ];
  if (sections.length < 2 || checkpoints.length !== sections.length + 1) add('sections', 'sections', 'checkpoint count must match section boundaries');
  const ids = new Set<string>();
  for (const [index, section] of sections.entries()) {
    if (!section.id || ids.has(section.id)) add('id', `sections[${index}].id`, 'section id must be unique');
    ids.add(section.id);
    if (section.startZ !== definition.startZ + index * 240 || section.endZ !== section.startZ + 240 ||
      checkpoints[index] !== section.startZ || checkpoints[index + 1] !== section.endZ) {
      add('bounds', section.id, 'section and checkpoint boundaries must be 240 metres apart');
    }
    if (![1, 2, 3, 4, 5].includes(section.intensity) || !section.skill.trim()) add('metadata', section.id, 'intensity and skill are required');
  }
  const check = (object: object, path: string, from: number, to: number) => {
    const id = 'id' in object && typeof object.id === 'string' ? object.id : '';
    const location = id || path;
    if (!id || ids.has(id)) add('id', location, 'object id must be unique');
    ids.add(id);
    const section = sections.find(item => id.startsWith(`${item.id}/`));
    if (!section || from < section.startZ || to > section.endZ || from > to) add('bounds', location, 'full extent must stay inside its section');
    if (checkpoints.some(z => from < z + 18 && to > z - 18)) add('safety', location, 'full extent intersects an 18 metre safe zone');
  };
  definition.rocks.forEach((rock, i) => check(rock, `rocks[${i}]`, rock.z - rock.radius, rock.z + rock.radius));
  gateDefinitions.forEach((gate, i) => check(gate, `gates[${i}]`, gate.z - gate.halfLength - gate.radius, gate.z + gate.halfLength + gate.radius));
  definition.blowers?.forEach((fan, i) => check(fan, `blowers[${i}]`, fan.z - fan.halfSpan, fan.z + fan.halfSpan));
  definition.chasms?.forEach((gap, i) => check(gap, `chasms[${i}]`, gap.startZ, gap.endZ));
  const encounterIds = new Set<string>();
  for (const encounter of definition.encounters ?? []) {
    if (!encounter.id || encounterIds.has(encounter.id)) add('id', encounter.id, 'encounter id must be unique');
    encounterIds.add(encounter.id);
    if (encounter.hazardIds.some(id => !ids.has(id))) add('reference', encounter.id, 'unknown hazard id');
    const section = sections.find(item => encounter.id.startsWith(`${item.id}/`));
    if (!section || !(encounter.enterZ >= section.startZ && encounter.enterZ < encounter.exitZ && encounter.exitZ <= section.endZ)) {
      add('bounds', encounter.id, 'encounter must stay inside its section');
    }
  }
  return issues;
}
