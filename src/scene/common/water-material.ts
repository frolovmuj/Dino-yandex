import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase.js';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer.js';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine.js';
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { BiomeLook } from '../biomes/types.ts';

// Procedural albedo only: Babylon supplies native filtered shadows, fog and HDR/LDR processing.
export class RiverMaterialPlugin extends MaterialPluginBase {
  time = 0;
  private readonly colors: Record<string, Color3>;
  private readonly rocks: number[];
  private readonly look: BiomeLook;

  constructor(material: StandardMaterial, look: BiomeLook, rocks: number[]) {
    super(material, 'river surface', 200, { RIVER_ROCK_COUNT: Math.max(1, rocks.length / 3) }, true, true);
    this.look = look;
    this.rocks = rocks.length ? rocks : [0, -10000, 1];
    this.colors = { shallowColor: Color3.FromHexString(look.waterShallow),
      midColor: Color3.FromHexString(look.waterMid), deepColor: Color3.FromHexString(look.waterDeep),
      foamColor: Color3.FromHexString(look.foamColor) };
  }

  override getAttributes(attributes: string[]) { attributes.push('edge'); }

  override getUniforms() {
    return {
      externalUniforms: ['time', 'waterDepth', 'variation', 'flowSpeed', 'streakStrength', 'foamStrength',
        'shallowColor', 'midColor', 'deepColor', 'foamColor', 'rocks'],
    };
  }

  override bindForSubMesh(_uniformBuffer: UniformBuffer, _scene: Scene, _engine: AbstractEngine, subMesh: SubMesh) {
    const effect = subMesh.effect;
    if (!effect) return;
    effect.setFloat('time', this.time);
    effect.setFloat('waterDepth', this.look.waterDepth); effect.setFloat('variation', this.look.waterVariation);
    effect.setFloat('flowSpeed', this.look.waterFlow); effect.setFloat('streakStrength', this.look.waterStreaks);
    effect.setFloat('foamStrength', this.look.foamStrength); effect.setArray3('rocks', this.rocks);
    for (const [name, color] of Object.entries(this.colors)) effect.setColor3(name, color);
  }

  override getCustomCode(shaderType: string): Record<string, string> {
    if (shaderType === 'vertex') return {
      CUSTOM_VERTEX_DEFINITIONS: 'attribute float edge; varying float vRiverEdge;',
      CUSTOM_VERTEX_MAIN_END: 'vRiverEdge=edge;',
    };
    return {
      // Declared here, not via getUniforms().fragment: Babylon injects that only in the non-UBO
      // shader path, so on WebGL2 the uniforms were missing and the river shader failed to compile.
      CUSTOM_FRAGMENT_DEFINITIONS: `uniform float time, waterDepth, variation, flowSpeed, streakStrength, foamStrength;
        uniform vec3 shallowColor, midColor, deepColor, foamColor;
        uniform vec3 rocks[RIVER_ROCK_COUNT];
        varying float vRiverEdge;
        float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y); }`,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
      vec2 p=vPositionW.xz;
      float flow=p.y-time*flowSpeed;
      vec3 col=mix(shallowColor,midColor,smoothstep(0.,1.8,vRiverEdge));
      col=mix(col,deepColor,smoothstep(1.5,waterDepth,vRiverEdge));
      col*=1.+variation*(n(vec2(p.x*.5,flow*.12))-.5);
      // Broad, low-contrast flow bands; no subpixel sparkles or white rain.
      float streak=smoothstep(.6,.95,n(vec2(p.x*1.4,flow*.18)));
      col=mix(col,foamColor,streak*streakStrength);
      float fe=vRiverEdge+(n(vec2(flow*.8,p.x))-.5)*.4;
      float foam=(1.-smoothstep(.05,.6,fe))*(.8+.2*n(vec2(p.x,flow)*2.));
      float rf=0.;
      float ringNoise=(n(vec2(p.x,flow)*1.8)-.5)*.25;
      for(int i=0;i<RIVER_ROCK_COUNT;i++){
        vec3 r=rocks[i]; vec2 d=p-r.xy;
        float ring=1.-smoothstep(.0,.55,length(d)-r.z+ringNoise);
        float wake=(1.-smoothstep(r.z*.35,r.z*.75,abs(d.x)))
          *smoothstep(0.,r.z,d.y)*(1.-smoothstep(r.z,r.z*3.5,d.y));
        rf=max(rf,max(ring,wake*.28));
      }
      col=mix(col,foamColor,clamp(max(foam,rf),0.,1.)*foamStrength);
      baseColor.rgb=col;`,
    };
  }
}
