import './webgl-shaders.ts';
import { Scene } from '@babylonjs/core/scene.js';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js';
import { Camera } from '@babylonjs/core/Cameras/camera.js';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight.js';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator.js';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent.js';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline.js';
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent.js';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration.js';
import { ColorCurves } from '@babylonjs/core/Materials/colorCurves.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector.js';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color.js';
import { Frustum } from '@babylonjs/core/Maths/math.frustum.js';
import { Plane } from '@babylonjs/core/Maths/math.plane.js';
import '@babylonjs/core/Culling/ray.js';
import '@babylonjs/core/Rendering/outlineRenderer.js';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';
import type { Engine } from '@babylonjs/core/Engines/engine.js';
import type { SkinSelection } from '../game/economy.ts';
import type { GameState } from '../game/simulation.ts';
import type { LevelDefinition } from '../levels/types.ts';
import type { QualitySettings } from './look.ts';
import type { BiomeLook } from './biomes/types.ts';
import { getBiome } from './biomes/registry.ts';
import { createWorld } from './world.ts';
import { createDinosaur } from './dinosaur.ts';
import { createPopEffect } from './pop-effect.ts';
import { createCourseVisibility } from './course-visibility.ts';

export type LevelSceneHandle = Readonly<{
  scene: Scene;
  render(state: GameState, thrust: boolean, dt: number): void;
  aimAt(clientX: number, clientY: number): { x: number; z: number } | null;
  setSkin(id: SkinSelection): void;
  resetRun(): void;
  ready(): Promise<void>;
  dispose(): void;
}>;

export function createLevelScene(engine: Engine, level: LevelDefinition, quality: QualitySettings): LevelSceneHandle {
  const look: BiomeLook = getBiome(level.biomeId).look;
  const { course } = level;
  const scene = new Scene(engine);
  try {
  scene.clearColor = Color4.FromHexString(look.fogColor + 'ff');
  scene.fogMode = Scene.FOGMODE_LINEAR; scene.fogStart = look.fogStart; scene.fogEnd = look.fogEnd;
  scene.fogColor = Color3.FromHexString(look.fogColor); scene.ambientColor = Color3.Black();
  const camera = new FreeCamera('follow camera', new Vector3(0, 18, course.definition.startZ - 14), scene);
  camera.minZ = 0.1; camera.maxZ = 150; camera.fov = 0.78;
  const light = new HemisphericLight('soft sky', new Vector3(0, 1, 0), scene);
  light.intensity = look.skyIntensity; light.diffuse = Color3.FromHexString(look.skyColor); light.groundColor = Color3.FromHexString(look.groundColor);
  const sun = new DirectionalLight('afternoon sun', new Vector3(0.85, -1, 0.45), scene);
  sun.intensity = look.sunIntensity; sun.diffuse = Color3.FromHexString(look.sunColor); sun.specular = Color3.Black();
  const sunDir = sun.direction.clone().normalize(); sun.autoUpdateExtends = false;
  sun.orthoLeft = -30; sun.orthoRight = 30; sun.orthoBottom = -30; sun.orthoTop = 30;
  sun.shadowMinZ = 1; sun.shadowMaxZ = 130;
  const shadows = new ShadowGenerator(quality.shadowMapSize, sun);
  if (engine.webGLVersion > 1) shadows.usePercentageCloserFiltering = true; else shadows.usePoissonSampling = true;
  shadows.filteringQuality = quality.shadowMapSize >= 2048 ? ShadowGenerator.QUALITY_HIGH : ShadowGenerator.QUALITY_MEDIUM;
  shadows.bias = look.shadowBias; shadows.normalBias = look.shadowNormalBias; shadows.setDarkness(look.shadowDarkness);
  const world = createWorld(scene, level, quality);
  const worldMeshes = scene.meshes.slice();
  const worldMeshSet = new Set(worldMeshes);
  const character = createDinosaur(scene);
  const pop = createPopEffect(scene);
  for (const [name, emission] of Object.entries(look.fireEmission)) {
    const material = scene.getMaterialByName(name);
    if (material instanceof StandardMaterial) material.emissiveColor.scaleInPlace(emission);
  }
  const terrain = scene.meshes.filter(mesh => mesh.metadata?.role === 'terrain');
  for (const mesh of new Set([...world.casters, ...terrain])) {
    shadows.addShadowCaster(mesh);
    if (mesh instanceof Mesh) for (const instance of mesh.instances) shadows.addShadowCaster(instance);
  }
  const addCharacterShadows = () => {
    for (const mesh of character.root.getChildMeshes()) {
      const opaque = mesh.material && !mesh.material.needAlphaBlending() && !mesh.material.needAlphaTesting();
      if (opaque && mesh.name !== 'dino-shadow' && !mesh.name.startsWith('flame-') && mesh.name !== 'mouth glow' && mesh.name !== 'flickering flame tongue') {
        shadows.addShadowCaster(mesh, false); mesh.receiveShadows = true;
      }
    }
  };
  addCharacterShadows();
  const shadowPlanes = Frustum.GetPlanes(Matrix.Identity());
  // Long surfaces use submeshes; skip their off-map sections in the shadow pass
  // too. Do not cull instance sources here: their instances can be elsewhere.
  shadows.customAllowRendering = subMesh => !subMesh.getMesh().metadata?.chunkedSurface || subMesh.isInFrustum(shadowPlanes);
  const shadowMap = shadows.getShadowMap()!;
  let visibility = createCourseVisibility(worldMeshes, shadowMap.renderList ?? [], scene.meshes.slice(worldMeshes.length));
  visibility.update(course.definition.startZ);
  scene.getActiveMeshCandidates = () => visibility.candidates;
  const visibleCasters: AbstractMesh[] = [];
  const instanceSources = new Set(worldMeshes.filter(mesh => mesh instanceof Mesh && mesh.instances.length > 0));
  shadowMap.getCustomRenderList = () => {
    visibleCasters.length = 0;
    for (const mesh of visibility.casters) {
      // Sources must precede their surviving instances even when the source's
      // own placement is outside the light frustum. Matrices are updated by
      // the main scene's candidate pass before the shadow map is rendered.
      if (instanceSources.has(mesh) || mesh.isInFrustum(shadowPlanes)) visibleCasters.push(mesh);
    }
    return visibleCasters;
  };
  // Aiming intersects the water plane directly; Babylon mesh picking is unused.
  scene.skipPointerMovePicking = true; scene.skipPointerDownPicking = true; scene.skipPointerUpPicking = true;
  const pipeline = new DefaultRenderingPipeline('look', true, scene, [camera]);
  pipeline.samples = Math.min(quality.samples, engine.getCaps().maxMSAASamples); pipeline.fxaaEnabled = pipeline.samples < 2;
  pipeline.imageProcessingEnabled = true; pipeline.imageProcessing.toneMappingEnabled = true;
  pipeline.imageProcessing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  pipeline.imageProcessing.exposure = look.exposure; pipeline.imageProcessing.contrast = look.contrast;
  pipeline.imageProcessing.colorCurvesEnabled = true; pipeline.imageProcessing.colorCurves = new ColorCurves();
  pipeline.imageProcessing.colorCurves.globalSaturation = look.saturation;
  pipeline.bloomEnabled = quality.bloom && !!(engine.getCaps().textureHalfFloatRender || engine.getCaps().textureFloatRender);
  pipeline.bloomThreshold = look.bloomThreshold; pipeline.bloomWeight = look.bloomWeight;
  pipeline.bloomKernel = look.bloomKernel; pipeline.bloomScale = look.bloomScale;
  let time = 0, lastX = 0, lastZ = course.definition.startZ, firstFrame = true, disposed = false;
  let wasCrashing = false, crashCharacterTime = 0;
  const waterPlane = new Plane(0, 1, 0, 0), cameraTarget = Vector3.Zero();
  const setStartCamera = () => {
    camera.position.set(0, 18, course.definition.startZ - 14);
    camera.setTarget(cameraTarget.set(0, 0, course.definition.startZ + 6));
    sun.position.set(-sunDir.x * 55, -sunDir.y * 55, course.definition.startZ + 10 - sunDir.z * 55);
  };
  setStartCamera();
  return {
    scene,
    render(state, thrust, dt) {
      if (disposed) return;
      const animationDt = state.phase === 'paused' ? 0 : dt; time += animationDt;
      if (firstFrame || Math.hypot(state.x - lastX, state.z - lastZ) > 12) { lastX = state.x; lastZ = state.z; firstFrame = false; }
      const easing = 1 - Math.exp(-dt * 5); lastX += (state.x - lastX) * easing; lastZ += (state.z - lastZ) * easing;
      const portrait = engine.getRenderWidth() / engine.getRenderHeight() < 0.8;
      camera.fovMode = portrait ? Camera.FOVMODE_HORIZONTAL_FIXED : Camera.FOVMODE_VERTICAL_FIXED;
      camera.fov = portrait ? 0.6 : 0.78; camera.position.set(lastX + (portrait ? 0 : 3.1), 18, lastZ - 14);
      camera.setTarget(cameraTarget.set(lastX, 0, lastZ + (portrait ? 5 : 6)));
      sun.position.set(lastX - sunDir.x * 55, -sunDir.y * 55, lastZ + 10 - sunDir.z * 55);
      if (state.crashTime !== null && !wasCrashing) {
        wasCrashing = true; crashCharacterTime = time; pop.start(character.rider);
      } else if (state.crashTime === null && wasCrashing) {
        wasCrashing = false; pop.reset();
      }
      character.update(state, thrust && !wasCrashing, wasCrashing ? 0 : animationDt, wasCrashing ? crashCharacterTime : time);
      if (wasCrashing) {
        let remaining = animationDt;
        while (remaining > 0) { const step = Math.min(0.05, remaining); pop.update(step); remaining -= step; }
      }
      world.update(time, state.elapsed, state.checkpoint ? state.respawnZ : course.definition.startZ, state.z, animationDt);
      visibility.update(lastZ);
      Frustum.GetPlanesToRef(shadows.getTransformMatrix(), shadowPlanes);
      scene.render();
    },
    aimAt(clientX, clientY) {
      const rect = engine.getRenderingCanvas()!.getBoundingClientRect();
      const ray = scene.createPickingRay(clientX - rect.left, clientY - rect.top, Matrix.Identity(), camera);
      const distance = ray.intersectsPlane(waterPlane); if (distance === null) return null;
      const point = ray.origin.add(ray.direction.scale(distance));
      return { x: point.x - character.root.position.x, z: point.z - character.root.position.z };
    },
    setSkin(id) {
      if (!character.setSkin(id)) return;
      addCharacterShadows();
      visibility = createCourseVisibility(worldMeshes, shadowMap.renderList ?? [], scene.meshes.filter(mesh => !worldMeshSet.has(mesh)));
      visibility.update(lastZ);
    },
    resetRun() { time = 0; lastX = 0; lastZ = course.definition.startZ; firstFrame = true; wasCrashing = false; pop.reset(); setStartCamera(); },
    ready() { return scene.whenReadyAsync(); },
    dispose() { if (disposed) return; disposed = true; scene.dispose(); },
  };
  } catch (error) {
    scene.dispose();
    throw error;
  }
}
