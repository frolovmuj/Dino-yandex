import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/core/Meshes/instancedMesh';
import type { Scene } from '@babylonjs/core/scene';
import { channelCenter, channelHalfWidth, COURSE_LENGTH, ROCKS, GATE_Z, GATE_HALF_LENGTH, GATE_SPEED, CHECKPOINT_Z, FINISH_Z } from '../game/course';

type Place = (x: number, y: number, z: number, s: number | number[], ry?: number, rz?: number, rx?: number) => AbstractMesh;
type Layer = { o: number; y: number; w: number; g: number; c: string };

export function createWorld(scene: Scene) {
  const casters: AbstractMesh[] = [];
  const materials = new Map<string, StandardMaterial>();
  const mat = (color: string, twoSided = false) => {
    const key = twoSided ? color + '/2' : color;
    if (materials.has(key)) return materials.get(key)!;
    const m = new StandardMaterial(key, scene); m.diffuseColor = Color3.FromHexString(color);
    m.specularColor = Color3.Black(); m.backFaceCulling = !twoSided; materials.set(key, m); return m;
  };

  // ---------- deterministic noise ----------
  const rng = (n: number) => { const a = Math.sin(n * 127.1 + 43.7) * 43758.5453; return a - Math.floor(a); };
  const hash3 = (x: number, y: number, z: number) => { const a = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return a - Math.floor(a) - 0.5; };
  const wob = (z: number, g: number) => Math.sin(z * 0.17 + g * 2.3) * 0.55 + Math.sin(z * 0.41 + g * 5.1) * 0.3 + Math.sin(z * 0.87 + g * 1.7) * 0.15;
  const bump = (x: number, z: number) => Math.sin(x * 0.21 + z * 0.13) * 0.5 + Math.sin(x * 0.07 - z * 0.19 + 2) * 0.5;
  const pick = (r: number) => (r < 0.42 ? 0 : r < 0.62 ? 1 : r < 0.8 ? 2 : r < 0.9 ? 3 : r < 0.96 ? 4 : 5);

  // Roughen a low-poly mesh: every vertex moves by a hash of its own position, so shared corners never tear.
  function jitter(m: Mesh, amount: number) {
    const p = m.getVerticesData(VertexBuffer.PositionKind)!;
    for (let i = 0; i < p.length; i += 3) {
      const d = 1 + hash3(p[i], p[i + 1], p[i + 2]) * amount; p[i] *= d; p[i + 1] *= d; p[i + 2] *= d;
    }
    m.updateVerticesData(VertexBuffer.PositionKind, p);
    const n: number[] = []; VertexData.ComputeNormals(p, m.getIndices()!, n); m.updateVerticesData(VertexBuffer.NormalKind, n);
    return m;
  }
  // First call builds the source mesh in place, later calls make instances of it (cheap, and instances still cast shadows).
  function scatter(make: () => Mesh): Place {
    let src: Mesh | undefined;
    return (x, y, z, s, ry = 0, rz = 0, rx = 0) => {
      const m: AbstractMesh = src ? src.createInstance('i') : (src = make());
      m.position.set(x, y, z); if (typeof s === 'number') m.scaling.setAll(s); else m.scaling.set(s[0], s[1], s[2]);
      m.rotation.set(rx, ry, rz); m.freezeWorldMatrix(); return m;
    };
  }
  const blobSource = (name: string, color: string, amount: number, caster = true) => () => {
    const m = MeshBuilder.CreateIcoSphere(name, { radius: 0.5, subdivisions: 2, flat: true }, scene);
    jitter(m, amount); m.material = mat(color); if (caster) casters.push(m); return m;
  };

  // ---------- terrain: stepped canyon wall ----------
  // o = distance from the water edge, y = height, w = wobble amplitude, g = wobble group, c = colour of the band ending here.
  // Boundaries in one group wobble together, so a riser keeps its thickness and never folds over.
  const L: Layer[] = [
    { o: 0, y: 0.06, w: 0, g: 0, c: '' },
    { o: 0.7, y: 0.44, w: 0.2, g: 1, c: '#efbb7c' },   // beach
    { o: 1.5, y: 0.72, w: 0.25, g: 2, c: '#b9d06b' },  // grassy lip
    { o: 3.4, y: 0.78, w: 0.7, g: 3, c: '#bedb85' },   // bank (trees, nests, tracks live here)
    { o: 3.55, y: 1.25, w: 0.7, g: 3, c: '#d98a6b' },
    { o: 3.7, y: 1.75, w: 0.7, g: 3, c: '#eab596' },   // cliff 1
    { o: 5.6, y: 1.8, w: 0.8, g: 4, c: '#e8b08a' },    // ledge 1
    { o: 5.75, y: 2.25, w: 0.8, g: 4, c: '#cc7556' },
    { o: 5.9, y: 2.7, w: 0.8, g: 4, c: '#e3a283' },    // cliff 2
    { o: 7.9, y: 2.75, w: 0.9, g: 5, c: '#ecb893' },   // ledge 2
    { o: 8.05, y: 3.2, w: 0.9, g: 5, c: '#bd6a50' },
    { o: 8.2, y: 3.7, w: 0.9, g: 5, c: '#d99375' },    // cliff 3
    { o: 11, y: 3.75, w: 1.0, g: 6, c: '#f0c49e' },    // top ledge
  ];
  const TOP = L.length - 1, YT = L[TOP].y;
  const edgeX = (side: number, i: number, z: number) =>
    channelCenter(z) + side * (channelHalfWidth(z) + L[i].o + L[i].w * wob(z, L[i].g + (side > 0 ? 20 : 0)));
  const bankPoint = (side: number, z: number, r: number) => {
    const a = edgeX(side, 2, z), b = edgeX(side, 3, z); return { x: a + (b - a) * r, y: L[2].y + (L[3].y - L[2].y) * r };
  };

  const vertexMat = mat('#ffffff', true);
  // faceX: the direction the surface should face (flips triangle winding if needed), then flat-shades it.
  function terrain(name: string, pos: number[], idx: number[], col: number[], faceX: number) {
    const nor: number[] = []; VertexData.ComputeNormals(pos, idx, nor);
    let s = 0; for (let i = 0; i < nor.length; i += 3) s += nor[i] * faceX + nor[i + 1];
    if (s < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    VertexData.ComputeNormals(pos, idx, nor);
    const data = new VertexData(); data.positions = pos; data.indices = idx; data.normals = nor; data.colors = col;
    const mesh = new Mesh(name, scene); data.applyToMesh(mesh);
    mesh.convertToFlatShadedMesh(); mesh.material = vertexMat; mesh.receiveShadows = true; return mesh;
  }
  for (const side of [-1, 1]) {
    const pos: number[] = [], idx: number[] = [], col: number[] = [];
    for (let s = 1; s < L.length; s++) {
      const base = pos.length / 3, c = Color3.FromHexString(L[s].c);
      const riser = L[s].y - L[s - 1].y > 0.3, nextRiser = s + 1 < L.length && L[s + 1].y - L[s].y > 0.3;
      for (let z = -20, r = 0; z <= COURSE_LENGTH + 30; z += 2, r++) {
        const sh = 0.96 + 0.08 * rng(r * 1.31 + s * 7.7); // gentle per-row shade
        for (const b of [s - 1, s]) {
          const k = sh * (riser ? (b === s ? 1.05 : 0.8) : (b === s && nextRiser ? 0.88 : 1)); // baked AO
          pos.push(edgeX(side, b, z), L[b].y, z); col.push(Math.min(1, c.r * k), Math.min(1, c.g * k), Math.min(1, c.b * k), 1);
        }
        if (r) { const k = base + r * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
      }
    }
    terrain('canyon wall', pos, idx, col, -side * 0.5);
  }
  // plateau: gently rolling, with colour patches instead of one flat fill
  const D = [0, 3, 7, 12, 18, 25, 33, 42, 52];
  const plateauY = (d: number, x: number, z: number) => YT + bump(x, z) * 0.45 * Math.min(1, d / 6);
  const pal = ['#ecb893', '#e3a47e', '#f2c7a3'].map(c => Color3.FromHexString(c));
  for (const side of [-1, 1]) {
    const pos: number[] = [], idx: number[] = [], col: number[] = [];
    for (let z = -20, r = 0; z <= COURSE_LENGTH + 30; z += 2, r++) {
      for (let j = 0; j < D.length; j++) {
        const x = edgeX(side, TOP, z) + side * D[j];
        pos.push(x, plateauY(D[j], x, z), z);
        const t = (Math.sin(x * 0.11 + z * 0.07) + Math.sin(x * 0.05 - z * 0.13 + 1) + 2) / 4;
        const c = t < 0.5 ? Color3.Lerp(pal[0], pal[1], t * 2) : Color3.Lerp(pal[0], pal[2], (t - 0.5) * 2);
        col.push(c.r, c.g, c.b, 1);
      }
      if (r) for (let j = 0; j < D.length - 1; j++) { const a = (r - 1) * D.length + j, b = r * D.length + j; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    terrain('plateau', pos, idx, col, 0);
  }
  const plateauPoint = (side: number, z: number, d: number) => { const x = edgeX(side, TOP, z) + side * d; return { x, y: plateauY(d, x, z) }; };

  // ---------- water: follows the channel, deeper in the middle, foam on shores and rocks ----------
  const COLS = 11, wp: number[] = [], we: number[] = [], wi: number[] = [];
  for (let z = -20, r = 0; z <= COURSE_LENGTH + 30; z += 2, r++) {
    const c = channelCenter(z), w = channelHalfWidth(z);
    for (let j = 0; j < COLS; j++) { const x = c + (j / (COLS - 1) * 2 - 1) * (w + 0.8); wp.push(x, 0, z); we.push(w - Math.abs(x - c)); }
    if (r) for (let j = 0; j < COLS - 1; j++) { const a = (r - 1) * COLS + j, b = r * COLS + j; wi.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const water = new Mesh('river', scene);
  { const vd = new VertexData(); vd.positions = wp; vd.indices = wi; vd.applyToMesh(water); water.setVerticesData('edge', we, false, 1); }
  const waterMat = new ShaderMaterial('river shader', scene, {
    vertexSource: `precision highp float; attribute vec3 position; attribute float edge; uniform mat4 worldViewProjection; uniform mat4 world;
    varying vec3 vWorld; varying float vEdge;
    void main(){ vWorld=(world*vec4(position,1.)).xyz; vEdge=edge; gl_Position=worldViewProjection*vec4(position,1.); }`,
    fragmentSource: `precision highp float; varying vec3 vWorld; varying float vEdge;
    uniform float time, fogStart, fogEnd, rockCount; uniform vec3 cameraPosition, fogColor; uniform vec3 rocks[96];
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y); }
    void main(){
      vec2 p=vWorld.xz;
      vec3 col=mix(vec3(.64,.91,.80),vec3(.24,.74,.77),smoothstep(0.,1.8,vEdge));
      col=mix(col,vec3(.08,.47,.60),smoothstep(1.5,7.,vEdge));
      col*=.92+.16*n(vec2(p.x*.5,p.y*.12-time*.3));
      float streak=smoothstep(.72,1.,n(vec2(p.x*1.4,p.y*.18-time*1.0)))*(.25+.45*smoothstep(0.,4.,vEdge));
      col=mix(col,vec3(.80,.97,.92),streak*.32);
      float cs=abs(n(p*1.7+vec2(time*.15,-time*.3))-.5)*2.;
      col+=smoothstep(.82,1.,1.-cs)*.07*(1.-smoothstep(0.,3.,vEdge));
      float fe=vEdge+(n(vec2(p.y*1.5+time*.4,p.x))-.5)*.6;
      float foam=(1.-smoothstep(.1,.7,fe))*(.6+.4*n(p*5.+time*.6));
      float rf=0.;
      for(int i=0;i<96;i++){ if(float(i)>=rockCount) break; vec3 r=rocks[i];
        float e=length(p-r.xy)-r.z; rf=max(rf,1.-smoothstep(.1,.9,e+(n(p*2.5+time*.3)-.5)*.5)); }
      col=mix(col,vec3(1.),clamp(max(foam,rf*.9),0.,1.)*.85);
      float f=clamp((fogEnd-length(vWorld-cameraPosition))/(fogEnd-fogStart),0.,1.);
      gl_FragColor=vec4(mix(fogColor,col,f),1.);
    }`,
  }, { attributes: ['position', 'edge'], uniforms: ['worldViewProjection', 'world', 'time', 'cameraPosition', 'fogColor', 'fogStart', 'fogEnd', 'rocks', 'rockCount'] });
  waterMat.backFaceCulling = false;
  const rockData: number[] = []; for (const r of ROCKS.slice(0, 96)) rockData.push(r.x, r.z, r.radius);
  const rockCount = rockData.length / 3; if (!rockData.length) rockData.push(0, 0, 0);
  waterMat.setArray3('rocks', rockData); waterMat.setFloat('rockCount', rockCount);
  waterMat.setFloat('fogStart', scene.fogStart); waterMat.setFloat('fogEnd', scene.fogEnd); waterMat.setColor3('fogColor', scene.fogColor);
  water.material = waterMat;

  // ---------- rocks: faceted, three tints, mossy caps ----------
  // Boulders, not potatoes: flat base, hard random facets, darker underneath / lighter on top, cool grey so they stand out from the warm canyon.
  const rockSource = (color: string) => () => {
    const m = MeshBuilder.CreateIcoSphere('river rock', { radius: 0.5, subdivisions: 2, flat: true }, scene);
    const p = m.getVerticesData(VertexBuffer.PositionKind)!, col: number[] = [];
    for (let i = 0; i < p.length; i += 3) {
      const d = 1 + hash3(p[i], p[i + 1], p[i + 2]) * 0.7;
      p[i] *= d; p[i + 2] *= d; p[i + 1] = Math.max(p[i + 1] * d, -0.16);
      const t = Math.min(1, Math.max(0, (p[i + 1] + 0.2) / 0.6)), v = 0.68 + 0.32 * t;
      col.push(v, v, v * 1.02, 1);
    }
    m.updateVerticesData(VertexBuffer.PositionKind, p); m.setVerticesData(VertexBuffer.ColorKind, col, false, 4);
    const n: number[] = []; VertexData.ComputeNormals(p, m.getIndices()!, n); m.updateVerticesData(VertexBuffer.NormalKind, n);
    m.material = mat(color); casters.push(m); return m;
  };
  const rockPlace = ['#a9b8b6', '#93aab0', '#b8ac9a'].map(c => scatter(rockSource(c)));
  const mossPlace = scatter(() => { const m = MeshBuilder.CreateSphere('rock moss', { diameter: 1, segments: 5 }, scene); m.material = mat('#b3d07a'); return m; });
  ROCKS.forEach((rock, i) => {
    const r = rock.radius, a = i * 1.4;
    rockPlace[i % 3](rock.x, r * 0.2, rock.z, [r * 2, r * 1.5, r * 1.9], a, 0.1, 0.08);
    mossPlace(rock.x - 0.1, r * 0.88, rock.z, [r * 1.0, 0.16, r * 0.85], a);
    for (let k = 0; k < 2; k++) { // small companions: a rock reads as a cluster, not a lone potato
      const t = a + k * 2.4 + 1, s = r * (0.28 + 0.12 * k);
      rockPlace[(i + k + 1) % 3](rock.x + Math.cos(t) * r * 1.25, s * 0.2, rock.z + Math.sin(t) * r * 1.2, [s * 2, s * 1.4, s * 1.8], t);
    }
    
  });

  // ---------- plants: reeds, lily pads, groves ----------
  const reedPlace = ['#7d9a43', '#a3b85e'].map(c => scatter(() => {
    const m = MeshBuilder.CreateCylinder('reed', { diameterTop: 0, diameterBottom: 0.14, height: 1, tessellation: 4 }, scene); m.material = mat(c); return m;
  }));
  for (let i = 0; i < COURSE_LENGTH * 1.2; i++) {
    const z = -10 + rng(i) * (COURSE_LENGTH + 30), side = i % 2 ? 1 : -1, h = 0.7 + rng(i + 3) * 1.3;
    reedPlace[i % 2](channelCenter(z) + side * (channelHalfWidth(z) - 0.1 - rng(i + 7) * 0.7), h / 2 - 0.05, z, [1, h, 1], 0, (rng(i + 5) - 0.5) * 0.5);
  }
  const padPlace = scatter(() => { const m = MeshBuilder.CreateDisc('lily pad', { radius: 0.38, tessellation: 10 }, scene); m.material = mat('#7fb24a', true); return m; });
  for (let i = 0; i < COURSE_LENGTH * 0.5; i++) {
    const z = -10 + rng(i + 900) * (COURSE_LENGTH + 30), side = i % 2 ? 1 : -1;
    padPlace(channelCenter(z) + side * (channelHalfWidth(z) - 0.8 - rng(i + 910) * 2.2), 0.03, z, [0.7 + rng(i + 920) * 0.7, 0.7 + rng(i + 930) * 0.7, 1], 0, 0, Math.PI / 2);
  }
  const crownCols = ['#91b95c', '#698f52', '#a7c957', '#7aa65a', '#e3a04c', '#6fa89a'];
  const crownPlace = crownCols.map(c => scatter(blobSource('tree crown', c, 0.4)));
  const trunkPlace = scatter(() => {
    const m = MeshBuilder.CreateCylinder('tree trunk', { diameterTop: 0.55, diameterBottom: 1, height: 1, tessellation: 5 }, scene);
    m.material = mat('#9f7054'); casters.push(m); return m;
  });
  function plant(x: number, y: number, z: number, k: number) {
    const h = 1.4 + rng(k) * 1.6, cs = 2.3 + rng(k + 1) * 0.9, c = pick(rng(k + 2));
    trunkPlace(x, y + h / 2 - 0.15, z, [0.4, h + 0.3, 0.4], rng(k + 8) * 6);
    crownPlace[c](x, y + h + 0.2, z, [cs, cs * (0.9 + rng(k + 3) * 0.3), cs * 0.95], rng(k + 4) * 6);
    crownPlace[c](x + (rng(k + 5) - 0.5) * 0.6, y + h + 0.2 + cs * 0.55, z + (rng(k + 6) - 0.5) * 0.6, cs * 0.62, rng(k + 7) * 6);
  }
  const groves = Math.ceil(COURSE_LENGTH / 14) * 2; // clusters, not an even sprinkle
  for (let g = 0; g < groves; g++) {
    const side = g % 2 ? 1 : -1, zc = -10 + (g >> 1) * 14 + rng(g) * 10, dc = 3 + rng(g + 40) * 20, n = 3 + Math.floor(rng(g + 80) * 4);
    for (let k = 0; k < n; k++) {
      const z = zc + (rng(g * 9 + k) - 0.5) * 10, d = Math.max(1.2, dc + (rng(g * 9 + k + 500) - 0.5) * 8), p = plateauPoint(side, z, d);
      plant(p.x, p.y, z, g * 13 + k);
    }
  }
  for (let z = 2; z < COURSE_LENGTH + 20; z += 5) { // low bushes on the bank
    if (rng(z * 0.37) < 0.5) continue;
    const side = rng(z) < 0.5 ? -1 : 1, p = bankPoint(side, z, 0.3 + rng(z + 1) * 0.4);
    crownPlace[pick(rng(z + 2))](p.x, p.y + 0.4, z, [1.5, 0.9, 1.2], rng(z + 3) * 6);
  }
  // ---------- small detail: grass tufts, flowers, beach pebbles, driftwood ----------
  const tuftPlace = ['#6f9a45', '#8db85a'].map(c => scatter(() => {
    const m = MeshBuilder.CreateCylinder('grass blade', { diameterTop: 0, diameterBottom: 0.1, height: 0.5, tessellation: 3 }, scene); m.material = mat(c); return m;
  }));
  const flowerPlace = ['#ffd6e0', '#fff2a6', '#ffb27a'].map(c => scatter(() => {
    const m = MeshBuilder.CreateSphere('flower', { diameter: 0.14, segments: 4 }, scene); m.material = mat(c); return m;
  }));
  const logPlace = scatter(() => {
    const m = MeshBuilder.CreateCylinder('driftwood', { diameterTop: 0.8, diameterBottom: 1, height: 1, tessellation: 6 }, scene);
    m.material = mat('#8a6a4f'); casters.push(m); return m;
  });
  const beachPoint = (side: number, z: number, r: number) => {
    const a = edgeX(side, 0, z), b = edgeX(side, 1, z); return { x: a + (b - a) * r, y: L[0].y + (L[1].y - L[0].y) * r };
  };
  for (let i = 0; i < COURSE_LENGTH * 0.9; i++) {
    const z = -10 + rng(i + 1300) * (COURSE_LENGTH + 30), side = i % 2 ? 1 : -1, p = bankPoint(side, z, 0.05 + rng(i + 1310) * 0.9);
    for (let k = 0; k < 3; k++) tuftPlace[i % 2](p.x + (k - 1) * 0.07, p.y + 0.2, z, [1, 0.6 + rng(i * 3 + k) * 0.8, 1], rng(i + k) * 6, (k - 1) * 0.35);
    if (i % 7 === 0) flowerPlace[i % 3](p.x + 0.12, p.y + 0.5, z + 0.05, 1);
  }
  for (let i = 0; i < COURSE_LENGTH * 0.9; i++) {
    const z = -10 + rng(i + 1400) * (COURSE_LENGTH + 30), side = i % 2 ? 1 : -1, p = beachPoint(side, z, 0.3 + rng(i + 1410) * 0.6), s = 0.08 + rng(i + 1420) * 0.14;
    rockPlace[i % 3](p.x, p.y + 0.12 * s, z, [s * 1.6, s, s * 1.3], rng(i + 1430) * 6);
  }
  for (let i = 0; i < COURSE_LENGTH / 25; i++) {
    const z = 10 + rng(i + 1500) * (COURSE_LENGTH - 20), side = i % 2 ? 1 : -1, p = beachPoint(side, z, 0.5);
    logPlace(p.x, p.y + 0.1, z, [0.18, 1.2 + rng(i + 1510) * 1.2, 0.18], rng(i + 1520) * 3, 0, Math.PI / 2);
  }

  // far mesas and boulders break the horizon
  const mesaPlace = ['#c9795a', '#dd9a76', '#efc09a'].map(c => scatter(() => {
    const m = MeshBuilder.CreateCylinder('mesa', { diameterTop: 0.8, diameterBottom: 1, height: 1, tessellation: 7 }, scene);
    jitter(m, 0.22); m.convertToFlatShadedMesh(); m.material = mat(c); casters.push(m); return m;
  }));
  const mesas = Math.ceil(COURSE_LENGTH / 9);
  for (let i = 0; i < mesas; i++) {
    const side = i % 2 ? 1 : -1, z = -10 + (i / mesas) * (COURSE_LENGTH + 40) + rng(i + 60) * 8, p = plateauPoint(side, z, 26 + rng(i + 61) * 30);
    const w = 4 + rng(i + 62) * 5, h1 = 2 + rng(i + 63) * 3.5, h2 = 1 + rng(i + 64) * 1.8, ry = rng(i + 65) * 6;
    mesaPlace[0](p.x, p.y + h1 / 2 - 0.4, z, [w, h1, w * 0.9], ry);
    mesaPlace[1](p.x, p.y + h1 + h2 / 2 - 0.4, z, [w * 0.78, h2, w * 0.7], ry);
    mesaPlace[2](p.x, p.y + h1 + h2 + 0.1, z, [w * 0.6, 0.8, w * 0.55], ry);
  }
  for (let i = 0; i < COURSE_LENGTH / 5; i++) {
    const side = i % 2 ? 1 : -1, z = -10 + rng(i + 70) * (COURSE_LENGTH + 30), p = plateauPoint(side, z, 2 + rng(i + 71) * 36), s = 0.8 + rng(i + 72) * 1.6;
    rockPlace[i % 3](p.x, p.y + 0.1 * s, z, [s * 1.2, s * 0.8, s], rng(i + 73) * 6);
  }

  // ---------- dinosaur-world details: tracks, nests, fossil ribs ----------
  const printPlace = scatter(() => { const m = MeshBuilder.CreateDisc('dino print', { radius: 0.5, tessellation: 10 }, scene); m.material = mat('#a3935a', true); return m; });
  const eggPlace = ['#f6ecd0', '#a6dccf'].map(c => scatter(() => {
    const m = MeshBuilder.CreateSphere('egg', { diameter: 1, segments: 8 }, scene); m.material = mat(c); casters.push(m); return m;
  }));
  const boneMat = mat('#f4ead0');
  const ribPlace = scatter(() => {
    const path = Array.from({ length: 17 }, (_, i) => { const a = i / 16 * Math.PI; return new Vector3(Math.cos(a), Math.sin(a), 0); });
    const m = MeshBuilder.CreateTube('rib', { path, radius: 0.08, tessellation: 6 }, scene); m.material = boneMat; casters.push(m); return m;
  });
  const spinePlace = scatter(() => { const m = MeshBuilder.CreateCylinder('spine', { diameter: 0.16, height: 1, tessellation: 6 }, scene); m.material = boneMat; casters.push(m); return m; });
  const trail = (side: number, z0: number) => {
    for (let i = 0; i < 7; i++) {
      const z = z0 + i * 3.4, p = bankPoint(side, z, 0.3 + 0.4 * (i % 2)), y = p.y + 0.03;
      printPlace(p.x, y, z, [0.5, 0.7, 1], 0, 0, Math.PI / 2);
      for (const dx of [-0.34, 0, 0.34]) printPlace(p.x + dx, y, z + 0.62 - Math.abs(dx) * 0.4, [0.18, 0.3, 1], 0, 0, Math.PI / 2);
    }
  };
  const nest = (side: number, z: number) => {
    const p = bankPoint(side, z, 0.5);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; rockPlace[1](p.x + Math.cos(a) * 0.62, p.y + 0.04, z + Math.sin(a) * 0.62, [0.34, 0.24, 0.3], a); }
    ([[0, 0], [0.25, 0.22], [-0.24, 0.2]] as const).forEach(([dx, dz], i) => eggPlace[i === 2 ? 1 : 0](p.x + dx, p.y + 0.22, z + dz, [0.36, 0.5, 0.36]));
  };
  const ribs = (side: number, z: number) => {
    const p = bankPoint(side, z, 0.5);
    for (let i = 0; i < 5; i++) ribPlace(p.x, p.y - 0.05, z + i * 0.55, [0.7 - Math.abs(i - 2) * 0.08, 0.7 - Math.abs(i - 2) * 0.08, 1]);
    spinePlace(p.x, p.y + 0.62, z + 1.1, [1, 2.8, 1], 0, 0, Math.PI / 2);
  };
  [0.08, 0.35, 0.55, 0.78].forEach((f, i) => trail(i % 2 ? 1 : -1, COURSE_LENGTH * f));
  [0.2, 0.42, 0.63, 0.85].forEach((f, i) => nest(i % 2 ? -1 : 1, COURSE_LENGTH * f));
  [0.3, 0.7].forEach((f, i) => ribs(i % 2 ? 1 : -1, COURSE_LENGTH * f));

  // ---------- gameplay markers (unchanged) ----------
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
      const top = MeshBuilder.CreateSphere('pole top', { diameter: 1, segments: 5 }, scene);
      top.position.set(x, 5.07, z); top.scaling.setAll(0.36); top.material = mat(color);
      const pennant = MeshBuilder.CreateBox('flag pennant', { width: 1.4, height: 0.8, depth: 0.08 }, scene);
      pennant.position.set(x - side * 0.65, 4.4, z); pennant.material = mat(color);
    }
  };
  flag(CHECKPOINT_Z, '#efb85f'); flag(FINISH_Z, '#e99178');
  for (let i = -6; i <= 6; i++) {
    const tile = MeshBuilder.CreateBox('finish checker', { width: 1.25, height: 0.025, depth: 1.1 }, scene);
    tile.position.set(channelCenter(FINISH_Z) + i * 1.25, 0.035, FINISH_Z); tile.material = mat(i % 2 ? '#fff2ce' : '#356e6b');
  }

  return {
    casters, // hand these to the ShadowGenerator in view.ts
    update(time: number, elapsed: number, activeCheckpoint: boolean) {
      waterMat.setFloat('time', time);
      const cam = scene.activeCamera; if (cam) waterMat.setVector3('cameraPosition', cam.globalPosition);
      gate.rotation.y = -elapsed * GATE_SPEED;
      checkpoint.scaling.setAll(activeCheckpoint ? 0.78 : 1 + Math.sin(time * 2) * 0.04);
      checkpoint.visibility = activeCheckpoint ? 0.3 : 0.9;
    },
  };
}