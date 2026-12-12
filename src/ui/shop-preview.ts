import { t } from '../i18n.ts';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera.js';
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight.js';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Scene } from '@babylonjs/core/scene.js';
import { createSkinnedDino } from '../scene/dino-skins.ts';
import { SKIN_IDS, type SkinSelection } from '../game/economy.ts';
import { skinDefinition } from '../game/skins.ts';

/** A separate scene: trying on a skin never changes the player's saved selection. */
export function mountShopPreview(dialog: HTMLDialogElement, canvas: HTMLCanvasElement, label: HTMLElement) {
  let engine: Engine | undefined;
  let scene: Scene | undefined;
  let camera: ArcRotateCamera | undefined;
  let model: ReturnType<typeof createSkinnedDino> | undefined;
  let selected: SkinSelection | undefined;
  const resize = () => engine?.resize();
  const render = () => {
    if (document.hidden || !dialog.open) return;
    model?.update(Math.min((engine?.getDeltaTime() ?? 0) / 1000, 0.05));
    scene?.render();
  };
  function select(id: SkinSelection) {
    if (!engine) {
      engine = new Engine(canvas, true, { stencil: false, powerPreference: 'low-power' });
      engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 1.5));
      scene = new Scene(engine);
      scene.clearColor = Color3.FromHexString('#F3EBDD').toColor4(1);
      camera = new ArcRotateCamera('shop-preview-camera', Math.PI / 4, 1.12, 11.5, new Vector3(0, 2.25, 0), scene);
      camera.lowerRadiusLimit = camera.upperRadiusLimit = 11.5;
      camera.lowerBetaLimit = 0.6; camera.upperBetaLimit = 1.48;
      camera.panningSensibility = 0;
      camera.attachControl(canvas, true);
      const fill = new HemisphericLight('shop-preview-fill', new Vector3(0, 1, 0), scene);
      fill.intensity = 0.75;
      const key = new DirectionalLight('shop-preview-key', new Vector3(-0.55, -1, -0.7), scene);
      key.intensity = 0.65;
    }
    if (selected !== id) {
      model?.dispose();
      model = createSkinnedDino(scene!, id);
      selected = id;
    }
    const name = id === 'default' ? t('Стандартный скин') : t(skinDefinition(id).name);
    label.textContent = name;
    canvas.setAttribute('aria-label', t(`Предпросмотр: ${name}. Потяни, чтобы повернуть.`));
    canvas.dataset.skinId = id;
    for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-preview-skin-id]')) {
      button.setAttribute('aria-pressed', String(button.dataset.previewSkinId === id));
    }
    resize();
  }
  dialog.addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-preview-skin-id]');
    const id = button?.dataset.previewSkinId;
    if (dialog.open && (id === 'default' || SKIN_IDS.includes(id as typeof SKIN_IDS[number]))) select(id as SkinSelection);
  });
  // Includes opening again after an advertisement, not just the menu button.
  const observer = new MutationObserver(() => {
    if (dialog.open) {
      select('default');
      camera!.alpha = Math.PI / 4; camera!.beta = 1.12;
      engine!.runRenderLoop(render);
    } else engine?.stopRenderLoop(render);
  });
  observer.observe(dialog, { attributes: true, attributeFilter: ['open'] });
  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  return { select, get selected() { return selected ?? 'default'; }, dispose() {
    observer.disconnect(); sizes.disconnect(); engine?.dispose();
  } };
}
