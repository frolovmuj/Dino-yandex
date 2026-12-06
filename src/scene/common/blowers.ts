import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { CourseRuntime } from '../../levels/types.ts';

export function createBlowers(scene: Scene, course: CourseRuntime,
  mat: (color: string) => StandardMaterial, casters: AbstractMesh[]) {
  const fans = course.definition.blowers ?? [];
  if (!fans.length) return () => {};
  const gustMaterial = new StandardMaterial('wind streaks', scene);
  gustMaterial.disableLighting = true;
  gustMaterial.emissiveColor = Color3.FromHexString('#d7ffec');
  gustMaterial.alpha = 0.68;
  gustMaterial.backFaceCulling = false;
  const gust = new Mesh('wind arrow', scene);
  const arrow = new VertexData();
  arrow.positions = [-1.4, 0, -0.07, 0.22, 0, -0.07, 0.05, 0, -0.28,
    0.68, 0, 0, 0.05, 0, 0.28, 0.22, 0, 0.07, -1.4, 0, 0.07];
  arrow.indices = [0, 1, 5, 0, 5, 6, 2, 3, 1, 1, 3, 5, 5, 3, 4];
  arrow.applyToMesh(gust); gust.material = gustMaterial;

  const assemblies = fans.map((fan, index) => {
    const direction = Math.sign(fan.acceleration);
    const bank = course.center(fan.z) - direction * course.halfWidth(fan.z);
    const stand = MeshBuilder.CreateBox('blower pedestal', { width: 1.65, depth: 2.8, height: 1.7 }, scene);
    stand.position.set(bank - direction * 0.65, 0.65, fan.z);
    stand.material = mat('#51676a');
    const barrel = MeshBuilder.CreateCylinder('blower housing', {
      diameterTop: 3.85, diameterBottom: 3.3, height: 1.05, tessellation: 16,
    }, scene);
    barrel.position.set(bank, 2.05, fan.z); barrel.rotation.z = -direction * Math.PI / 2;
    barrel.material = mat('#34565a');
    const rim = MeshBuilder.CreateTorus('blower brass rim', { diameter: 3.63, thickness: 0.28, tessellation: 24 }, scene);
    rim.position.set(bank + direction * 0.62, 2.05, fan.z);
    rim.rotation.z = Math.PI / 2; rim.material = mat('#efae59');
    const rotor = new TransformNode('blower rotor', scene);
    rotor.position.set(bank + direction * 0.65, 2.05, fan.z);
    const hub = MeshBuilder.CreateSphere('blower hub', { diameter: 0.76, segments: 8 }, scene);
    hub.parent = rotor; hub.material = mat('#eab16c');
    casters.push(stand, barrel, rim, hub);
    for (let i = 0; i < 5; i++) {
      const angle = i * Math.PI * 2 / 5;
      const blade = MeshBuilder.CreateSphere('blower blade', { diameter: 1, segments: 6 }, scene);
      blade.parent = rotor; blade.scaling.set(0.26, 1.38, 0.53);
      blade.position.set(0, Math.cos(angle) * 0.93, Math.sin(angle) * 0.93);
      blade.rotation.x = angle + 0.23; blade.material = mat('#88c6b6');
      casters.push(blade);
    }
    const streaks = Array.from({ length: 9 }, (_, i) => {
      const mesh = index === 0 && i === 0 ? gust : gust.createInstance('wind arrow');
      mesh.rotation.y = direction === 1 ? 0 : Math.PI;
      const row = i % 3;
      mesh.position.z = fan.z + (row - 1) * fan.halfSpan * 0.65;
      const w = course.halfWidth(mesh.position.z), c = course.center(mesh.position.z);
      return { mesh, from: c - direction * (w - 0.6), travel: direction * (2 * w - 1.2),
        phase: Math.floor(i / 3) / 3 + row * 0.11 };
    });
    return { rotor, streaks, speed: fan.acceleration, index };
  });
  const update = (elapsed: number) => {
    for (const { rotor, streaks, speed, index } of assemblies) {
      const factor = course.blowerFactorAt(index, elapsed);
      const effectiveSpeed = speed * factor;
      rotor.rotation.x = elapsed * effectiveSpeed * 2;
      for (const { mesh, from, travel, phase } of streaks) {
        const t = (elapsed * Math.abs(effectiveSpeed) * 0.12 + phase) % 1;
        mesh.position.x = from + travel * t;
        mesh.position.y = 0.4 + (1 - t) * 0.7;
        mesh.scaling.setAll(Math.min(1, t * 9, (1 - t) * 9));
      }
    }
  };
  update(0);
  return update;
}
