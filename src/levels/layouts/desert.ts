import { authorSection as section } from './sections.ts';

export const DESERT_LAYOUT = [
  section('D1', 2, 'triple rock screens, pulsing crosswind and first drop', [
    { z: 42, kind: 'weave', triple: true, crab: true },
    { z: 76, kind: 'slalom' },
    { z: 112, kind: 'crossing', wind: -2.6, phase: 0.4, triple: true },
    { z: 185, kind: 'drop', side: -1, wind: -2.2, currentSpeed: 1.6, pendulum: true },
  ], 1.2),
  section('D2', 3, 'patrol crabs, pocket maze, fast water and opposed gates', [
    { z: 44, kind: 'crossing', side: -1, wind: 2.8, pulse: { period: 3.0, floor: 0.2 },
      currentSpeed: 1.8, pendulum: true, crab: true, triple: true },
    { z: 92, kind: 'crossing', side: -1, wind: 2.6, phase: 0.5, triple: true },
    { z: 150, kind: 'pocketMaze', side: -1, wind: 4.2, pulse: { period: 3.1, floor: 0.25 },
      currentSpeed: 2.0, crab: true, pendulum: true, pendulumAt: 'entry' },
    { z: 196, kind: 'pair', phase: 0.5 },
  ], 1.8),
  section('D3', 3, 'wind-driven zigzag, pendulum scissors and a fast drop', [
    { z: 44, kind: 'zigzagMaze', side: -1, wind: -4.2, pulse: { period: 2.8, floor: 0.3 },
      phase: 0.6, crab: true, currentSpeed: 1.8, pendulum: true, pendulumAt: 'exit' },
    { z: 82, kind: 'pendulumScissors', side: -1, phase: 0.5, crab: true },
    { z: 118, kind: 'crossing', side: -1, wind: 3.2, phase: 0.7, triple: true, pendulum: true },
    { z: 188, kind: 'drop', side: 1, wind: 2.8, currentSpeed: 1.9, crab: true },
  ], 2.4),
  section('D4', 4, 'paired rotors bracket a crab-patrolled zigzag with a single exit pair', [
    { z: 42, kind: 'pair', phase: 0.6 },
    { z: 52, kind: 'crossing', side: 1, wind: 2.2, phase: 0.25 },
    { z: 106, kind: 'zigzagMaze', side: -1, wind: 4.5, pulse: { period: 2.9, floor: 0.3 },
      crab: true, currentSpeed: 2.0, pendulum: true, pendulumAt: 'entry' },
    { z: 162, kind: 'drop', side: -1, wind: -3.2 },
    { z: 194, kind: 'pair', side: -1, phase: 0.7 },
  ], 3.0),
  section('D5', 4, 'two compound mazes beneath pulsing canyon winds', [
    { z: 42, kind: 'pair', phase: 0.5 },
    { z: 90, kind: 'zigzagMaze', wind: -4.8, pulse: { period: 2.6, floor: 0.25 },
      phase: 1.1, crab: true, currentSpeed: 2.0, pendulum: true, pendulumAt: 'exit' },
    { z: 165, kind: 'finaleMaze', side: -1, wind: 5.4, pulse: { period: 2.7, floor: 0.3 },
      phase: 1.3, crab: true, currentSpeed: 2.1, pendulum: true, pendulumAt: 'entry' },
  ], 3.5),
  section('D6', 4, 'eased finale: gauntlet maze with lulls, calm squeeze and the final timed pair', [
    { z: 42, kind: 'pair', side: -1, phase: 0.8 },
    { z: 96, kind: 'gauntletMaze', wind: 4.0, pulse: { period: 3.6, floor: 0.15 },
      phase: 1.2, crab: { count: 1 }, currentSpeed: 1.7 },
    { z: 164, kind: 'canyonSqueeze', wind: 4.2, side: 1, currentSpeed: 1.7 },
    { z: 194, kind: 'pair', phase: 0.55 },
  ], 3.4),
];
