import type { EncounterDefinition, SectionMetadata } from './layout-types.ts';

export type LevelId = 'desert' | 'winter';
export type BiomeId = LevelId;
export type Wave = Readonly<{ amplitude: number; wavelength: number }>;
export type RockDefinition = Readonly<{ offsetX: number; z: number; radius: number }>;
export type Rock = Readonly<{ x: number; z: number; radius: number }>;
export type Segment = Readonly<{ ax: number; az: number; bx: number; bz: number }>;
export type GateDefinition = Readonly<{
  z: number; halfLength: number; radius: number; angularSpeed: number;
  offsetX?: number; phase?: number; reverse?: boolean;
}>;
export type RotatingGate = GateDefinition & Readonly<{
  x: number;
  angleAt(elapsed: number): number;
  segmentAt(elapsed: number): Segment;
}>;
export type BankSide = -1 | 1;
export type BlowerPulse = Readonly<{ period: number; phase?: number; floor: number }>;
export type Blower = Readonly<{ z: number; halfSpan: number; acceleration: number; pulse?: BlowerPulse }>;
export type ShuttleDefinition = Readonly<{
  z: number; offsetX?: number; radius: number; amplitudeX: number; period: number; phase?: number;
}>;
export type ShuttleHazard = ShuttleDefinition & Readonly<{
  x: number; xAt(elapsed: number): number; speedAt(elapsed: number): number;
}>;
export type PendulumMotion = 'planar' | 'hanging-log';
export type PendulumDefinition = Readonly<{
  motion?: PendulumMotion;
  z: number; offsetX?: number; halfLength: number; radius: number; meanAngle?: number;
  amplitudeAngle: number; period: number; phase?: number;
}>;
export type PendulumHazard = PendulumDefinition & Readonly<{
  x: number; angleAt(elapsed: number): number; segmentAt(elapsed: number): Segment;
}>;
export type CurrentZone = Readonly<{ startZ: number; endZ: number; speed: number; blend?: number }>;
// Reach is measured inward from the bank in multiples of the river's half-width.
export type Chasm = Readonly<{ startZ: number; endZ: number; side: BankSide; reach: number }>;
export type WinterHazardDefinition = Readonly<{ kind: 'ice-press' | 'sawmill' | 'icicle-arch' | 'drift-ice'; z: number; phase?: number }>;
export type CourseDefinition = Readonly<{
  id: LevelId;
  startZ: number; checkpointZ: number; finishZ: number; length: number;
  centerWaves: readonly Wave[];
  halfWidthBase: number; halfWidthWave: Wave;
  currentSpeed: number;
  rocks: readonly RockDefinition[];
  gate: GateDefinition | null;
  additionalGates?: readonly GateDefinition[];
  additionalCheckpoints?: readonly number[];
  blowers?: readonly Blower[];
  chasms?: readonly Chasm[];
  shuttles?: readonly ShuttleDefinition[];
  pendulums?: readonly PendulumDefinition[];
  currentZones?: readonly CurrentZone[];
  winterHazards?: readonly WinterHazardDefinition[];
  sections?: readonly SectionMetadata[];
  encounters?: readonly EncounterDefinition[];
}>;
export type CourseRuntime = Readonly<{
  definition: CourseDefinition;
  rocks: readonly Rock[];
  gates: readonly RotatingGate[];
  shuttles: readonly ShuttleHazard[];
  pendulums: readonly PendulumHazard[];
  checkpoints: readonly number[];
  center(z: number): number;
  halfWidth(z: number): number;
  waterEdge(side: BankSide, z: number): number;
  windAt(z: number, elapsed?: number): number;
  blowerFactorAt(index: number, elapsed?: number): number;
  currentAt(z: number): number;
  gateSegment(elapsed: number): Segment | null;
}>;
export type LevelDefinition = Readonly<{
  id: LevelId; order: 1 | 2; biomeId: BiomeId;
  title: string; regionLabel: string;
  course: CourseRuntime;
}>;
