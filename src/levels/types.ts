export type LevelId = 'desert' | 'jungle' | 'winter';
export type BiomeId = LevelId;
export type Wave = Readonly<{ amplitude: number; wavelength: number }>;
export type RockDefinition = Readonly<{ offsetX: number; z: number; radius: number }>;
export type Rock = Readonly<{ x: number; z: number; radius: number }>;
export type Segment = Readonly<{ ax: number; az: number; bx: number; bz: number }>;
export type GateDefinition = Readonly<{
  z: number; halfLength: number; radius: number; angularSpeed: number;
}>;
export type CourseDefinition = Readonly<{
  id: LevelId;
  startZ: number; checkpointZ: number; finishZ: number; length: number;
  centerWaves: readonly Wave[];
  halfWidthBase: number; halfWidthWave: Wave;
  currentSpeed: number;
  rocks: readonly RockDefinition[];
  gate: GateDefinition | null;
}>;
export type CourseRuntime = Readonly<{
  definition: CourseDefinition;
  rocks: readonly Rock[];
  center(z: number): number;
  halfWidth(z: number): number;
  gateSegment(elapsed: number): Segment | null;
}>;
export type LevelDefinition = Readonly<{
  id: LevelId; order: 1 | 2 | 3; biomeId: BiomeId;
  title: string; regionLabel: string;
  course: CourseRuntime;
}>;
