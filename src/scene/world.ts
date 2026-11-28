import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Scene } from '@babylonjs/core/scene';
import { channelCenter, channelHalfWidth, COURSE_LENGTH, ROCKS, GATE_Z, GATE_HALF_LENGTH, GATE_SPEED, CHECKPOINT_Z, FINISH_Z } from '../game/course';

export function createWorld(scene: Scene) {
  const materials = new Map<string, StandardMaterial>();
  const mat = (color: string) => {
    if (materials.has(color)) return materials.get(color)!;
    const m = new StandardMaterial(color, scene); m.diffuseColor = Color3.FromHexString(color);
    m.specularColor = Color3.Black(); materials.set(color, m); return m;
  };
  function strip(name: string, side: number, start: number, end: number, y1: number, y2: number, color: string) {
    const positions: number[] = [], indices: number[] = [], normals: number[] = [];
    for (let z = -20, i = 0; z <= COURSE_LENGTH + 30; z += 2, i++) {
      const c = channelCenter(z), w = channelHalfWidth(z);
      positions.push(c + side * (w + start), y1, z, c + side * (w + end), y2, z);
      if (i) { const k = i * 2; indices.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    }
    VertexData.ComputeNormals(positions, indices, normals);
    if (normals[1] < 0) for (let i = 0; i < normals.length; i++) normals[i] *= -1;
    const data = new VertexData(); data.positions = positions; data.indices = indices; data.normals = normals;
    const mesh = new Mesh(name, scene); data.applyToMesh(mesh); mesh.material = mat(color); mesh.material.backFaceCulling = false;
  }
  for (const side of [-1, 1]) {
    strip('ochre shore', side, 0, 0.7, 0.06, 0.48, '#efbb7c');
    strip('soft grassy lip', side, 0.7, 1.1, 0.48, 0.72, '#a6cf67');
    strip('green bank', side, 1.1, 3.5, 0.72, 0.72, '#bedb85');
    strip('terracotta cliff', side, 3.5, 4.1, 0.72, 2.2, '#db8e70');
    strip('peach plateau', side, 4.1, 45, 2.2, 2.2, '#e9ad87');
  }
  const water = MeshBuilder.CreateGround('river', { width: 60, height: COURSE_LENGTH + 90, subdivisions: 1 }, scene);
  water.position.z = COURSE_LENGTH / 2;
  const waterMat = new ShaderMaterial('river shader', scene, {
    vertexSource: `precision highp float; attribute vec3 position; uniform mat4 worldViewProjection; uniform mat4 world; varying vec3 vWorld;
    void main(){vWorld=(world*vec4(position,1.)).xyz; gl_Position=worldViewProjection*vec4(position,1.);}`,
    fragmentSource: `precision highp float; varying vec3 vWorld; uniform float time;
    void main(){vec2 p=vWorld.xz; float wave=sin(p.y*1.7-time*1.4+sin(p.x*2.1))*.5+.5;
    float streak=smoothstep(.95,1.,sin(p.x*3.8+sin(p.y*.9-time)))*smoothstep(.5,.95,sin(p.y*2.8-time*1.8));
    vec3 col=mix(vec3(.13,.66,.71),vec3(.24,.78,.79),wave*.4); col=mix(col,vec3(.68,.93,.87),streak*.3);
    gl_FragColor=vec4(col,1.);}`,
  }, { attributes: ['position'], uniforms: ['worldViewProjection', 'world', 'time'] });
  water.material = waterMat;
  const rng = (n: number) => { const a = Math.sin(n * 127.1 + 43.7) * 43758.5453; return a - Math.floor(a); };
  function sphere(name: string, x: number, y: number, z: number, scale: number[], color: string, segments = 5) {
    const mesh = MeshBuilder.CreateSphere(name, { diameter: 1, segments }, scene);
    mesh.position.set(x, y, z); mesh.scaling.set(scale[0], scale[1], scale[2]); mesh.material = mat(color); return mesh;
  }
  for (let i = 0; i < 88; i++) {
    const z = -8 + i * 2.9, side = i % 2 ? 1 : -1;
    const x = channelCenter(z) + side * (channelHalfWidth(z) + 5.6 + rng(i) * 9);
    const height = 1.5 + rng(i + 1) * 1.5;
    const trunk = MeshBuilder.CreateCylinder('tree trunk', { diameterTop: 0.22, diameterBottom: 0.4, height, tessellation: 5 }, scene);
    trunk.position.set(x, 2.2 + height / 2, z); trunk.material = mat('#9f7054');
    sphere('tree crown', x, 2.2 + height + 0.3, z, [2.6, 2.9, 2.5], i % 3 ? '#91b95c' : '#698f52');
    if (i % 3 === 0) sphere('shore shrub', channelCenter(z) + side * (channelHalfWidth(z) + 2), 0.94, z + 1.5, [1.5, 0.8, 1.1], '#83b455');
  }
  for (const [i, rock] of ROCKS.entries()) {
    const mesh = sphere('river rock', rock.x, 0.38, rock.z, [rock.radius * 2, rock.radius * 1.1, rock.radius * 1.9], i % 2 ? '#8faaa1' : '#789d94');
    mesh.rotation.set(0.08, i * 1.4, 0.1);
    sphere('rock moss', rock.x - 0.2, rock.radius * 0.53, rock.z, [rock.radius * 1.25, 0.18, rock.radius], '#b3d07a');
  }
  // Painted route markers are deliberately sparse, leaving the water readable.
  for (let z = 18; z < FINISH_Z; z += 23) {
    const center = channelCenter(z);
    for (const side of [-1, 1]) {
      const x = center + side * (channelHalfWidth(z) - 0.55);
      const buoy = MeshBuilder.CreateCylinder('channel buoy', { diameterTop: 0.25, diameterBottom: 0.38, height: 0.6, tessellation: 10 }, scene);
      buoy.position.set(x, 0.27, z); buoy.material = mat(side === 1 ? '#e98a68' : '#fff2ca');
      const hoop = MeshBuilder.CreateTorus('buoy stripe', { diameter: 0.31, thickness: 0.08, tessellation: 12 }, scene);
      hoop.position.set(x, 0.35, z); hoop.material = mat('#fff8e0');
    }
  }
  const gate = MeshBuilder.CreateBox('rotating coral hazard', { width: GATE_HALF_LENGTH * 2, height: 0.58, depth: 0.75 }, scene);
  gate.position.set(channelCenter(GATE_Z), 0.55, GATE_Z); gate.material = mat('#ec7a73');
  for (let i = -4; i <= 4; i++) {
    const spike = MeshBuilder.CreateCylinder('gate warning tooth', { diameterTop: 0, diameterBottom: 0.45, height: 0.55, tessellation: 3 }, scene);
    spike.parent = gate; spike.position.set(i * 1.08, 0.52, 0); spike.material = mat('#fff2d2');
  }
  const hub = MeshBuilder.CreateCylinder('gate hub', { diameter: 0.75, height: 1.2, tessellation: 12 }, scene);
  hub.position.set(channelCenter(GATE_Z), 0.4, GATE_Z); hub.material = mat('#d75b58');
  const checkpoint = MeshBuilder.CreateTorus('checkpoint ring', { diameter: 3.6, thickness: 0.13, tessellation: 48 }, scene);
  checkpoint.position.set(channelCenter(CHECKPOINT_Z), 0.12, CHECKPOINT_Z); checkpoint.material = mat('#ffe2a0');
  const flag = (z: number, color: string) => {
    for (const side of [-1, 1]) {
      const x = channelCenter(z) + side * (channelHalfWidth(z) - 0.5);
      const pole = MeshBuilder.CreateCylinder('finish pole', { diameter: 0.17, height: 5.2, tessellation: 8 }, scene);
      pole.position.set(x, 2.4, z); pole.material = mat('#fff0ca');
      sphere('pole top', x, 5.07, z, [0.36, 0.36, 0.36], color);
      const pennant = MeshBuilder.CreateBox('flag pennant', { width: 1.4, height: 0.8, depth: 0.08 }, scene);
      pennant.position.set(x - side * 0.65, 4.4, z); pennant.material = mat(color);
    }
  };
  flag(CHECKPOINT_Z, '#efb85f'); flag(FINISH_Z, '#e99178');
  for (let i = -6; i <= 6; i++) {
    const tile = MeshBuilder.CreateBox('finish checker', { width: 1.25, height: 0.025, depth: 1.1 }, scene);
    tile.position.set(channelCenter(FINISH_Z) + i * 1.25, 0.035, FINISH_Z); tile.material = mat(i % 2 ? '#fff2ce' : '#356e6b');
  }
  return { update(time: number, elapsed: number, activeCheckpoint: boolean) {
    waterMat.setFloat('time', time); gate.rotation.y = -elapsed * GATE_SPEED;
    checkpoint.scaling.setAll(activeCheckpoint ? 0.78 : 1 + Math.sin(time * 2) * 0.04);
    checkpoint.visibility = activeCheckpoint ? 0.3 : 0.9;
  } };
}
