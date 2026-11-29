import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration.js';
import { ImageProcessingConfigurationDefines } from '@babylonjs/core/Materials/imageProcessingConfiguration.defines.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import '@babylonjs/core/Shaders/ShadersInclude/helperFunctions.js';
import '@babylonjs/core/Shaders/ShadersInclude/imageProcessingDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/imageProcessingFunctions.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { CourseRuntime } from '../../levels/types.ts';
import type { BiomeLook } from '../biomes/types.ts';

export function createWater(scene: Scene, course: CourseRuntime, look: BiomeLook) {
  const length = course.definition.length;
  const COLS = 11, wp: number[] = [], we: number[] = [], wi: number[] = [];
  for (let z = -20, r = 0; z <= length + 30; z += 2, r++) {
    const c = course.center(z), w = course.halfWidth(z);
    for (let j = 0; j < COLS; j++) { const x = c + (j / (COLS - 1) * 2 - 1) * (w + 0.8); wp.push(x, 0, z); we.push(w - Math.abs(x - c)); }
    if (r) for (let j = 0; j < COLS - 1; j++) { const a = (r - 1) * COLS + j, b = r * COLS + j; wi.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const water = new Mesh('river', scene);
  { const vd = new VertexData(); vd.positions = wp; vd.indices = wi; vd.applyToMesh(water); water.setVerticesData('edge', we, false, 1); }
  const gateDefinition = course.definition.gate;
  const foamSources = [...course.rocks, ...(gateDefinition ? [{ x: course.center(gateDefinition.z), z: gateDefinition.z, radius: gateDefinition.radius + 0.22 }] : [])];
  const foamUniformValues = foamSources.length ? foamSources.flatMap(r => [r.x, r.z, r.radius]) : [0, 0, 0];
  const waterMat = new ShaderMaterial('river shader', scene, {
    vertexSource: `precision highp float; attribute vec3 position; attribute float edge; uniform mat4 worldViewProjection; uniform mat4 world;
    varying vec3 vWorld; varying float vEdge;
    void main(){ vWorld=(world*vec4(position,1.)).xyz; vEdge=edge; gl_Position=worldViewProjection*vec4(position,1.); }`,
    fragmentSource: `precision highp float;
    varying vec3 vWorld; varying float vEdge;
    uniform float time, fogStart, fogEnd, waterDepth, variation, flowSpeed, streakStrength, foamStrength;
    uniform vec3 cameraPosition, fogColor, shallowColor, midColor, deepColor, foamColor;
    uniform vec3 rocks[${Math.max(1, foamSources.length)}];
    #include<helperFunctions>
    #include<imageProcessingDeclaration>
    #include<imageProcessingFunctions>
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y); }
    void main(){
      vec2 p=vWorld.xz;
      float flow=p.y-time*flowSpeed;
      vec3 col=mix(shallowColor,midColor,smoothstep(0.,1.8,vEdge));
      col=mix(col,deepColor,smoothstep(1.5,waterDepth,vEdge));
      col*=1.+variation*(n(vec2(p.x*.5,flow*.12))-.5);
      // Broad, low-contrast flow bands; no subpixel sparkles or white rain.
      float streak=smoothstep(.6,.95,n(vec2(p.x*1.4,flow*.18)));
      col=mix(col,foamColor,streak*streakStrength);
      float fe=vEdge+(n(vec2(flow*.8,p.x))-.5)*.4;
      float foam=(1.-smoothstep(.05,.6,fe))*(.8+.2*n(vec2(p.x,flow)*2.));
      float rf=0.;
      float ringNoise=(n(vec2(p.x,flow)*1.8)-.5)*.25;
      for(int i=0;i<${foamSources.length};i++){
        vec3 r=rocks[i]; vec2 d=p-r.xy;
        float ring=1.-smoothstep(.0,.55,length(d)-r.z+ringNoise);
        float wake=(1.-smoothstep(r.z*.35,r.z*.75,abs(d.x)))
          *smoothstep(0.,r.z,d.y)*(1.-smoothstep(r.z,r.z*3.5,d.y));
        rf=max(rf,max(ring,wake*.28));
      }
      col=mix(col,foamColor,clamp(max(foam,rf),0.,1.)*foamStrength);
      float fog=clamp((length(vWorld-cameraPosition)-fogStart)/(fogEnd-fogStart),0.,1.);
      col=mix(col,fogColor,fog);
      // Match StandardMaterial in both HDR post-processing and the LDR fallback.
      vec4 color=vec4(col,1.);
      #ifdef IMAGEPROCESSINGPOSTPROCESS
      color.rgb=toLinearSpace(color.rgb);
      #else
      #ifdef IMAGEPROCESSING
      color.rgb=toLinearSpace(color.rgb); color=applyImageProcessing(color);
      #endif
      #endif
      gl_FragColor=color;
    }`,
  }, { attributes: ['position', 'edge'], uniforms: ['worldViewProjection', 'world', 'time', 'cameraPosition', 'fogColor', 'fogStart', 'fogEnd', 'rocks', 'shallowColor', 'midColor', 'deepColor', 'foamColor', 'waterDepth', 'variation', 'flowSpeed', 'streakStrength', 'foamStrength'] });
  waterMat.backFaceCulling = false;
  waterMat.setArray3('rocks', foamUniformValues);
  waterMat.setColor3('shallowColor', Color3.FromHexString(look.waterShallow));
  waterMat.setColor3('midColor', Color3.FromHexString(look.waterMid));
  waterMat.setColor3('deepColor', Color3.FromHexString(look.waterDeep));
  waterMat.setColor3('foamColor', Color3.FromHexString(look.foamColor));
  waterMat.setFloat('waterDepth', look.waterDepth); waterMat.setFloat('variation', look.waterVariation);
  waterMat.setFloat('flowSpeed', look.waterFlow); waterMat.setFloat('streakStrength', look.waterStreaks);
  waterMat.setFloat('foamStrength', look.foamStrength);
  const imageProcessing = scene.imageProcessingConfiguration;
  const imageDefines = new ImageProcessingConfigurationDefines();
  const waterUniforms = [...waterMat.options.uniforms];
  const syncImageProcessing = () => {
    imageProcessing.prepareDefines(imageDefines);
    waterMat.options.defines = imageDefines.toString().trim().split('\n');
    const uniforms = [...waterUniforms], samplers: string[] = [];
    ImageProcessingConfiguration.PrepareUniforms(uniforms, imageDefines);
    ImageProcessingConfiguration.PrepareSamplers(samplers, imageDefines);
    waterMat.options.uniforms = uniforms; waterMat.options.samplers = samplers;
  };
  syncImageProcessing();
  const imageObserver = imageProcessing.onUpdateParameters.add(syncImageProcessing);
  scene.onDisposeObservable.addOnce(() => imageProcessing.onUpdateParameters.remove(imageObserver));
  waterMat.onBindObservable.add(() => {
    const effect = waterMat.getEffect();
    if (effect) imageProcessing.bind(effect);
  });
  water.material = waterMat;

  return {
    update(time: number) {
      waterMat.setFloat('time', time);
      waterMat.setFloat('fogStart', scene.fogStart); waterMat.setFloat('fogEnd', scene.fogEnd);
      waterMat.setColor3('fogColor', scene.fogColor);
      const cam = scene.activeCamera; if (cam) waterMat.setVector3('cameraPosition', cam.globalPosition);
    },
  };
}
