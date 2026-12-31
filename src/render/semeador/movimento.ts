import * as T from "three";

/*
 * Todo o movimento acontece na placa de vídeo.
 * aPart: número da peça e brilho próprio (os números estão em escultura.ts); aOnda: 0 na raiz do filamento, 1 na ponta.
 * aEstado, um por Semeador: sorte (0 a 1), ataque (0 a 1: até 0,65 enche, depois cospe), morte (0 a 1) e se está andando (0 ou 1).
 * aClarao, um por Semeador: 1 logo depois de levar um tiro.
 */
const DOBRAR = `
attribute vec2 aPart; attribute float aOnda; attribute vec4 aEstado; attribute float aClarao; uniform float uTime;
varying float vBrilho, vMorte, vPeca, vCarga, vClarao; varying vec3 vLocal;
void girar(inout vec2 a, inout vec2 b, vec2 eixo, float g) { mat2 m = mat2(cos(g), sin(g), -sin(g), cos(g)); a = m * (a - eixo) + eixo; b = m * b; }
float pulso(float x, float a, float b, float c, float d) { return smoothstep(a, b, x) - smoothstep(c, d, x); }
void bend(inout vec3 p, inout vec3 n) {
  float id = floor(aPart.x + .5), t = uTime + aEstado.x * 20., atq = aEstado.y, m = aEstado.z, anda = aEstado.w;
  vPeca = id; vLocal = p; vMorte = m; vClarao = aClarao;
  // Carga: a bolsa incha devagar. Disparo: espreme de uma vez e a chaminé dá o coice.
  float carga = smoothstep(.0, .62, atq) * (1. - smoothstep(.62, .7, atq));
  float aperta = pulso(atq, .62, .67, .72, 1.);
  vCarga = carga;
  vBrilho = aPart.y * (1. + .35 * sin(t * 3. + p.y * 4.)) * (1. + carga * 1.8);
  bool corpo = id < 1.5 || id == 5.;
  if (corpo) {
    float barriga = smoothstep(.55, 1., p.y) * (1. - smoothstep(1.5, 1.9, p.y));
    float respira = .025 * sin(t * 1.9);
    p.xz *= 1. + respira + barriga * (.24 * carga - .14 * aperta) + barriga * .02 * sin(uTime * 40.) * carga;
    p.y += (p.y - 1.2) * (.08 * carga - .05 * aperta);
  }
  if (id == 2. || id == 3.) {
    // Coice: a chaminé afunda e tomba para trás; na carga, treme.
    vec2 a = p.zy, b = n.zy; girar(a, b, vec2(-.4, 1.84), .22 * aperta - .05 * carga * sin(uTime * 30.)); p.zy = a; n.zy = b;
    p.y -= .08 * aperta;
  }
  if (id == 4.) {
    float o = aOnda;
    p.x += sin(t * 2.4 + o * 4. + p.z * 6.) * o * .1;
    p.z += cos(t * 2.1 + o * 3.5 + p.x * 6.) * o * .08 - o * o * .38 * anda;
    p.y += o * o * .1 * anda + o * .08 * aperta;
  }
  // Flutua, balança e, andando, inclina para a frente.
  p.y += .09 * sin(t * 1.5) + .05 * aperta;
  { vec2 a = p.zy, b = n.zy; girar(a, b, vec2(0., 1.2), .16 * anda + .03 * sin(t * 1.1)); p.zy = a; n.zy = b; }
  { vec2 a = p.xy, b = n.xy; girar(a, b, vec2(0., 1.2), .04 * sin(t * .8)); p.xy = a; n.xy = b; }
  if (m > 0.) {
    // A bolsa estoura e se esvazia; tudo desaba no chão.
    float seca = smoothstep(.0, .5, m), cai = seca * seca;
    if (id == 2. || id == 3.) { vec2 a = p.zy, b = n.zy; girar(a, b, vec2(-.3, 1.7), .9 * cai); p.zy = a; n.zy = b; }
    p.y = mix(p.y, .06 + p.y * .28, cai);
    p.xz *= 1. + .35 * cai * (corpo ? 1. : .5);
  }
}
`;

const ACABAMENTO = `
varying float vBrilho, vMorte, vPeca, vCarga, vClarao; varying vec3 vLocal;
float s3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float grao3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(s3(i), s3(i + vec3(1,0,0)), f.x), mix(s3(i + vec3(0,1,0)), s3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(s3(i + vec3(0,0,1)), s3(i + vec3(1,0,1)), f.x), mix(s3(i + vec3(0,1,1)), s3(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;

export interface Relogio { value: number }

function ligar(m: T.Material, relogio: Relogio, sombra: boolean, chave: string): void {
  m.customProgramCacheKey = () => chave;
  m.onBeforeCompile = (s) => {
    s.uniforms["uTime"] = relogio;
    s.vertexShader = DOBRAR + s.vertexShader
      .replace("#include <beginnormal_vertex>", sombra ? "#include <beginnormal_vertex>" : "#include <beginnormal_vertex>\nvec3 pD = position; bend(pD, objectNormal);")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (sombra ? "vec3 nD = vec3(0., 1., 0.); bend(transformed, nD);" : "transformed = pD;"));
    s.fragmentShader = ACABAMENTO + s.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      float some_ = clamp((vMorte - .45) / .4, 0., 1.), grao_ = grao3(vLocal * 12.);
      if (grao_ < some_) discard;`);
    if (sombra) return;
    s.fragmentShader = s.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
        diffuseColor.rgb *= .85 + .3 * grao3(vLocal * (vPeca == 1. || vPeca == 2. ? 40. : 18.));
        float veia_ = 0.;
        if (vPeca < .5) {
          float v1 = pow(1. - abs(grao3(vLocal * 3.2) * 2. - 1.), 34.), v2 = pow(1. - abs(grao3(vLocal * 8. + 7.) * 2. - 1.), 40.);
          veia_ = v1 + v2 * .6;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.35, .02, .03), clamp(veia_, 0., 1.));
        }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = vPeca == 1. || vPeca == 2. ? .7 : vPeca == 5. ? .12 : vPeca == 3. ? .5 : .28 + .25 * grao3(vLocal * 9.);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        if ((vPeca < .5 || vPeca == 1.) && gl_FrontFacing) {
          float h_ = vPeca < .5 ? .004 * grao3(vLocal * 30.) + .003 * grao3(vLocal * 9.) : .004 * grao3(vLocal * 55.);
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1); normal = normalize(abs(det) * normal - sign(det) * (dFdx(h_) * r1 + dFdy(h_) * r2));
        }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float lado_ = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
        totalEmissiveRadiance += vec3(1., .16, .06) * vBrilho * (vPeca == 3. ? 1.4 + vCarga * 2.5 : .9)
          + vec3(1., .12, .04) * veia_ * (.45 + .25 * sin(vLocal.y * 6. - vCarga * 20.)) * (1. + vCarga * 2.2)
          + (vPeca < .5 ? vec3(.12, .005, .01) * pow(lado_, 4.) * (1. + vCarga * 2.) : vec3(0.))
          + vec3(.7) * vClarao + vec3(1., .3, .06) * 2. * some_ * step(grao_, some_ + .1);`);
  };
}

export function criarMateriais(relogio: Relogio, ambiente: T.Texture): { corpo: T.MeshStandardMaterial; sombra: T.MeshDepthMaterial } {
  const corpo = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, envMap: ambiente, envMapIntensity: 0.5 });
  const sombra = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  ligar(corpo, relogio, false, "semeador");
  ligar(sombra, relogio, true, "semeador-sombra");
  return { corpo, sombra };
}
