import { makeFreezable } from "../ice-shader";
import { MeshDepthMaterial, MeshStandardMaterial, DoubleSide, type Material, RGBADepthPacking, type Texture } from "three";
import { ALONGAR } from "./escultura";

/*
 * Todo o movimento acontece na placa de vídeo, para caberem muitos Penitentes na tela.
 * aPart: número da peça e brilho próprio. Os números estão em escultura.ts.
 * aEstado, um por Penitente: sorte (0 a 1), máscara aberta (0 a 1), ataque (0 a 1) e morte (0 a 1).
 * aClarao, um por Penitente: 1 logo depois de levar um tiro.
 */
const DOBRAR = `
attribute vec2 aPart; attribute vec4 aEstado; attribute float aClarao; uniform float uTime;
varying float vBrilho, vMorte, vPeca, vClarao; varying vec3 vLocal;
float pulso(float x, float a, float b, float c, float d) { return smoothstep(a, b, x) - smoothstep(c, d, x); }
float sorte(float n) { return fract(sin(n * 127.1) * 43758.5); }
float tranco(float t) { float i = floor(t); return mix(sorte(i), sorte(i + 1.), smoothstep(0., .18, fract(t))) - .5; }
void girar(inout vec2 a, inout vec2 b, vec2 eixo, float g) { mat2 m = mat2(cos(g), sin(g), -sin(g), cos(g)); a = m * (a - eixo) + eixo; b = m * b; }
void bend(inout vec3 p, inout vec3 n) {
  p.y /= ${ALONGAR};
  float id = floor(aPart.x + .5), t = uTime + aEstado.x * 20., abre = aEstado.y, atq = aEstado.z, m = aEstado.w;
  vBrilho = aPart.y * (1. + .35 * sin(t * 3.)) ; vMorte = m; vClarao = aClarao; vLocal = p; vPeca = id;
  // O bote: encolhe, rasga com o braço grande, rasga com os dois finos e morde.
  float agacha = pulso(atq, 0., .13, .17, .22), g1 = pulso(atq, .17, .22, .28, .4), prep2 = pulso(atq, .24, .34, .36, .4), g2 = pulso(atq, .36, .41, .47, .56);
  float prep3 = pulso(atq, .44, .55, .58, .61), morde = pulso(atq, .57, .62, .72, 1.), feroz = pulso(atq, .02, .1, .8, 1.);
  abre = max(abre, feroz);
  if (id > 10.5) { // claw trails
    float ini = id == 11. ? .18 : id == 12. ? .37 : .58, prog = (atq - ini) / .2;
    if (SOMBRA > .5 || prog < 0. || prog > 1.) { p = vec3(0.); return; }
    vMorte = .68 + .3 * prog; vBrilho = .75; p.xz *= .85 + .35 * prog;
    if (id == 13.) { p.y = 1. + p.x * 1.1; p.x = sin(p.y * 3.) * .06; }
  }
  bool cabeca = id == 1. || id == 2. || id == 3. || id == 5., roupa = id == 0. || id == 8.;
  if (id == 5.) vBrilho *= .4 + abre * 1.3;
  if (id == 2. || id == 3.) { // as duas metades abrem como portas
    float lado = id == 3. ? 1. : -1.; vec2 a = p.zx, b = n.zx;
    girar(a, b, vec2(.12, lado * .25), lado * (abre * 1.25 + .035 * tranco(t * 7. + id)));
    p.zx = a; n.zx = b; p.x += lado * abre * .05;
  }
  if (cabeca) {
    vec2 a = p.yz, b = n.yz; girar(a, b, vec2(1.5, 0.), -.16 + .3 * tranco(t * 1.9 + 4.) - abre * .16); p.yz = a; n.yz = b;
    a = p.xy; b = n.xy; girar(a, b, vec2(0., 1.5), .62 * tranco(t * 1.15)); p.xy = a; n.xy = b;
    a = p.zx; b = n.zx; girar(a, b, vec2(0.), .75 * tranco(t * 1.55 + 2.) * (1. - abre)); p.zx = a; n.zx = b;
  }
  if (id == 6.) { vec2 a = p.xy, b = n.xy; girar(a, b, vec2(0., 1.84), t * .25 + 1.4 * tranco(t * .9)); p.xy = a; n.xy = b; p.y += .04 * sin(t * 2.7); }
  if (id == 4. || id == 7.) {
    float lado = id == 4. ? -1. : 1., golpe = (id == 4. ? g1 : g2) + morde, arma = (id == 4. ? agacha : prep2 + agacha * .4) + prep3;
    vec3 o = vec3(lado * .2, 1.35, .08); p = o + (p - o) * (1. + golpe * vec3(.05, 0., .5));
    vec2 a = p.yz, b = n.yz; girar(a, b, o.yz, .22 * tranco(t * 3.3 + id) * (1. - feroz) - 1.5 * arma + .75 * golpe); p.yz = a; n.yz = b;
    a = p.zx; b = n.zx; girar(a, b, o.zx, lado * (.6 * arma - .8 * golpe)); p.zx = a; n.zx = b;
  }
  if (cabeca) { p.z += .2 * morde; p.x += .014 * sin(uTime * 78. + p.y * 9.) * feroz; }
  if (roupa) {
    float solto = pow(clamp(1. - p.y / 1.45, 0., 1.), 1.4), v = atan(p.x, p.z);
    p.x += sin(t * 2.3 + p.y * 4.5 + v * 2.) * .11 * solto; p.z += cos(t * 1.9 + p.y * 4. + v * 2.) * .1 * solto - .16 * solto;
  }
  { // o corpo inteiro participa do bote
    vec2 a = p.zx, b = n.zx; girar(a, b, vec2(0.), -.45 * agacha + .6 * g1 - .65 * g2); p.zx = a; n.zx = b;
    p.y *= 1. - .22 * agacha - .08 * morde;
    if (roupa) p.xz *= 1. + (.3 * morde + .16 * (g1 + g2)) * clamp(1. - p.y, 0., 1.);
    p.z += p.y * (-.2 * agacha + .2 * g1 + .22 * g2 + .42 * morde) - .12 * agacha + .22 * g1 + .28 * g2 + .55 * morde;
  }
  p.x += sin(t * 1.3) * .04 * p.y; p.y = p.y * ${ALONGAR} + .12 + .07 * sin(t * 2.1);
  if (m > 0.) { // o manto cai vazio
    float cai = smoothstep(.22, .62, m); cai *= cai;
    p.y *= 1. + .16 * sin(clamp(m / .22, 0., 1.) * 3.14);
    if (roupa || id == 1.) { p.xz *= 1. + cai * .45; p.y = mix(p.y, .05 + .09 * sin(p.x * 9.) * sin(p.z * 8.) + .06 * vLocal.y, cai); }
    else if (id == 5.) p *= 1. - cai;
    else { p.xz *= 1. + cai * .8; p.y = max(.06, p.y - 3. * cai * p.y); }
  }
}
`;

/** Cores e brilhos calculados ponto a ponto. */
const ACABAMENTO = `
varying float vBrilho, vMorte, vPeca, vClarao; varying vec3 vLocal;
float s3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float grao3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(s3(i), s3(i + vec3(1,0,0)), f.x), mix(s3(i + vec3(0,1,0)), s3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(s3(i + vec3(0,0,1)), s3(i + vec3(1,0,1)), f.x), mix(s3(i + vec3(0,1,1)), s3(i + vec3(1,1,1)), f.x), f.y), f.z); }
bool ehPano() { return vPeca < 1.5 || abs(vPeca - 8.) < .5; }
bool ehLouca() { return vPeca > 1.5 && vPeca < 3.5; }
bool ehEstola() { return abs(vPeca - 9.) < .5; }
`;

/** Quem está morrendo se desfaz em grãos; os rastros das garras, em fiapos. */
const DESFAZER = `
  float some_ = clamp((vMorte - .68) / .3, 0., 1.), grao = 1.;
  if (some_ > 0.) {
    grao = vPeca > 10.5 ? grao3(vec3(length(vLocal.xz) * 34., vLocal.y * 3., atan(vLocal.x, vLocal.z) * 5.)) : grao3(vLocal * 17.);
    if (grao < some_) discard;
  }
`;

export interface Relogio {
  value: number;
}

function ligar(material: Material, relogio: Relogio, sombra: boolean): void {
  material.customProgramCacheKey = () => `penitente-${sombra}`;
  material.onBeforeCompile = (programa) => {
    programa.uniforms["uTime"] = relogio;
    const cabecalho = `#define SOMBRA ${sombra ? "1." : "0."}\n${DOBRAR}`;
    programa.vertexShader =
      cabecalho +
      programa.vertexShader
        .replace("#include <beginnormal_vertex>", sombra ? "#include <beginnormal_vertex>" : "#include <beginnormal_vertex>\nvec3 pD = position; bend(pD, objectNormal);")
        .replace("#include <begin_vertex>", `#include <begin_vertex>\n${sombra ? "vec3 nD = vec3(0., 1., 0.); bend(transformed, nD);" : "transformed = pD;"}`);
    programa.fragmentShader =
      ACABAMENTO +
      programa.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${DESFAZER}`);
    if (sombra) return;

    programa.fragmentShader = programa.fragmentShader
      .replace("#include <color_fragment>", "#include <color_fragment>\nif (!gl_FrontFacing && ehPano()) diffuseColor.rgb *= .25;")
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = ehLouca() ? .28 : ehEstola() ? .55 : ehPano() ? .92 : vPeca > 4.5 && vPeca < 5.5 ? .15 : .34;")
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nif (ehPano()) { reflectedLight.indirectSpecular *= .15; reflectedLight.directSpecular *= .4; }")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float contorno = pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 2.6);
        totalEmissiveRadiance += vec3(1., .1, .05) * vBrilho * 1.5;
        totalEmissiveRadiance += vec3(1., .25, .05) * 2. * some_ * step(grao, some_ + .1) * step(vPeca, 10.5);
        totalEmissiveRadiance += vec3(.6, .06, .07) * contorno * (ehPano() ? .3 : .22) + vec3(.7) * vClarao;`);
  };
}

export function criarMateriais(relogio: Relogio, ambiente: Texture): { corpo: MeshStandardMaterial; sombra: MeshDepthMaterial } {
  const corpo = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, envMap: ambiente, envMapIntensity: 0.3 });
  const sombra = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  ligar(corpo, relogio, false);
  makeFreezable(corpo);
  ligar(sombra, relogio, true);
  makeFreezable(sombra);
  return { corpo, sombra };
}
