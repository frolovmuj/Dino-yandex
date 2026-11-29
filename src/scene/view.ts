import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { ColorCurves } from '@babylonjs/core/Materials/colorCurves';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Plane } from '@babylonjs/core/Maths/math.plane';
import '@babylonjs/core/Culling/ray';
import '@babylonjs/core/Rendering/outlineRenderer';
import type { GameState } from '../game/simulation';
import { createWorld } from './world';
import { createDinosaur } from './dinosaur';
import { LOOK, qualitySettings } from './look';

export function createView(canvas: HTMLCanvasElement) {
  const engine = new Engine(canvas, true, { stencil: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  const quality = qualitySettings(window.location.search);
  const resizeRenderer = () => {
    engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, quality.renderScaleCap));
    engine.resize();
  };
  resizeRenderer();
  const scene = new Scene(engine); scene.clearColor = Color4.FromHexString(LOOK.fogColor + 'ff');
  scene.fogMode = Scene.FOGMODE_LINEAR; scene.fogStart = LOOK.fogStart; scene.fogEnd = LOOK.fogEnd;
  scene.fogColor = Color3.FromHexString(LOOK.fogColor); scene.ambientColor = new Color3(0.2, 0.2, 0.17);
  const camera = new FreeCamera('follow camera', new Vector3(0, 18, -13), scene);
  camera.minZ = 0.1; camera.maxZ = 150; camera.fov = 0.78;

  // Cool sky fill + warm bounce from the ground, and a stronger warm sun: this is what gives forms and shadows.
  const light = new HemisphericLight('soft sky', new Vector3(-0.3, 1, -0.4), scene);
  light.intensity = LOOK.skyIntensity; light.diffuse = Color3.FromHexString(LOOK.skyColor); light.groundColor = Color3.FromHexString(LOOK.groundColor);
  const sun = new DirectionalLight('afternoon sun', new Vector3(0.6, -1, 0.5), scene);
  sun.intensity = LOOK.sunIntensity; sun.diffuse = Color3.FromHexString(LOOK.sunColor); sun.specular = Color3.Black();

  // The shadow box is small and slides with the player, so shadows stay sharp without covering the whole course.
  const sunDir = sun.direction.clone().normalize();
  sun.autoUpdateExtends = false;
  sun.orthoLeft = -30; sun.orthoRight = 30; sun.orthoBottom = -30; sun.orthoTop = 30;
  sun.shadowMinZ = 1; sun.shadowMaxZ = 130;
  const shadows = new ShadowGenerator(quality.shadowMapSize, sun);
  if (engine.webGLVersion > 1) shadows.usePercentageCloserFiltering = true;
  else shadows.usePoissonSampling = true;
  shadows.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
  shadows.bias = LOOK.shadowBias; shadows.normalBias = LOOK.shadowNormalBias;
  shadows.setDarkness(LOOK.shadowDarkness);

  const world = createWorld(scene), character = createDinosaur(scene);
  // Give only the fire HDR headroom: cream wood and river foam stay below bloom.
  for (const [name, emission] of Object.entries(LOOK.fireEmission)) {
    const material = scene.getMaterialByName(name);
    if (material instanceof StandardMaterial) material.emissiveColor.scaleInPlace(emission);
  }
  for (const mesh of world.casters) {
    shadows.addShadowCaster(mesh);
    // Explicit render lists need the instances too, including offscreen sources.
    if (mesh instanceof Mesh) for (const instance of mesh.instances) shadows.addShadowCaster(instance);
  }
  for (const mesh of character.root.getChildMeshes()) {
    if (/^dino-/.test(mesh.name) && mesh.name !== 'dino-shadow' && !mesh.material?.needAlphaBlending()) shadows.addShadowCaster(mesh);
    // The raised planks/nails cause self-shadow acne on the underlying deck.
    // Only the visible planks and float receive the dinosaur silhouette.
    if (mesh.name === 'deck plank' || mesh.name === 'life ring') mesh.receiveShadows = true;
  }

  // Post-processing: real MSAA, tone mapping (soft highlights, richer colour) and a light bloom for the fire.
  // If colours look dull or dark after this, raise exposure first (1.1 .. 1.5).
  const pipeline = new DefaultRenderingPipeline('look', true, scene, [camera]);
  pipeline.samples = Math.min(quality.samples, engine.getCaps().maxMSAASamples);
  pipeline.fxaaEnabled = pipeline.samples < 2;
  pipeline.imageProcessingEnabled = true;
  pipeline.imageProcessing.toneMappingEnabled = true;
  pipeline.imageProcessing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  pipeline.imageProcessing.exposure = LOOK.exposure; pipeline.imageProcessing.contrast = LOOK.contrast;
  pipeline.imageProcessing.colorCurvesEnabled = true;
  pipeline.imageProcessing.colorCurves = new ColorCurves();
  pipeline.imageProcessing.colorCurves.globalSaturation = LOOK.saturation;
  pipeline.bloomEnabled = quality.bloom && !!(engine.getCaps().textureHalfFloatRender || engine.getCaps().textureFloatRender);
  pipeline.bloomThreshold = LOOK.bloomThreshold; pipeline.bloomWeight = LOOK.bloomWeight;
  pipeline.bloomKernel = LOOK.bloomKernel; pipeline.bloomScale = LOOK.bloomScale;

  let time = 0, lastX = 0, lastZ = 4, firstFrame = true;
  const waterPlane = new Plane(0, 1, 0, 0);
  return {
    render(state: GameState, thrust: boolean, dt: number) {
      const animationDt = state.phase === 'paused' ? 0 : dt;
      time += animationDt;
      if (firstFrame || Math.hypot(state.x - lastX, state.z - lastZ) > 12) { lastX = state.x; lastZ = state.z; firstFrame = false; }
      const easing = 1 - Math.exp(-dt * 5);
      lastX += (state.x - lastX) * easing; lastZ += (state.z - lastZ) * easing;
      const portrait = engine.getRenderWidth() / engine.getRenderHeight() < 0.8;
      camera.fovMode = portrait ? Camera.FOVMODE_HORIZONTAL_FIXED : Camera.FOVMODE_VERTICAL_FIXED;
      camera.fov = portrait ? 0.6 : 0.78;
      camera.position.set(lastX + (portrait ? 0 : 3.1), 18, lastZ - 14);
      camera.setTarget(new Vector3(lastX, 0, lastZ + (portrait ? 5 : 6)));
      sun.position.set(lastX - sunDir.x * 55, -sunDir.y * 55, lastZ + 10 - sunDir.z * 55);
      character.update(state, thrust, animationDt, time);
      world.update(time, state.elapsed, state.checkpoint); scene.render();
    },
    aimAt(clientX: number, clientY: number): { x: number; z: number } | null {
      const rect = canvas.getBoundingClientRect();
      // Babylon applies hardwareScalingLevel internally; picking takes CSS pixels.
      const ray = scene.createPickingRay(clientX - rect.left, clientY - rect.top, Matrix.Identity(), camera);
      const distance = ray.intersectsPlane(waterPlane);
      if (distance === null) return null;
      const point = ray.origin.add(ray.direction.scale(distance));
      return { x: point.x - character.root.position.x, z: point.z - character.root.position.z };
    },
    resize() { resizeRenderer(); },
    ready() { return scene.whenReadyAsync(); },
    dispose() { scene.dispose(); engine.dispose(); },
  };
}
