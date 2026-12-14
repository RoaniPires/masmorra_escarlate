import { Mesh, MeshStandardMaterial, PlaneGeometry, type Texture, Vector3 } from "three";

/*
 * O chão da arena, com a Tormenta recuando. Uma peça só: o shader desenha as lajes (com tom
 * sorteado, rachaduras, quinas lascadas e algumas faltando), o que cresce nas juntas, as manchas
 * e as poças, com anéis de gotas caindo. "uLimpeza" vai de 0 (Tormenta total) a 1 (limpa); a onda
 * de limpeza sai de "uOnda.xy" e avança até o raio "uOnda.z", levando o chão de "uDe" a "uPara".
 */

const FRAG_TOPO = `
uniform float uT, uDe, uPara, uEstilo; uniform vec3 uOnda;
varying vec2 vLaje;
float h1(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec2 h2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
float ruido(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * ruido(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
/* Rachadura dentro de uma laje: uma linha torta que corta de um lado ao outro. */
float racha(vec2 f, vec2 casa) {
  if (h1(casa + 3.1) > .35) return 0.;
  vec2 a = h2(casa) * .8 + .1, b = h2(casa + 9.7) * .8 + .1; a.x = 0.; b.x = 1.;
  if (h1(casa + 5.) > .5) { a = a.yx; b = b.yx; }
  vec2 ab = b - a; float t = clamp(dot(f - a, ab) / dot(ab, ab), 0., 1.);
  float d = length(f - a - ab * t + (ruido(f * 9. + casa) - .5) * .06);
  return 1. - smoothstep(.006, .018, d);
}
`;

const FRAG_COR = `
  vec2 casa_ = floor(vLaje), f_ = fract(vLaje);
  // Quanto este pedaço do chão já foi limpo: atrás da frente da onda, "uPara"; adiante, "uDe".
  float dOnda_ = length(vLaje - uOnda.xy);
  float frente_ = 1. - smoothstep(uOnda.z - 1.5, uOnda.z, dOnda_);
  float L_ = mix(uDe, uPara, frente_);
  float borda_ = (1. - smoothstep(0., 1.2, abs(dOnda_ - uOnda.z))) * step(.001, uOnda.z) * step(uOnda.z, 200.);

  float tom_ = h1(casa_);
  float falta_ = step(.975, h1(casa_ + 17.3));
  vec3 tormenta_ = vec3(.36, .16, .17), pedra_ = vec3(.42, .41, .4), ruina_ = vec3(.56, .5, .42);
  vec3 base_ = mix(tormenta_, mix(pedra_, ruina_, uEstilo), L_) * (.78 + tom_ * .36);
  // Manchas grandes: sangue seco na Tormenta; sujeira e umidade depois.
  float mancha_ = smoothstep(.55, .75, fbm(vLaje * .18 + 3.));
  base_ = mix(base_, mix(vec3(.2, .03, .04), vec3(.25, .24, .22), L_), mancha_ * .55);
  base_ *= .88 + .22 * fbm(vLaje * 3.);
  // Quinas lascadas: um canto de cada laje, às vezes, mais escuro e afundado.
  vec2 canto_ = step(.5, h2(casa_ + 2.));
  float lasca_ = step(.7, h1(casa_ + 8.)) * (1. - smoothstep(.0, .22, length(f_ - canto_) - .05 * ruido(f_ * 8. + casa_)));
  float racha_ = racha(f_, casa_);
  base_ *= 1. - .55 * racha_ - .4 * lasca_;
  // A junta e o que cresce nela: limo rubro aceso na Tormenta; musgo ou grama depois.
  vec2 b_ = min(f_, 1. - f_), fino_ = fwidth(vLaje);
  float junta_ = 1. - min(smoothstep(.015 - fino_.x, .015 + fino_.x, b_.x), smoothstep(.015 - fino_.y, .015 + fino_.y, b_.y));
  float cresce_ = smoothstep(.45, .7, ruido(vLaje * 1.3 + 5.));
  float faixa_ = 1. - smoothstep(.0, .03 + .06 * cresce_ * ruido(vLaje * 12.), min(b_.x, b_.y));
  vec3 limo_ = mix(vec3(.5, .03, .05), mix(vec3(.16, .3, .1), vec3(.28, .5, .16), uEstilo), L_);
  base_ = mix(base_, vec3(.05, .03, .03), junta_ * .85);
  base_ = mix(base_, limo_ * (.7 + .5 * ruido(vLaje * 20.)), faixa_ * cresce_);
  // Na ruína limpa, florzinhas brancas e amarelas nas frestas.
  float flor_ = uEstilo * L_ * faixa_ * cresce_ * step(.93, h1(floor(vLaje * 14.)));
  base_ = mix(base_, mix(vec3(.95, .9, .8), vec3(.95, .8, .2), h1(floor(vLaje * 14.) + 1.)), flor_);
  // A laje que falta: terra no buraco.
  base_ = mix(base_, mix(vec3(.12, .03, .03), mix(vec3(.18, .14, .1), vec3(.22, .3, .12), uEstilo), L_) * (.7 + .5 * ruido(vLaje * 10.)), falta_);
  // As poças: sangue na Tormenta, água depois.
  float poca_ = smoothstep(.665, .69, fbm(vLaje * .3 + 11.));
  vec3 liquido_ = mix(vec3(.22, .01, .02), vec3(.08, .1, .12), L_);
  // As cores acima estão em sRGB, como num editor; a luz trabalha em linear.
  diffuseColor.rgb = pow(mix(base_, liquido_, poca_), vec3(2.2));
`;

const FRAG_NORMAL = `
  // Na poça, anéis de gotas caindo: cada célula solta uma gota no seu tempo.
  if (poca_ > .01) {
    vec2 onda_ = vec2(0.);
    for (int k = 0; k < 2; k++) {
      vec2 g_ = vLaje * (1.6 + float(k) * .7), c_ = floor(g_);
      vec2 centro_ = c_ + .2 + .6 * h2(c_ + float(k) * 13.);
      float fase_ = fract(uT * .7 + h1(c_ + float(k)));
      vec2 d_ = g_ - centro_; float r_ = length(d_);
      float anel_ = sin((r_ - fase_ * .6) * 40.) * (1. - fase_) * (1. - smoothstep(fase_ * .6 - .05, fase_ * .6 + .05, r_)) * smoothstep(fase_ * .6 - .15, fase_ * .6, r_);
      onda_ += normalize(d_ + 1e-4) * anel_ * .25;
    }
    normal = normalize(normal + vec3(onda_.x, 0., onda_.y) * poca_);
  }
  // Rachaduras e lascas afundam na luz.
  normal = normalize(normal + vec3(dFdx(racha_ + lasca_), 0., dFdy(racha_ + lasca_)) * -1.5);
`;

/** Os valores que mudam o chão: o quanto ele está limpo (antes e depois da onda) e a onda (x, z e raio). */
export interface Limpeza {
  uT: { value: number };
  uDe: { value: number };
  uPara: { value: number };
  uEstilo: { value: number };
  uOnda: { value: Vector3 };
}

/** O chão de lajes numa peça só, do tamanho da arena. "luzes" são onde as tochas pintam o chão. */
export function criarChao(lado: number, ambiente: Texture, luzes: { x: number; z: number }[]): { chao: Mesh; limpeza: Limpeza } {
  const n = Math.max(1, luzes.length);
  const lista = (luzes.length > 0 ? luzes : [{ x: 999, z: 999 }]).map((l) => `vec2(${l.x.toFixed(2)}, ${l.z.toFixed(2)})`).join(", ");
  const forma = new PlaneGeometry(lado, lado).rotateX(-Math.PI / 2);
  const material = new MeshStandardMaterial({ color: "#ffffff", roughness: 0.92, envMap: ambiente, envMapIntensity: 0.8 });
  const limpeza: Limpeza = { uT: { value: 0 }, uDe: { value: 0 }, uPara: { value: 0 }, uEstilo: { value: 0 }, uOnda: { value: new Vector3() } };
  material.onBeforeCompile = (s) => {
    s.uniforms["uT"] = limpeza.uT;
    s.uniforms["uDe"] = limpeza.uDe;
    s.uniforms["uPara"] = limpeza.uPara;
    s.uniforms["uEstilo"] = limpeza.uEstilo;
    s.uniforms["uOnda"] = limpeza.uOnda;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vLaje;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLaje = (modelMatrix * vec4(position, 1.)).xz;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\n" + FRAG_TOPO + `\nconst vec2 TOCHAS_[${n}] = vec2[](${lista});`)
      .replace("#include <color_fragment>", "#include <color_fragment>\n" + FRAG_COR)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + FRAG_NORMAL)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .05, poca_) - faixa_ * cresce_ * .25 * (1. - L_);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        // O limo da Tormenta brilha fraco; a frente da onda de limpeza acende ao passar.
        totalEmissiveRadiance += vec3(.35, .01, .01) * faixa_ * cresce_ * (1. - L_) * (.25 + .15 * sin(uT * 2. + vLaje.x));
        totalEmissiveRadiance += mix(vec3(1., .8, .5), vec3(.7, 1., .6), uEstilo) * borda_ * .6;
        // A luz das tochas da parede, pintada no chão: uma mancha quente que tremula embaixo de cada uma.
        float tocha_ = 0.;
        for (int k = 0; k < ${n}; k++) {
          vec2 d_ = vLaje - TOCHAS_[k];
          tocha_ += exp(-dot(d_, d_) / 3.5) * (.85 + .15 * sin(uT * 13. + float(k) * 7.) * sin(uT * 7.3 + float(k)));
        }
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .5, .2) * tocha_ * 2.2;`);
  };
  material.customProgramCacheKey = () => "chao-tormenta";
  const chao = new Mesh(forma, material);
  chao.receiveShadow = true;
  return { chao, limpeza };
}
