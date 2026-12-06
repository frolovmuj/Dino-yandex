import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera.js';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight.js';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator.js';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent.js';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color.js';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { createIcePressModel } from './ice-press.ts';
import { createSawmillModel } from './sawmill.ts';
import { createIcicleArchModel } from './icicle-arch.ts';
import { createDriftIceModel } from './drift-ice.ts';

const canvas = document.querySelector<HTMLCanvasElement>('canvas')!;
const engine = new Engine(canvas, true);
const scene = new Scene(engine); scene.clearColor = new Color4(0.035, 0.075, 0.12, 1);
const camera = new ArcRotateCamera('camera', -Math.PI / 2.5, 0.87, 36, new Vector3(0, 0, 0), scene);
camera.attachControl(canvas, true); camera.lowerRadiusLimit = 8; camera.upperRadiusLimit = 52;
const ambient = new HemisphericLight('sky', new Vector3(0, 1, 0), scene); ambient.intensity = 0.65;
ambient.groundColor = Color3.FromHexString('#648398');
const sun = new DirectionalLight('sun', new Vector3(-0.4, -1, 0.5), scene); sun.intensity = 0.85; sun.position.set(0, 20, -15);
scene.imageProcessingConfiguration.toneMappingEnabled = true;
scene.imageProcessingConfiguration.exposure = 1;
const water = new StandardMaterial('water', scene); water.diffuseColor = Color3.FromHexString('#23617a'); water.specularColor.setAll(0.35);
const rim = new StandardMaterial('rim', scene); rim.diffuseColor = Color3.FromHexString('#b9dae8');
const positions = [[-7, 5], [7, 5], [-7, -6], [7, -6]];
for (const [x, z] of positions) {
  const base = MeshBuilder.CreateBox('snow-plinth', { width: 12, depth: 9, height: 0.5 }, scene); base.position.set(x, -0.5, z); base.material = rim;
  const pool = MeshBuilder.CreateBox('water', { width: 11.6, depth: 8.6, height: 0.1 }, scene); pool.position.set(x, -0.2, z); pool.material = water; pool.receiveShadows = true;
}
const models = [createIcePressModel(scene), createSawmillModel(scene), createIcicleArchModel(scene), createDriftIceModel(scene, 0), createDriftIceModel(scene, 1), createDriftIceModel(scene, 2)];
models.slice(0, 3).forEach((m, i) => m.root.position.set(positions[i][0], 0, positions[i][1]));
models.slice(3).forEach((m, i) => { m.root.position.set(7 + (i - 1) * 3, 0, -6 + (i % 2 ? 1.6 : -1)); m.root.scaling.setAll(0.73); });
const shadows = new ShadowGenerator(2048, sun); shadows.useBlurExponentialShadowMap = true; shadows.blurKernel = 24; shadows.darkness = 0.25;
models.forEach(m => m.root.getChildMeshes().forEach(mesh => shadows.addShadowCaster(mesh)));
let frozen = new URLSearchParams(location.search).has('still');
let time = 1.9;
const pause = document.querySelector<HTMLButtonElement>('#pause')!;
pause.textContent = frozen ? 'Продолжить' : 'Пауза';
pause.onclick = () => { frozen = !frozen; pause.textContent = frozen ? 'Продолжить' : 'Пауза'; };
document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(button => button.onclick = () => {
  const i = Number(button.dataset.view);
  camera.setTarget(i < 0 ? new Vector3(0, 0, 0) : new Vector3(positions[i][0], 1.8, positions[i][1]));
  camera.radius = i < 0 ? 36 : 17; camera.alpha = -Math.PI / 2.5; camera.beta = i < 0 ? 0.87 : 1.05;
});
engine.runRenderLoop(() => {
  if (!frozen) time += Math.min(engine.getDeltaTime() / 1000, 0.05);
  models.forEach(m => m.update(time)); scene.render();
  document.body.dataset.ready = 'true';
});
window.addEventListener('resize', () => engine.resize());
window.addEventListener('pagehide', () => { models.forEach(m => m.dispose()); scene.dispose(); engine.dispose(); });
