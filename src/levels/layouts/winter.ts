import { authorSection as section } from './sections.ts';

// Introduce hazards gently in W1, then add four timing challenges in the
// gaps of W2–W5. Checkpoint approaches remain clear for recovery.
export const WINTER_LAYOUT = [
  section('W1', 2, 'learn the winter slalom and a single pendulum', [
    { z: 42, kind: 'slalom' },
    // `crab: false` opts out of the pendulum episode's shared crab default.
    { z: 112, kind: 'pendulum', side: -1, crab: false },
    { z: 188, kind: 'weave', side: -1 },
  ], 1.4),
  section('W2', 3, 'leave the patrolled maze and time the ice press before changing banks', [
    { z: 42, kind: 'zigzagMaze', side: -1, crab: true },
    // New: closing ice jaws after the maze; watch for the open channel.
    { z: 82, kind: 'ice-press', phase: 0.9 },
    { z: 116, kind: 'crossing', side: 1, wind: 2.4, phase: 0.4 },
    { z: 188, kind: 'pendulumScissors', side: -1, phase: 0.3 },
  ], 2.3),
  section('W3', 4, 'dodge falling icicles before the swinging rock crossing', [
    { z: 44, kind: 'slalom', wind: -3.2, pulse: { period: 3.2, floor: 0.25 }, crab: true },
    // New: fixed warning lanes mark falling icicles; shift lanes before impact.
    { z: 80, kind: 'icicle-arch', phase: 1.2 },
    { z: 116, kind: 'crossing', side: -1, wind: 3.4, phase: 0.65, pendulum: true },
    { z: 188, kind: 'drop', side: 1, currentSpeed: 1.65, pendulum: true },
  ], 2.9),
  section('W4', 4, 'navigate drifting ice before threading a patrolled wind maze', [
    { z: 44, kind: 'pair', phase: 0.5 },
    // New: two drifting floes change the approach to the wind maze.
    { z: 76, kind: 'drift-ice', phase: 1.1 },
    { z: 112, kind: 'zigzagMaze', side: -1, wind: -4.1,
      pulse: { period: 2.9, floor: 0.25 }, crab: true, currentSpeed: 1.7 },
    { z: 168, kind: 'crossing', wind: 3.0, phase: 0.8, pendulum: true },
  ], 3.4),
  section('W5', 5, 'recover from a drop, time the sawmill, then finish through double gates', [
    { z: 48, kind: 'drop', side: -1, wind: 3.2,
      pulse: { period: 3.1, floor: 0.2 }, currentSpeed: 1.7 },
    // New: vertical paddles guard the transition from the drop into the maze.
    { z: 80, kind: 'sawmill', phase: 1.6 },
    { z: 122, kind: 'finaleMaze', side: 1, wind: -4.2,
      pulse: { period: 3.0, floor: 0.25 }, phase: 1.0 },
    { z: 198, kind: 'doublePair', side: -1, phase: 0.7 },
  ], 3.9),
].map(item => ({ ...item, pendulums: item.pendulums?.map(pendulum => ({ ...pendulum, motion: 'hanging-log' as const })) }));
