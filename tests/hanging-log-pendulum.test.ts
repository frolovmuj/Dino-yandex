import assert from 'node:assert/strict';
import test from 'node:test';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { createCourse } from '../src/game/course.ts';
import { createGame, stepGame } from '../src/game/simulation.ts';
import { hangingLogGeometry } from '../src/game/pendulum-geometry.ts';
import { HANGING_LOG_SUPPORT_Z_OFFSET } from '../src/scene/common/hanging-log-support.ts';
import { WINTER_LEVEL, DESERT_LEVEL } from '../src/levels/index.ts';
import { createObstacles } from '../src/scene/common/obstacles.ts';

const winter = WINTER_LEVEL.course;
const log = winter.pendulums[0];

function stateAt(elapsed: number, x: number) {
  const state = createGame(winter);
  state.phase = 'playing'; state.elapsed = elapsed; state.x = x; state.z = log.z;
  state.vx = 0; state.vz = 0;
  return state;
}

test('hanging log collision follows its actual left and right sweep, not the opposite bank', () => {
  // At these phases the model lies on one side while the same-z opposite passage is clear.
  for (const [elapsed, safeSide] of [[winter.pendulums[0].period / 4, 1], [3 * winter.pendulums[0].period / 4, -1]] as const) {
    const hazard = winter.pendulums[0];
    const body = hangingLogGeometry(hazard.x, hazard.z, hazard.halfLength, hazard.angleAt(elapsed));
    const state = stateAt(elapsed, body.centerX + safeSide * 3.5);
    stepGame(state, { aimX: 0, aimZ: 1, thrust: false }, 1 / 120, winter);
    assert.equal(state.respawns, 0, `opposite side should be safe at t=${elapsed}`);
    assert.notEqual(state.lastEvent, 'respawn');
  }
});

test('hanging log crashes on its body and in neutral pose, while planar first-level pendulums remain', () => {
  const hazard = winter.pendulums[0];
  for (const elapsed of [hazard.period / 4, 3 * hazard.period / 4]) {
    const body = hangingLogGeometry(hazard.x, hazard.z, hazard.halfLength, hazard.angleAt(elapsed));
    const state = stateAt(elapsed, body.centerX);
    stepGame(state, { aimX: 0, aimZ: 1, thrust: false }, 1 / 120, winter);
    assert.equal(state.respawns, 1);
    assert.equal(state.lastRespawnCause, 'hanging-log');
  }
  const neutral = createCourse({ ...winter.definition,
    pendulums: winter.definition.pendulums!.map(p => ({ ...p, phase: 0, meanAngle: 0 })) });
  const target = neutral.pendulums[0];
  assert.equal(target.angleAt(0), 0);
  const centerState = stateAt(0, target.x);
  // Use runtime-neutral course explicitly; collision does not require swing reach or suspension line.
  centerState.levelId = neutral.definition.id;
  stepGame(centerState, { aimX: 0, aimZ: 1, thrust: false }, 1 / 120, neutral);
  assert.equal(centerState.respawns, 1);
  assert.equal(centerState.lastRespawnCause, 'hanging-log');
  assert.ok(DESERT_LEVEL.course.pendulums.length > 0);
  assert.ok(DESERT_LEVEL.course.pendulums.every(p => (p.motion ?? 'planar') === 'planar'));
  const desert = DESERT_LEVEL.course.pendulums[0];
  assert.notDeepEqual(desert.segmentAt(0), { ax: desert.x - 0.9, az: desert.z, bx: desert.x + 0.9, bz: desert.z });
});

test('NullEngine visible log center matches runtime collision over swing phases, dt, and pause', () => {
  const engine = new NullEngine(); const scene = new Scene(engine);
  try {
    const obstacles = createObstacles(scene, winter, 'winter');
    const hazard = winter.pendulums[0];
    const bodyMesh = scene.meshes.find(mesh => mesh.name === 'pendulum-log-body')!;
    assert.ok(bodyMesh);
    const cases = [
      { elapsed: 0, dt: 0 },
      { elapsed: hazard.period / 4, dt: 0.016 },
      { elapsed: hazard.period / 2, dt: 0.075 },
      { elapsed: 3 * hazard.period / 4, dt: 0 },
    ];
    for (const { elapsed, dt } of cases) {
      obstacles.update(elapsed, dt, hazard.z);
      bodyMesh.computeWorldMatrix(true);
      const center = bodyMesh.getBoundingInfo().boundingBox.centerWorld;
      const segment = hazard.segmentAt(elapsed);
      const collisionX = (segment.ax + segment.bx) / 2;
      assert.ok(Math.abs(center.x - collisionX) < 1e-5, `x mismatch at ${elapsed}`);
      assert.ok(Math.abs(center.z - hazard.z) < 1e-5, `z mismatch at ${elapsed}`);
      assert.equal(hazard.radius, 0.525);
    }
    // dt=0 is the renderer's paused update and must leave the canonical pose intact.
    const phase = hazard.period * 0.37;
    obstacles.update(phase, 0.04, hazard.z);
    obstacles.update(phase, 0, hazard.z);
    bodyMesh.computeWorldMatrix(true);
    assert.ok(Math.abs(bodyMesh.getBoundingInfo().boundingBox.centerWorld.x -
      (hazard.segmentAt(phase).ax + hazard.segmentAt(phase).bx) / 2) < 1e-5);
  } finally { scene.dispose(); engine.dispose(); }
});

test('winter hanging log gets a static snowy bank-to-bank support with a fixed rig attachment', () => {
  const engine = new NullEngine(); const scene = new Scene(engine);
  try {
    const obstacles = createObstacles(scene, winter, 'winter');
    const supports = scene.transformNodes.filter(node => node.name === 'winter-hanging-log-support');
    assert.equal(supports.length, winter.pendulums.filter(p => p.motion === 'hanging-log').length);
    const support = supports[0]!;
    const hazard = winter.pendulums[0]!;
    const parts = scene.meshes.filter(mesh => mesh.metadata?.support === 'hanging-log');
    for (const part of ['trunk', 'snow', 'root', 'attachment-cinch', 'attachment-wrap', 'attachment-ring', 'bracket', 'bracket-brace', 'bracket-snow']) {
      assert.ok(parts.some(mesh => mesh.metadata.part === part), `missing ${part}`);
    }
    assert.ok(parts.every(mesh => mesh.metadata.biomeId === 'winter' && mesh.metadata.role === 'decoration' && mesh.metadata.physical !== true));
    const anchors = support.metadata.bankAnchors as number[];
    const treeZ = hazard.z + HANGING_LOG_SUPPORT_Z_OFFSET;
    assert.ok(anchors[0]! < winter.waterEdge(-1, treeZ));
    assert.ok(anchors[1]! > winter.waterEdge(1, treeZ));
    const rig = scene.transformNodes.find(node => node.name === 'pendulum-rig')!;
    const ring = scene.meshes.find(mesh => mesh.name === 'winter-support-hanger-ring')!;
    ring.computeWorldMatrix(true); rig.computeWorldMatrix(true);
    assert.ok(ring.getBoundingInfo().boundingBox.centerWorld.subtract(rig.getAbsolutePosition()).length() < 1e-5);
    const cinch = scene.meshes.find(mesh => mesh.name === 'winter-support-cinch')!;
    cinch.computeWorldMatrix(true);
    assert.ok(Math.abs(cinch.getBoundingInfo().boundingBox.centerWorld.z - treeZ) < 1e-5);
    const before = support.getWorldMatrix().clone();
    obstacles.update(14.2, 0.05, hazard.z);
    support.computeWorldMatrix(true);
    assert.ok(support.getWorldMatrix().equals(before), 'support must not follow pendulum elapsed time');

    const desertScene = new Scene(engine);
    try {
      createObstacles(desertScene, DESERT_LEVEL.course, 'desert');
      assert.equal(desertScene.transformNodes.filter(node => node.name === 'winter-hanging-log-support').length, 0);
    } finally { desertScene.dispose(); }
  } finally { scene.dispose(); engine.dispose(); }
});


test('winter support bounds stay clear of every swinging log body and detail at all phases', () => {
  const engine = new NullEngine(); const scene = new Scene(engine);
  try {
    const obstacles = createObstacles(scene, winter, 'winter');
    const hazards = winter.pendulums.filter(p => p.motion === 'hanging-log');
    const supportMeshes = scene.meshes.filter(mesh => mesh.metadata?.support === 'hanging-log');
    const treeMeshes = supportMeshes.filter(mesh => !String(mesh.metadata.part).startsWith('bracket') &&
      !String(mesh.metadata.part).startsWith('attachment'));
    const bracketMeshes = supportMeshes.filter(mesh => String(mesh.metadata.part).startsWith('bracket'));
    const logMeshes = scene.meshes.filter(mesh => mesh.name.startsWith('pendulum-') && !mesh.name.startsWith('pendulum-zone'));
    const bounds = (mesh: typeof scene.meshes[number]) => {
      mesh.computeWorldMatrix(true);
      const box = mesh.getBoundingInfo().boundingBox;
      return { min: box.minimumWorld, max: box.maximumWorld };
    };
    const separated = (a: ReturnType<typeof bounds>, b: ReturnType<typeof bounds>, clearance = 0.02) =>
      a.max.x < b.min.x - clearance || b.max.x < a.min.x - clearance ||
      a.max.y < b.min.y - clearance || b.max.y < a.min.y - clearance ||
      a.max.z < b.min.z - clearance || b.max.z < a.min.z - clearance;

    for (const [targetIndex, target] of hazards.entries()) {
      for (let phase = 0; phase <= 64; phase++) {
        const elapsed = target.period * phase / 64;
        // Every call updates all rigs at this elapsed; choosing each target's own period
        // guarantees a complete 0..2pi sweep for every winter hanging log.
        obstacles.update(elapsed, 0, target.z);
        const logs = logMeshes.map(mesh => ({ mesh, box: bounds(mesh) }));
        for (const support of treeMeshes) {
          const box = bounds(support);
          for (const { mesh, box: logBox } of logs) {
            assert.ok(box.max.z < logBox.min.z - 0.2 || logBox.max.z < box.min.z - 0.2,
              `${support.metadata.part} overlaps ${mesh.name} in Z at target ${targetIndex}, phase ${phase}/64`);
          }
        }
        for (const bracket of bracketMeshes) {
          const box = bounds(bracket);
          for (const { mesh, box: logBox } of logs) {
            assert.ok(separated(box, logBox),
              `${bracket.metadata.part} intersects ${mesh.name} at target ${targetIndex}, phase ${phase}/64`);
          }
        }
        // The clamp and wrap sit on the displaced tree; only the ring itself is at the rope pivot.
        for (const attachment of supportMeshes.filter(mesh =>
          ['attachment-cinch', 'attachment-wrap'].includes(String(mesh.metadata.part)))) {
          const box = bounds(attachment);
          for (const { mesh, box: logBox } of logs) {
            assert.ok(box.max.z < logBox.min.z - 0.2 || logBox.max.z < box.min.z - 0.2,
              `${attachment.metadata.part} overlaps ${mesh.name} away from the rope pivot`);
          }
        }
        const hanger = supportMeshes.find(mesh => mesh.metadata.pendulumIndex === winter.pendulums.indexOf(target) &&
          mesh.metadata.part === 'attachment-ring');
        assert.ok(hanger);
        const hangerBox = bounds(hanger);
        for (const { mesh, box: logBox } of logs.filter(({ mesh }) => mesh.name !== 'pendulum-vine')) {
          assert.ok(separated(hangerBox, logBox),
            `hanger ring intersects ${mesh.name} at target ${targetIndex}, phase ${phase}/64`);
        }
      }
    }
  } finally { scene.dispose(); engine.dispose(); }
});
