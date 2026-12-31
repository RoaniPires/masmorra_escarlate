import { makeFreezable } from "../ice-shader";
import { DoubleSide, type Material, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, type Texture } from "three";
import { BASE } from "./escultura";

/*
 * Todo o movimento acontece na placa de vídeo.
 * aPart: número da peça e brilho próprio. Os números estão em escultura.ts.
 * aEstado, um por Sino: sorte (0 a 1), ataque (0 a 1), morte (0 a 1) e se está andando (0 ou 1).
 * aClarao, um por Sino: 1 logo depois de levar um tiro.
 */
const DOBRAR = `
attribute vec2 aPart; attribute vec4 aEstado; attribute float aClarao; uniform float uTime;
varying float vBrilho, vMorte, vPeca, vClarao; varying vec3 vLocal;
void girar(inout vec2 a, inout vec2 b, vec2 eixo, float g) { mat2 m = mat2(cos(g), sin(g), -sin(g), cos(g)); a = m * (a - eixo) + eixo; b = m * b; }
float pulso(float x, float a, float b, float c, float d) { return smoothstep(a, b, x) - smoothstep(c, d, x); }
void bend(inout vec3 p, inout vec3 n) {
  float id = floor(aPart.x + .5), t = uTime + aEstado.x * 20., atq = aEstado.y, m = aEstado.z, anda = aEstado.w;
  vPeca = id; vLocal = p; vMorte = m; vClarao = aClarao; vBrilho = aPart.y * (1. + .3 * sin(t * 4. + p.x * 3.));
  bool bronze = id < 1.5 || id == 5., viva = !bronze;
  // Ataque: ergue o sino, segura no alto tremendo e bate no chão.
  float ergue = smoothstep(0., .42, atq) * (1. - smoothstep(.44, .5, atq)), bate = pulso(atq, .48, .52, .56, .85);
  float treme = pulso(atq, .25, .4, .42, .46) * sin(uTime * 70.) * .03;
  // Passo: dá um tranco para a frente e assenta com peso.
  float fase = fract(t * .55), tranco = anda * pulso(fase, .0, .25, .3, .6);
  float sobe = .75 * ergue + .14 * tranco;
  if (viva) {
    float respira = .035 * sin(t * 1.7), solto = smoothstep(.75, .2, p.y);
    p.xz *= 1. + respira + .28 * bate * solto - .12 * ergue * solto;
    p.y *= 1. - .3 * bate;
    if (id == 2. || id == 3.) p.y += sobe * smoothstep(.15, .62, p.y) * 1.1; // a carne estica atrás do sino
    if (id == 4.) { float longe = length(p.xz); p.y += .05 * sin(t * 3. - longe * 5.) * smoothstep(.8, 1.4, longe); p.xz *= 1. + .03 * sin(t * 2. - longe * 3.); }
    if (id == 3.) vBrilho *= 1. + ergue * 2.5;
  }
  if (bronze) {
    vec2 a = p.zy, b = n.zy; girar(a, b, vec2(.8, ${BASE.toFixed(2)}), -.25 * tranco + .08 * ergue); p.zy = a; n.zy = b;
    p.y += sobe + treme; p.x += treme;
    if (id == 5.) { float d = max(0., .3 - p.z); p.y -= sobe * smoothstep(0., .6, d); p.x += sin(t * 2. + p.y * 3.) * .04 * d; }
  }
  { vec2 a = p.xy, b = n.xy; girar(a, b, vec2(0., .2), .03 * sin(t * .9) * anda); p.xy = a; n.xy = b; }
  p.z += .12 * tranco;
  if (m > 0.) { // o sino tomba e a carne se esvazia
    if (bronze) { float cai = smoothstep(.05, .4, m); cai *= cai; vec2 a = p.xy, b = n.xy; girar(a, b, vec2(.8, .3), -.32 * cai); p.xy = a; n.xy = b; p.y -= .3 * cai; p.y = max(p.y, .0); }
    else { float seca = smoothstep(.0, .45, m); p.y *= 1. - .85 * seca; p.xz *= 1. + .3 * seca; }
  }
}
`;

/** A inscrição em volta do sino e a rachadura acesa na frente, desenhadas ponto a ponto. */
const ACABAMENTO = `
varying float vBrilho, vMorte, vPeca, vClarao; varying vec3 vLocal;
float s3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float grao3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(s3(i), s3(i + vec3(1,0,0)), f.x), mix(s3(i + vec3(0,1,0)), s3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(s3(i + vec3(0,0,1)), s3(i + vec3(1,0,1)), f.x), mix(s3(i + vec3(0,1,1)), s3(i + vec3(1,1,1)), f.x), f.y), f.z); }
// Inscrição em volta do sino e uma rachadura acesa na frente.
vec3 marcas(vec3 q) {
  float a = atan(q.x, q.z), y = q.y - ${BASE.toFixed(2)};
  float faixa = step(abs(y - 1.06), .045), u = fract(a * 7.), c = floor(a * 7.), h = s3(vec3(c, 3., 1.));
  vec2 l = vec2(u - .5, (y - 1.06) / .045);
  float letra = faixa * (h < .33 ? smoothstep(.12, .05, abs(l.x)) : h < .66 ? smoothstep(.15, .06, abs(abs(l.y) - .5)) * step(abs(l.x), .3) : smoothstep(.12, .05, abs(l.x + l.y * .3)));
  float rx = a - (.35 + .08 * sin(y * 11.) + .03 * sin(y * 31.)), racha = exp(-pow(rx / .012, 2.)) * smoothstep(1.05, .7, y) * step(.02, y);
  return vec3(letra, racha, faixa);
}
`;

export interface Relogio {
  value: number;
}

function ligar(material: Material, relogio: Relogio, sombra: boolean, chave: string): void {
  material.customProgramCacheKey = () => chave;
  material.onBeforeCompile = (programa) => {
    programa.uniforms["uTime"] = relogio;
    programa.vertexShader = DOBRAR + programa.vertexShader
      .replace("#include <beginnormal_vertex>", sombra ? "#include <beginnormal_vertex>" : "#include <beginnormal_vertex>\nvec3 pD = position; bend(pD, objectNormal);")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${sombra ? "vec3 nD = vec3(0., 1., 0.); bend(transformed, nD);" : "transformed = pD;"}`);
    programa.fragmentShader = ACABAMENTO + programa.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      float some_ = clamp((vMorte - (vPeca < 1.5 || vPeca == 5. ? .7 : .4)) / .28, 0., 1.), grao_ = grao3(vLocal * 14.);
      if (grao_ < some_) discard;`);
    if (sombra) return;
    programa.fragmentShader = programa.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 mk = vPeca < .5 ? marcas(vLocal) : vec3(0.);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.08, .03, .02), mk.x * .85) * (vPeca < .5 ? .85 + .25 * grao3(vLocal * 30.) : 1.);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .03, .05), mk.y);`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
        metalnessFactor = vPeca < 1.5 || vPeca == 5. ? .75 * (1. - ferrugem_) : 0.;`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        float ferrugem_ = 1. - smoothstep(.0, .05, length(diffuseColor.rgb - vec3(.016, .002, .004)));
        roughnessFactor = vPeca < 1.5 || vPeca == 5. ? .5 + .4 * ferrugem_ + .2 * grao3(vLocal * 22.) : vPeca == 3. ? .15 : .35;`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        if (vPeca < .5 && gl_FrontFacing) {
          float h_ = .003 * grao3(vLocal * 45.) + .0035 * mk.x - .004 * mk.y + .002 * grao3(vLocal * 12.);
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1); normal = normalize(abs(det) * normal - sign(det) * (dFdx(h_) * r1 + dFdy(h_) * r2));
        }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1., .14, .05) * ((vPeca < .5 ? vBrilho * .5 : vBrilho * 1.3) + mk.y * 2.4) + vec3(1., .3, .06) * 2. * some_ * step(grao_, some_ + .1) + vec3(.7) * vClarao;`);
  };
}

export function criarMateriais(relogio: Relogio, ambiente: Texture): { corpo: MeshStandardMaterial; sombra: MeshDepthMaterial } {
  const corpo = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, envMap: ambiente, envMapIntensity: 0.45 });
  const sombra = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  ligar(corpo, relogio, false, "sino");
  makeFreezable(corpo);
  ligar(sombra, relogio, true, "sino-sombra");
  makeFreezable(sombra);
  return { corpo, sombra };
}
