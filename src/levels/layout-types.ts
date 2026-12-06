import type {
  WinterHazardDefinition, Blower, Chasm, CourseDefinition, CurrentZone, GateDefinition, PendulumDefinition, RockDefinition, ShuttleDefinition,
} from './types.ts';

export type CourseBase = Pick<CourseDefinition, 'id' | 'startZ' | 'centerWaves' |
  'halfWidthBase' | 'halfWidthWave' | 'currentSpeed'>;
export type Identified<T> = T & Readonly<{ id: string }>;
export type EncounterDefinition = Readonly<{
  id: string; enterZ: number; exitZ: number; entryOffsetX: number; hazardIds: readonly string[];
}>;
export type SectionMetadata = Readonly<{
  id: string; startZ: number; endZ: number; intensity: 1 | 2 | 3 | 4 | 5; skill: string;
}>;
export type CourseSection = Readonly<{
  id: string; span: 240; intensity: SectionMetadata['intensity']; skill: string;
  rocks: readonly Identified<RockDefinition>[];
  gates: readonly Identified<GateDefinition>[];
  blowers: readonly Identified<Blower>[];
  chasms: readonly Identified<Chasm>[];
  shuttles?: readonly Identified<ShuttleDefinition>[];
  pendulums?: readonly Identified<PendulumDefinition>[];
  currentZones?: readonly Identified<CurrentZone>[];
  winterHazards?: readonly Identified<WinterHazardDefinition>[];
  encounters: readonly EncounterDefinition[];
}>;
