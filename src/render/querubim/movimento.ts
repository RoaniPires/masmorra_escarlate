import { makeFreezable } from "../ice-shader";
import { DoubleSide, type Material, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking } from "three";
import { BOCA } from "./escultura";

/*
 * Todo o movimento acontece na placa de vídeo, para caberem muitos Querubins na tela.
 * aPart: número da peça e brilho próprio. Os números estão em escultura.ts.
 * aEstado, um por Querubim: sorte (0 a 1), mergulho (0 a 1), morte (0 a 1) e um valor sem uso.
 * aClarao, um por Querubim: 1 logo depois de levar um tiro.
 */
const DOBRAR = `
attribute vec2 aPart; attribute vec4 aEstado; attribute float aClarao; uniform float uTime;
varying float vBrilho, vMorte, vPeca, vClarao; varying vec3 vLocal;
void girar(inout vec2 a, inout vec2 b, vec2 eixo, float g) { mat2 m = mat2(cos(g), sin(g), -sin(g), cos(g)); a = m * (a - eixo) + eixo; b = m * b; }
void bend(inout vec3 p, inout vec3 n) {
  float id = floor(aPart.x + .5), t = uTime + aEstado.x * 20., atq = aEstado.y, m = aEstado.z;
  vPeca = id; vLocal = p; vMorte = m; vClarao = aClarao; vBrilho = aPart.y * (1. + .35 * sin(t * 5.));
  // O mergulho: recua, abre a boca além do normal e se joga.
  float recua = smoothstep(0., .18, atq) - smoothstep(.18, .3, atq), bote = smoothstep(.15, .32, atq) - smoothstep(.6, 1., atq);
  if (id < 2.5) vBrilho *= 1. + (recua + bote) * 2.5;
  if (id == 1.) { vec2 a = p.yz, b = n.yz; girar(a, b, vec2(${BOCA.toFixed(3)}, -.24), .08 + .05 * sin(t * 3.) + recua * .5 + bote * 1.15); p.yz = a; n.yz = b; }
  if (id > 2.5 && id < 6.5) {
    float lado = id == 3. || id == 5. ? -1. : 1., tras = id > 4.5 ? 1. : 0.;
    float bate = (sin(t * (44. + tras * 5.) + tras * 1.9) * .7 + .15) * (1. - step(.001, m)) + m * .6;
    vec2 a = p.xy, b = n.xy; girar(a, b, vec2(lado * .16, .1), lado * bate); p.xy = a; n.xy = b;
  }
  if (id == 7.) { float ao = clamp(-(p.z + .14) / 1.15, 0., 1.); p.y += sin(t * 9. - ao * 7.) * .13 * ao + bote * ao * .3; p.x += sin(t * 6.3 - ao * 5.) * .11 * ao; }
  vec2 a = p.yz, b = n.yz; girar(a, b, vec2(0.), .1 * sin(t * 2.3) + bote * .8 - recua * .4); p.yz = a; n.yz = b;
  a = p.xy; b = n.xy; girar(a, b, vec2(0.), .22 * sin(t * 1.6 + 1.)); p.xy = a; n.xy = b;
  a = p.zx; b = n.zx; girar(a, b, vec2(0.), .18 * sin(t * 2.7)); p.zx = a; n.zx = b;
  p.z += bote * .6 - recua * .28;
  p.y += 1. + .1 * sin(t * 3.3) - bote * .42;
  if (m > 0.) { float c = m * m; p.y = max(.03 + abs(p.x - .1) * .04, p.y - 4. * c); p.xz *= 1. + m * .5; }
}
`;

/** Os riscos finos do rosto, desenhados ponto a ponto: pálpebras, narinas, lágrimas, trincas e a rachadura. */
const ACABAMENTO = `
varying float vBrilho, vMorte, vPeca, vClarao; varying vec3 vLocal;
float s3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float grao3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(s3(i), s3(i + vec3(1,0,0)), f.x), mix(s3(i + vec3(0,1,0)), s3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(s3(i + vec3(0,0,1)), s3(i + vec3(1,0,1)), f.x), mix(s3(i + vec3(0,1,1)), s3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float G1(float d, float l) { return exp(-(d / l) * (d / l)); }
// Os riscos do rosto: fenda das pálpebras, dobra acima delas, narinas, cantos da boca, lágrimas e trincas.
vec4 riscos(vec3 q) {
  vec3 d = normalize(q); float ax = abs(d.x), ex = ax - .3, ey = d.y - .055, frente = smoothstep(.15, .7, d.z);
  float amendoa = max(0., 1. - pow(ex / .105, 2.));
  float fenda = G1(ey - .012 * amendoa + .004, .0075) * step(.001, amendoa) * smoothstep(0., .25, amendoa);
  float dobra = G1(ey - .052 * amendoa - .006, .008) * smoothstep(0., .3, amendoa) * .7 + G1(ey + .045 * amendoa, .009) * smoothstep(0., .4, amendoa) * .3;
  float narina = G1(ax - .043, .013) * G1(d.y + .192, .01);
  float boca = G1(ax - .115, .018) * G1(d.y + .36, .03) * .7;
  float lagrima = G1(ax - .3 - sin(d.y * 16.) * .012, .007) * step(d.y, .045) * step(-.34, d.y);
  float tr = abs(grao3(q * 14. + grao3(q * 5.) * 2.5) - .5), trinca = smoothstep(.016, 0., tr) * smoothstep(.55, .75, grao3(q * 4. + 7.));
  float cx = d.x - (.1 + .06 * sin(d.y * 9.) + .02 * sin(d.y * 23.)), racha = G1(cx, .009) * smoothstep(-.3, .2, d.z);
  return vec4((fenda + dobra * .6 + narina + boca) * frente + racha, lagrima * frente, trinca, fenda * frente + racha * 1.3);
}
float sorteQ(vec3 p) { return fract(sin(dot(floor(p * 40.), vec3(12.9, 78.2, 37.7))) * 43758.5); }
`;

export interface Relogio {
  value: number;
}

function ligar(material: Material, relogio: Relogio, sombra: boolean, chave: string): void {
  material.customProgramCacheKey = () => chave;
  material.onBeforeCompile = (programa) => {
    programa.uniforms["uTime"] = relogio;
    programa.vertexShader =
      DOBRAR +
      programa.vertexShader
        .replace("#include <beginnormal_vertex>", sombra ? "#include <beginnormal_vertex>" : "#include <beginnormal_vertex>\nvec3 pD = position; bend(pD, objectNormal);")
        .replace("#include <begin_vertex>", `#include <begin_vertex>\n${sombra ? "vec3 nD = vec3(0., 1., 0.); bend(transformed, nD);" : "transformed = pD;"}`);
    programa.fragmentShader =
      ACABAMENTO +
      programa.fragmentShader.replace(
        "#include <clipping_planes_fragment>",
        "#include <clipping_planes_fragment>\nif (vMorte > 0. && (vPeca < 2.5 || sorteQ(vLocal) < (vMorte - .6) / .35)) discard;",
      );
    if (sombra) return;
    programa.fragmentShader = programa.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec4 rs = vPeca < 1.5 ? riscos(vLocal) : vec4(0.);
        if (vPeca < 1.5) {
          float poro = grao3(vLocal * 140.), mancha = grao3(vLocal * 22.);
          diffuseColor.rgb *= (1. - .75 * min(1., rs.x)) * (1. - .55 * rs.z) * (.82 + .16 * poro) * (.86 + .22 * mancha);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .02, .05), rs.y * .9);
        }
        if (!gl_FrontFacing && vPeca < 1.5) diffuseColor.rgb = vec3(.1, .01, .02);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        if (vPeca < 1.5 && gl_FrontFacing) {
          float h_ = -.006 * min(1., rs.x) - .004 * rs.z + .0012 * grao3(vLocal * 140.) + .002 * grao3(vLocal * 40.);
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1); normal = normalize(abs(det) * normal - sign(det) * (dFdx(h_) * r1 + dFdy(h_) * r2));
        }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = vPeca == 2. ? .2 : vPeca > 2.5 && vPeca < 6.5 ? .3 : .78 - .25 * rs.y;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1., .12, .05) * (vBrilho * 1.4 + rs.w * 2.2 + rs.y * .5) + vec3(.7) * vClarao;");
  };
}

export interface Materiais {
  corpo: MeshStandardMaterial;
  asas: MeshStandardMaterial;
  sombraDoCorpo: MeshDepthMaterial;
  sombraDasAsas: MeshDepthMaterial;
}

export function criarMateriais(relogio: Relogio): Materiais {
  const corpo = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide });
  const asas = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, transparent: true, opacity: 0.55, depthWrite: false });
  const sombraDoCorpo = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  const sombraDasAsas = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  ligar(corpo, relogio, false, "querubim-corpo");
  makeFreezable(corpo);
  ligar(asas, relogio, false, "querubim-asas");
  makeFreezable(asas);
  ligar(sombraDoCorpo, relogio, true, "querubim-sombra-corpo");
  makeFreezable(sombraDoCorpo);
  ligar(sombraDasAsas, relogio, true, "querubim-sombra-asas");
  makeFreezable(sombraDasAsas);
  return { corpo, asas, sombraDoCorpo, sombraDasAsas };
}
