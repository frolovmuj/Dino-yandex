import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { FireState } from '../game/fire.ts';

export function createFireEffects(scene: Scene, mouth: TransformNode) {
  const material = (name: string, hex: string, alpha: number) => {
    const mat = new StandardMaterial(name, scene);
    mat.emissiveColor = Color3.FromHexString(hex); mat.diffuseColor = mat.emissiveColor;
    mat.disableLighting = true; mat.alpha = alpha; mat.backFaceCulling = false; mat.disableDepthWrite = true; return mat;
  };
  const outerMat = material('fire orange glow', '#ff6b24', 0.65);
  const yellowMat = material('fire golden core', '#ffc543', 0.9);
  const coreMat = material('fire hot center', '#fff1a0', 1);
  const ashMat = material('ash grey', '#777c79', 0.65);
  const flame = new TransformNode('mouth-flame', scene); flame.parent = mouth;
  const makeFlame = (name: string, length: number, width: number, mat: StandardMaterial) => {
    const mesh = MeshBuilder.CreateCylinder(name, { diameterTop: 0, diameterBottom: width, height: length, tessellation: 10 }, scene);
    mesh.parent = flame; mesh.position.z = length / 2; mesh.rotation.x = Math.PI / 2; mesh.material = mat; return mesh;
  };
  makeFlame('flame-orange', 5.2, 1.1, outerMat);
  makeFlame('flame-yellow', 3.8, 0.77, yellowMat);
  makeFlame('flame-core', 2.1, 0.42, coreMat);
  const glow = MeshBuilder.CreateSphere('mouth glow', { diameter: 0.7, segments: 10 }, scene);
  glow.parent = flame; glow.position.z = 0.15; glow.material = coreMat;
  const tongues = Array.from({ length: 7 }, (_, i) => {
    const mesh = MeshBuilder.CreateSphere('flickering flame tongue', { diameter: 1, segments: 7 }, scene);
    mesh.parent = flame; mesh.material = i % 2 ? yellowMat : coreMat;
    const radius = 0.66 - i * 0.065;
    mesh.scaling.set(radius, radius, 1.1 - i * 0.08); mesh.position.z = 0.5 + i * 0.5;
    return { mesh, radius, offset: i };
  });
  const sparks = Array.from({ length: 18 }, (_, i) => {
    const mesh = MeshBuilder.CreateSphere('fire spark', { diameter: 0.16, segments: 5 }, scene);
    mesh.material = i % 2 ? yellowMat : outerMat; mesh.isVisible = false;
    return { mesh, age: 1, velocity: Vector3.Zero() };
  });
  const ashes = Array.from({ length: 18 }, (_, i) => {
    const mesh = MeshBuilder.CreateSphere('ash puff', { diameter: 0.16, segments: 5 }, scene);
    mesh.material = ashMat; mesh.isVisible = false;
    return { mesh, age: 2, velocity: Vector3.Zero(), offset: i };
  });
  let t = 0, sparkTimer = 0, sparkIndex = 0, lastAshId = 0, ashOpen = 0;
  const origin = Vector3.Zero(), direction = new Vector3(0, 0, 1), forward = new Vector3(0, 0, 1);
  return {
    setMouth(next: TransformNode) { mouth = next; flame.parent = next; },
    reset() {
      for (const particle of [...sparks, ...ashes]) { particle.age = 2; particle.mesh.isVisible = false; }
      ashOpen = 0; lastAshId = 0; sparkTimer = 0; flame.setEnabled(false);
    },
    mouthOpen() { return ashOpen; },
    update(fire: FireState, active: boolean, dt: number) {
      t += dt; sparkTimer += dt; ashOpen = Math.max(0, ashOpen - dt * 2.5);
      mouth.computeWorldMatrix(true); origin.copyFrom(mouth.getAbsolutePosition());
      Vector3.TransformNormalToRef(forward, mouth.getWorldMatrix(), direction); direction.normalize();
      flame.setEnabled(active);
      if (active) {
        const brightness = fire.intensity;
        const flicker = 1 + Math.sin(t * 39) * 0.045 + Math.sin(t * 67) * 0.035;
        flame.scaling.set((0.4 + brightness * 0.6) * flicker, (0.4 + brightness * 0.6) * flicker, (0.25 + brightness * 0.75) * flicker);
        outerMat.alpha = 0.15 + brightness * 0.5; yellowMat.alpha = 0.2 + brightness * 0.7; coreMat.alpha = 0.3 + brightness * 0.7;
        for (const tongue of tongues) {
          tongue.mesh.position.x = Math.sin(t * 23 + tongue.offset * 1.7) * 0.12;
          tongue.mesh.position.y = Math.cos(t * 19 + tongue.offset * 1.3) * 0.1;
          tongue.mesh.scaling.x = tongue.radius * (1 + Math.sin(t * 31 + tongue.offset) * 0.16);
        }
        if (sparkTimer > 0.025 && dt > 0) {
          sparkTimer = 0; const spark = sparks[sparkIndex++ % sparks.length]; spark.age = 0;
          spark.mesh.position.copyFrom(origin);
          spark.velocity.copyFrom(direction).scaleInPlace(3 + brightness * 3);
          spark.velocity.x += Math.sin(sparkIndex * 2.3) * 0.7; spark.velocity.y += Math.cos(sparkIndex * 3.2) * 0.7;
          spark.mesh.isVisible = true;
        }
      }
      if (fire.ashId > lastAshId) {
        ashOpen = 1;
        for (const ash of ashes) {
          ash.age = 0; ash.mesh.isVisible = true; ash.mesh.position.copyFrom(origin);
          ash.velocity.copyFrom(direction).scaleInPlace(1.3 + (ash.offset % 4) * 0.3);
          ash.velocity.x += Math.sin(ash.offset * 2.4) * 0.7; ash.velocity.z += Math.cos(ash.offset * 2.7) * 0.7;
          ash.velocity.y = 0.5 + (ash.offset % 3) * 0.2;
        }
      }
      lastAshId = fire.ashId;
      for (const spark of sparks) {
        spark.age += dt;
        if (spark.age > 0.45) { spark.mesh.isVisible = false; continue; }
        spark.mesh.position.addInPlaceFromFloats(spark.velocity.x * dt, spark.velocity.y * dt, spark.velocity.z * dt);
        spark.mesh.scaling.setAll(1.2 - spark.age * 1.8); spark.mesh.visibility = 1 - spark.age / 0.45;
      }
      for (const ash of ashes) {
        ash.age += dt;
        if (ash.age > 1.1) { ash.mesh.isVisible = false; continue; }
        ash.mesh.position.addInPlaceFromFloats(ash.velocity.x * dt, ash.velocity.y * dt, ash.velocity.z * dt);
        ash.mesh.scaling.setAll(0.5 + ash.age * 2); ash.mesh.visibility = 1 - ash.age / 1.1;
      }
    },
  };
}
