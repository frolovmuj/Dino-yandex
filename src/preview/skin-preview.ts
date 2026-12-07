import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera.js';
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight.js';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { Scene } from '@babylonjs/core/scene.js';
import { createDinoModel } from '../scene/dino-model.ts';
import {
  applyMandarinPeelTexture, applyPreviewSkinFeatures, type SkinTheme,
} from './skin-features.ts';
import { applyBlueberryFeatures, applyWatermelonFeatures } from './fruit-skins.ts';
import { applyCaptainFeatures, applyKingFeatures, applyVolcanoFeatures } from './premium-skins.ts';

import { SKINS as PREVIEW_SKINS, type SkinTheme as PreviewSkinId, type SkinDefinition as PreviewSkin } from '../game/skins.ts';

type PreviewEntry = { canvas: HTMLCanvasElement; engine: Engine; scene: Scene; camera: ArcRotateCamera; model: ReturnType<typeof createDinoModel>; skin: PreviewSkin };
type PreviewDebugApi = { skins: readonly PreviewSkin[]; entries: readonly PreviewEntry[]; selectSkin(id: string): Promise<void> };
declare global { interface Window { __skinPreview?: PreviewDebugApi } }

const canvas = document.querySelector<HTMLCanvasElement>('#skin-preview-canvas');
const status = document.querySelector<HTMLElement>('#preview-status');
const viewButton = document.querySelector<HTMLButtonElement>('#skin-view');
const resetButton = document.querySelector<HTMLButtonElement>('#skin-reset');
const byId = (id: string) => PREVIEW_SKINS.find(skin => skin.id === id);
let engine: Engine | null = null;
let activeEntry: PreviewEntry | null = null;
let activeId: PreviewSkinId | null = null;
let selectionGeneration = 0;

function materialColor(scene: Scene, name: string, color: string) {
  for (const material of scene.materials) {
    if (material.name === name && material instanceof StandardMaterial) material.diffuseColor = Color3.FromHexString(color);
  }
}

function applyNewSkinFeatures(scene: Scene, skin: PreviewSkin) {
  switch (skin.theme) {
    case 'blueberry': applyBlueberryFeatures(scene); break;
    case 'watermelon': applyWatermelonFeatures(scene); break;
    case 'captain': applyCaptainFeatures(scene); break;
    case 'volcano': applyVolcanoFeatures(scene); break;
    case 'king': applyKingFeatures(scene); break;
    default: throw new Error(`No new preview dispatcher for ${skin.theme}`);
  }
}

function createPreview(viewEngine: Engine, targetCanvas: HTMLCanvasElement, skin: PreviewSkin): PreviewEntry {
  const scene = new Scene(viewEngine);
  scene.clearColor = Color3.FromHexString('#F3EBDD').toColor4(1);

  const camera = new ArcRotateCamera(`camera-${skin.id}`, Math.PI / 4, 1.12, 10.7, new Vector3(0, 2.25, 0), scene);
  camera.lowerRadiusLimit = 7.2; camera.upperRadiusLimit = 15;
  camera.lowerBetaLimit = 0.58; camera.upperBetaLimit = 1.48;
  camera.wheelDeltaPercentage = 0.018; camera.panningSensibility = 0;
  camera.attachControl(targetCanvas, true);

  const ambient = new HemisphericLight(`studio-fill-${skin.id}`, new Vector3(-0.2, 1, -0.35), scene);
  ambient.intensity = 0.55; ambient.diffuse = Color3.FromHexString('#FFF5E4'); ambient.groundColor = Color3.FromHexString('#B6B0A3');
  const key = new DirectionalLight(`studio-key-${skin.id}`, new Vector3(-0.55, -1, -0.7), scene);
  key.position.set(5, 8, 6); key.intensity = 0.65; key.diffuse = Color3.FromHexString('#FFF8EC');
  const rim = new DirectionalLight(`studio-rim-${skin.id}`, new Vector3(0.4, -0.6, -1), scene);
  rim.position.set(-5, 5, 6); rim.intensity = 0.18; rim.diffuse = Color3.FromHexString('#C8F4F2');

  const standMaterial = new StandardMaterial(`stand-material-${skin.id}`, scene);
  standMaterial.diffuseColor = Color3.FromHexString('#D9E8D9'); standMaterial.specularColor = new Color3(0.12, 0.16, 0.12);
  const stand = MeshBuilder.CreateCylinder(`preview-stand-${skin.id}`, { diameter: 4.5, height: 0.24, tessellation: 64 }, scene);
  stand.position.y = -0.12; stand.material = standMaterial;
  const trimMaterial = new StandardMaterial(`stand-trim-${skin.id}`, scene);
  trimMaterial.diffuseColor = Color3.FromHexString('#B8D4C8'); trimMaterial.specularColor.setAll(0.08);
  const trim = MeshBuilder.CreateTorus(`preview-stand-trim-${skin.id}`, { diameter: 4.49, thickness: 0.045, tessellation: 64 }, scene);
  trim.position.y = -0.1; trim.material = trimMaterial;

  const model = createDinoModel(scene, { color: Number.parseInt(skin.body.slice(1), 16), hat: false });
  materialColor(scene, 'dino supplied belly', skin.belly);
  if (skin.theme === 'mandarin' || skin.theme === 'ice') {
    applyPreviewSkinFeatures(scene, skin.theme satisfies SkinTheme);
    if (skin.theme === 'mandarin') applyMandarinPeelTexture(scene);
  } else applyNewSkinFeatures(scene, skin);
  return { canvas: targetCanvas, engine: viewEngine, scene, camera, model, skin };
}

function updateCatalog(selectedId: PreviewSkinId) {
  document.querySelectorAll<HTMLButtonElement>('[data-skin-select]').forEach(button => {
    const selected = button.dataset.skinSelect === selectedId;
    button.setAttribute('aria-pressed', String(selected));
    const mark = button.querySelector<HTMLElement>('.choice-mark');
    if (mark) mark.textContent = selected ? '●' : '›';
  });
}

function updateSkinDetails(skin: PreviewSkin) {
  const index = PREVIEW_SKINS.indexOf(skin) + 1;
  document.querySelector<HTMLElement>('#skin-index')!.textContent = `ВАРИАНТ ${String(index).padStart(2, '0')} ИЗ 07`;
  document.querySelector<HTMLElement>('#skin-name')!.textContent = skin.name;
  document.querySelector<HTMLElement>('#skin-description')!.textContent = skin.description;
  document.querySelector<HTMLElement>('#skin-feature-tags')!.innerHTML = skin.features.map(feature => `<span>${feature}</span>`).join('');
  canvas!.setAttribute('aria-label', `Трёхмерный предпросмотр скина ${skin.name}`);
}

function disposeActive() {
  const previous = activeEntry;
  activeEntry = null;
  if (!previous) return;
  previous.camera.detachControl();
  previous.scene.dispose();
}

async function selectSkin(id: string): Promise<void> {
  if (!canvas || !engine) throw new Error('Skin preview viewer is not ready');
  const skin = byId(id);
  if (!skin) throw new Error(`Unknown preview skin: ${id}`);
  if (activeId === skin.id && activeEntry && canvas.dataset.ready === 'true') return;
  const generation = ++selectionGeneration;
  activeId = skin.id;
  disposeActive();
  canvas.dataset.skinId = skin.id; canvas.dataset.ready = 'false'; delete canvas.dataset.error;
  updateCatalog(skin.id); updateSkinDetails(skin);
  if (status) status.textContent = `Загружаем сцену «${skin.name}»…`;
  if (viewButton) { viewButton.dataset.angle = 'front'; viewButton.textContent = 'Вид сзади'; }

  let entry: PreviewEntry;
  try {
    entry = createPreview(engine, canvas, skin);
    activeEntry = entry;
    let resolveDisposed!: (ready: boolean) => void;
    const disposed = new Promise<boolean>(resolve => { resolveDisposed = resolve; });
    const disposeObserver = entry.scene.onDisposeObservable.addOnce(() => resolveDisposed(false));
    const ready = entry.scene.whenReadyAsync().then(() => true);
    const sceneReady = await Promise.race([ready, disposed]);
    entry.scene.onDisposeObservable.remove(disposeObserver);
    if (!sceneReady) return;
  } catch (error) {
    if (generation !== selectionGeneration) return;
    if (entry! && activeEntry === entry) { entry.camera.detachControl(); entry.scene.dispose(); activeEntry = null; }
    canvas.dataset.error = 'true';
    if (status) status.textContent = 'Не удалось загрузить 3D-предпросмотр.';
    throw error;
  }
  if (generation !== selectionGeneration || activeEntry !== entry || activeId !== skin.id) {
    entry.camera.detachControl(); entry.scene.dispose();
    return;
  }
  engine.resize(); entry.scene.render();
  canvas.dataset.ready = 'true';
  if (status) status.textContent = 'Готово к осмотру.';
  const url = new URL(window.location.href); url.searchParams.set('skin', skin.id); history.replaceState(null, '', url);
}

function resetCamera() {
  const entry = activeEntry; if (!entry || !viewButton) return;
  entry.camera.inertialAlphaOffset = 0; entry.camera.inertialBetaOffset = 0; entry.camera.inertialRadiusOffset = 0;
  entry.camera.alpha = Math.PI / 4; entry.camera.beta = 1.12; entry.camera.radius = 10.7;
  entry.camera.target.set(0, 2.25, 0);
  viewButton.dataset.angle = 'front'; viewButton.textContent = 'Вид сзади';
}

function toggleView() {
  const entry = activeEntry; if (!entry || !viewButton) return;
  const back = viewButton.dataset.angle !== 'back';
  entry.camera.inertialAlphaOffset = 0; entry.camera.inertialBetaOffset = 0; entry.camera.inertialRadiusOffset = 0;
  entry.camera.alpha = back ? Math.PI * 5 / 4 : Math.PI / 4;
  viewButton.dataset.angle = back ? 'back' : 'front'; viewButton.textContent = back ? 'Вид спереди' : 'Вид сзади';
}

async function boot() {
  if (!canvas) throw new Error('Preview canvas is missing');
  engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true, antialias: true });
  const debugApi = { skins: PREVIEW_SKINS, entries: [] as readonly PreviewEntry[], selectSkin };
  Object.defineProperty(debugApi, 'entries', { enumerable: true, get: () => activeEntry ? [activeEntry] : [] });
  window.__skinPreview = debugApi;
  document.querySelector('#skin-catalog')!.innerHTML = PREVIEW_SKINS.map(skin => `
    <button class="skin-choice" type="button" data-skin-select="${skin.id}" aria-pressed="false" aria-label="Выбрать скин ${skin.name}">
      <span class="skin-chip" style="--skin-color:${skin.body}" aria-hidden="true"></span>
      <span><strong>${skin.name}</strong><small>${skin.features[0]}</small></span><span class="choice-mark" aria-hidden="true">›</span>
    </button>`).join('');
  document.querySelectorAll<HTMLButtonElement>('[data-skin-select]').forEach(button => {
    button.addEventListener('click', () => { void selectSkin(button.dataset.skinSelect!).catch(error => console.error('Skin selection failed', error)); });
  });
  resetButton?.addEventListener('click', resetCamera);
  viewButton?.addEventListener('click', toggleView);
  window.addEventListener('resize', () => engine?.resize());
  window.addEventListener('pagehide', () => { disposeActive(); engine?.stopRenderLoop(); engine?.dispose(); engine = null; });
  engine.runRenderLoop(() => activeEntry?.scene.render());
  const requestedId = new URLSearchParams(window.location.search).get('skin') ?? 'blueberry';
  await selectSkin(byId(requestedId)?.id ?? 'blueberry');
}

void boot().catch(error => {
  console.error('Skin gallery failed to initialize', error);
  if (status) status.textContent = 'Не удалось подготовить предпросмотр.';
  if (canvas) { canvas.dataset.error = 'true'; canvas.dataset.ready = 'false'; }
});
