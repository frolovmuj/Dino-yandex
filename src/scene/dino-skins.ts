import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { SkinSelection } from '../game/economy.ts';
import { skinDefinition } from '../game/skins.ts';
import { createDinoModel } from './dino-model.ts';
import { applyMandarinPeelTexture, applyPreviewSkinFeatures } from '../preview/skin-features.ts';
import { applyBlueberryFeatures, applyWatermelonFeatures } from '../preview/fruit-skins.ts';
import { applyCaptainFeatures, applyKingFeatures, applyVolcanoFeatures } from '../preview/premium-skins.ts';

export function createSkinnedDino(scene: Scene, id: SkinSelection) {
  const previousMaterials = new Set(scene.materials), previousTextures = new Set(scene.textures);
  const skin = id === 'default' ? undefined : skinDefinition(id);
  const model = createDinoModel(scene, { color: skin ? Number.parseInt(skin.body.slice(1), 16) : 0x5fcf6b, hat: !skin });
  if (skin) {
    const belly = scene.getMaterialByName('dino supplied belly');
    if (belly instanceof StandardMaterial) belly.diffuseColor = Color3.FromHexString(skin.belly);
    switch (skin.theme) {
      case 'mandarin': applyPreviewSkinFeatures(scene, 'mandarin'); applyMandarinPeelTexture(scene); break;
      case 'ice': applyPreviewSkinFeatures(scene, 'ice'); break;
      case 'blueberry': applyBlueberryFeatures(scene); break;
      case 'watermelon': applyWatermelonFeatures(scene); break;
      case 'captain': applyCaptainFeatures(scene); break;
      case 'volcano': applyVolcanoFeatures(scene); break;
      case 'king': applyKingFeatures(scene); break;
    }
  }
  model.object.metadata = { skinId: id, skinName: skin?.name ?? 'Стандартный скин' };
  const materials = scene.materials.filter(material => !previousMaterials.has(material));
  const textures = scene.textures.filter(texture => !previousTextures.has(texture));
  return { ...model, dispose() {
    model.object.dispose();
    for (const material of materials) material.dispose();
    for (const texture of textures) texture.dispose();
  } };
}
