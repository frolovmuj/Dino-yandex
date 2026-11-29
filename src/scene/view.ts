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
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Plane } from '@babylonjs/core/Maths/math.plane';
import '@babylonjs/core/Culling/ray';
import '@babylonjs/core/Rendering/outlineRenderer';
import type { GameState } from '../game/simulation';
import { createWorld } from './world';
import { createDinosaur } from './dinosaur';

export function createView(canvas: HTMLCanvasElement) {
  const engine = new Engine(canvas, true, { stencil: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  // Level 1 = one canvas pixel per CSS pixel. The old formula gave 1.33 on a 2x screen, i.e. rendered BELOW CSS resolution and stretched it: that is the "soft, grainy" look.
  // Now we render at up to 1.5 device pixels per CSS pixel. Set RENDER_SCALE_CAP to 2 for maximum sharpness (heavier), or 1 for weak GPUs.
  const RENDER_SCALE_CAP = 1.5;
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, RENDER_SCALE_CAP));
  const scene = new Scene(engine); scene.clearColor = Color4.FromHexString('#f0c49eff');
  scene.fogMode = Scene.FOGMODE_LINEAR; scene.fogStart = 45; scene.fogEnd = 100;
  scene.fogColor = Color3.FromHexString('#f0c49e'); scene.ambientColor = new Color3(0.2, 0.2, 0.17);
  const camera = new FreeCamera('follow camera', new Vector3(0, 18, -13), scene);
  camera.minZ = 0.1; camera.maxZ = 150; camera.fov = 0.78;

  // Cool sky fill + warm bounce from the ground, and a stronger warm sun: this is what gives forms and shadows.
  const light = new HemisphericLight('soft sky', new Vector3(-0.3, 1, -0.4), scene);
  light.intensity = 0.85; light.diffuse = Color3.FromHexString('#e3ecff'); light.groundColor = Color3.FromHexString('#f2cfae'); // lighter bounce: shaded cliff faces were nearly black
  const sun = new DirectionalLight('afternoon sun', new Vector3(0.6, -1, 0.5), scene);
  sun.intensity = 0.9; sun.diffuse = Color3.FromHexString('#ffd9a3'); sun.specular = Color3.Black();

  // The shadow box is small and slides with the player, so shadows stay sharp without covering the whole course.
  const sunDir = sun.direction.clone().normalize();
  sun.autoUpdateExtends = false;
  sun.orthoLeft = -30; sun.orthoRight = 30; sun.orthoBottom = -30; sun.orthoTop = 30;
  sun.shadowMinZ = 1; sun.shadowMaxZ = 130;
  const shadows = new ShadowGenerator(2048, sun); // drop to 1024 if the game gets slow
  shadows.usePercentageCloserFiltering = true;
  shadows.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
  shadows.bias = 0.005; shadows.normalBias = 0.03; // a bit higher: removes the dotted acne on the raft planks shadows.setDarkness(0.55);

  const world = createWorld(scene), character = createDinosaur(scene);
  for (const mesh of world.casters) shadows.addShadowCaster(mesh);
  for (const mesh of character.root.getChildMeshes()) {
    if (/^dino-/.test(mesh.name) && mesh.name !== 'dino-shadow') shadows.addShadowCaster(mesh);
    if (/deck|life ring/.test(mesh.name)) mesh.receiveShadows = true;
  }

  // Post-processing: real MSAA, tone mapping (soft highlights, richer colour) and a light bloom for the fire.
  // If colours look dull or dark after this, raise exposure first (1.1 .. 1.5).
  const pipeline = new DefaultRenderingPipeline('look', true, scene, [camera]);
  pipeline.samples = 4;
  pipeline.fxaaEnabled = engine.webGLVersion < 2;
  pipeline.imageProcessingEnabled = true;
  pipeline.imageProcessing.toneMappingEnabled = true;
  pipeline.imageProcessing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  pipeline.imageProcessing.exposure = 1.25; pipeline.imageProcessing.contrast = 1.1;
  pipeline.bloomEnabled = true; pipeline.bloomThreshold = 0.9; pipeline.bloomWeight = 0.3; pipeline.bloomKernel = 48; pipeline.bloomScale = 0.5;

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
    resize() { engine.resize(); },
    ready() { return scene.whenReadyAsync(); },
    dispose() { scene.dispose(); engine.dispose(); },
  };
}