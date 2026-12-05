// "The dinosaur pops": the target swells like a balloon, then bursts into confetti in the dino palette,
// a shock ring, white puffs and a flying purple party hat. Pass the dino's `rider` node as the target.
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import type { Scene } from '@babylonjs/core/scene.js';

export function createPopEffect(scene: Scene) {
  const mat = (hex: number, glow = 0.3) => {
    const c = Color3.FromInts((hex >> 16) & 255, (hex >> 8) & 255, hex & 255);
    const m = new StandardMaterial('pop', scene); m.diffuseColor = c; m.emissiveColor = c.scale(glow); m.specularColor = Color3.Black(); return m;
  };
  const palette = [0x5fcf6b, 0xf6e7a6, 0xff9f43, 0xff7f9d, 0x7b5cff].map(h => mat(h));
  const white = mat(0xffffff, 0.6);
  const root = new TransformNode('pop-effect', scene);
  const shards = Array.from({ length: 30 }, (_, i) => {
    const mesh = MeshBuilder.CreateBox('pop-confetti', { width: 0.24, height: 0.05, depth: 0.15 }, scene);
    mesh.parent = root; mesh.material = palette[i % 5]; mesh.setEnabled(false);
    return { mesh, vel: new Vector3(), spin: new Vector3() };
  });
  const puffs = Array.from({ length: 8 }, () => {
    const mesh = MeshBuilder.CreateSphere('pop-puff', { diameter: 1, segments: 8 }, scene);
    mesh.parent = root; mesh.material = white; mesh.setEnabled(false);
    return { mesh, vel: new Vector3() };
  });
  const ring = MeshBuilder.CreateTorus('pop-ring', { diameter: 1, thickness: 0.07, tessellation: 40 }, scene);
  ring.parent = root; ring.material = white; ring.setEnabled(false);
  const hat = new TransformNode('pop-hat', scene); hat.parent = root; hat.setEnabled(false);
  const hatCone = MeshBuilder.CreateCylinder('pop-hat-cone', { diameterTop: 0, diameterBottom: 0.44, height: 0.5, tessellation: 16 }, scene);
  hatCone.parent = hat; hatCone.material = palette[4];
  const pompom = MeshBuilder.CreateSphere('pop-hat-pompom', { diameter: 0.12, segments: 8 }, scene);
  pompom.parent = hat; pompom.position.y = 0.27; pompom.material = palette[2];
  const hatVel = new Vector3();

  const INFLATE = 0.24;
  let phase: 'idle' | 'inflate' | 'burst' | 'done' = 'idle', t = 0, target: TransformNode | null = null;
  const baseScale = new Vector3(1, 1, 1);

  function burst() {
    target!.computeWorldMatrix(true);
    const o = target!.getAbsolutePosition().clone(); o.y += 0.9;
    target!.setEnabled(false); target!.rotation.z = 0;
    for (const s of shards) {
      const a = Math.random() * Math.PI * 2, up = Math.random(), sp = 3.5 + Math.random() * 3.5;
      s.mesh.setEnabled(true); s.mesh.position.copyFrom(o); s.mesh.visibility = 1; s.mesh.scaling.setAll(0.8 + Math.random() * 0.6);
      s.vel.set(Math.cos(a) * sp * (1 - up * 0.3), 3 + up * 4, Math.sin(a) * sp * (1 - up * 0.3));
      s.spin.set(Math.random() * 20, Math.random() * 20, Math.random() * 20);
    }
    puffs.forEach((p, i) => {
      const a = i / puffs.length * Math.PI * 2;
      p.mesh.setEnabled(true); p.mesh.position.copyFrom(o); p.mesh.visibility = 0.7; p.mesh.scaling.setAll(0.5);
      p.vel.set(Math.cos(a) * 2.2, 0.8 + (i % 3) * 0.4, Math.sin(a) * 2.2);
    });
    ring.setEnabled(true); ring.position.set(o.x, 0.12, o.z); ring.scaling.setAll(0.6); ring.visibility = 1;
    hat.setEnabled(true); hat.position.set(o.x, o.y + 0.9, o.z); hat.rotation.set(0, 0, 0);
    hatVel.set((Math.random() - 0.5) * 3, 8, (Math.random() - 0.5) * 3);
    phase = 'burst'; t = 0;
  }
  function hideAll() {
    for (const s of shards) s.mesh.setEnabled(false);
    for (const p of puffs) p.mesh.setEnabled(false);
    ring.setEnabled(false); hat.setEnabled(false);
  }
  return {
    get active() { return phase === 'inflate' || phase === 'burst'; },
    get done() { return phase === 'done'; },
    start(node: TransformNode) {
      if (phase !== 'idle') return;
      target = node; baseScale.copyFrom(node.scaling); phase = 'inflate'; t = 0;
    },
    reset() { // bring the dinosaur back (call on restart)
      hideAll(); phase = 'idle';
      if (target) { target.setEnabled(true); target.scaling.copyFrom(baseScale); target.rotation.z = 0; target = null; }
    },
    update(dt: number) {
      dt = Math.min(dt, 0.05);
      if (phase === 'inflate') {
        t += dt; const k = Math.min(1, t / INFLATE);
        target!.scaling.set(baseScale.x * (1 + 0.4 * k * k), baseScale.y * (1 + 0.4 * k * k), baseScale.z * (1 + 0.4 * k * k));
        target!.rotation.z = Math.sin(t * 80) * 0.06 * k;
        if (k >= 1) burst();
      } else if (phase === 'burst') {
        t += dt;
        for (const s of shards) {
          s.vel.y -= 14 * dt; s.mesh.position.addInPlace(s.vel.scale(dt));
          s.mesh.rotation.x += s.spin.x * dt; s.mesh.rotation.y += s.spin.y * dt; s.mesh.rotation.z += s.spin.z * dt;
          if (s.mesh.position.y < 0.05) { s.mesh.position.y = 0.05; s.vel.set(0, 0, 0); s.spin.set(0, 0, 0); }
          s.mesh.visibility = t < 0.9 ? 1 : Math.max(0, 1 - (t - 0.9) / 0.5);
        }
        for (const p of puffs) {
          p.mesh.position.addInPlace(p.vel.scale(dt)); p.vel.scaleInPlace(0.92);
          p.mesh.scaling.setAll(0.5 + t * 2.5); p.mesh.visibility = Math.max(0, 0.7 - t);
        }
        ring.scaling.setAll(0.6 + t * 16); ring.visibility = Math.max(0, 1 - t / 0.4);
        hatVel.y -= 16 * dt; hat.position.addInPlace(hatVel.scale(dt)); hat.rotation.z += 9 * dt; hat.rotation.x += 5 * dt;
        if (hat.position.y < 0.1) { hat.position.y = 0.1; hatVel.set(0, 0, 0); }
        if (t > 1.6) { hideAll(); phase = 'done'; }
      }
    },
  };
}
