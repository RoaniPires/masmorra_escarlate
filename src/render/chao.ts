import { Mesh, MeshStandardMaterial, PlaneGeometry, type Texture, Vector3, type WebGLRenderer } from "three";
import { assarPiso, LADO } from "./assar";

/*
 * O chão da arena, com a Tormenta recuando. A pedra vem pronta de assar.ts; aqui entram só as
 * cores da Tormenta e da ruína, as manchas grandes, as poças e a onda de limpeza.
 */
const FRAG_TOPO = `
uniform float uT, uDe, uPara; uniform vec3 uOnda; uniform sampler2D uMassa, uRelevo;
varying vec2 vLaje;
float h1(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float ruido(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return ruido(p) * .53 + ruido(p * 2.03 + 7.1) * .27 + .07; }
`;
const FRAG_COR = `
  float dOnda_ = length(vLaje - uOnda.xy);
  float L_ = mix(uDe, uPara, 1. - smoothstep(uOnda.z - 1.5, uOnda.z, dOnda_));
  float borda_ = (1. - smoothstep(0., 1.2, abs(dOnda_ - uOnda.z))) * step(.001, uOnda.z) * step(uOnda.z, 200.);
  vec4 massa_ = texture2D(uMassa, vLaje / ${LADO}.), relevo_ = texture2D(uRelevo, vLaje / ${LADO}.);
  // Manchas grandes: onde a Tormenta tomou conta, onde a pedra afundou em sujeira.
  float tomada_ = smoothstep(.42, .66, fbm(vLaje * .11 + 3.)), suja_ = fbm(vLaje * .23 + 19.);
  vec3 fria_ = mix(vec3(.15, .14, .165), vec3(.42, .385, .40), massa_.r);
  vec3 rubra_ = mix(vec3(.13, .06, .075), vec3(.36, .20, .21), massa_.r);
  vec3 clara_ = mix(vec3(.36, .32, .26), vec3(.70, .64, .53), massa_.r);
  vec3 base_ = mix(mix(fria_, rubra_, tomada_ * .85), clara_, L_) * (.7 + .55 * suja_);
  base_ *= mix(mix(.3, .5, L_), 1., massa_.g);
  base_ = mix(base_, mix(vec3(.17, .035, .045), vec3(.29, .33, .17) * (.7 + .6 * massa_.r), L_), massa_.b * mix(.35 + .5 * tomada_, .75, L_));
  // Na ruína limpa, florzinhas brancas e amarelas nas frestas.
  vec2 pe_ = floor(vLaje * 14.);
  base_ = mix(base_, mix(vec3(.95, .9, .8), vec3(.95, .8, .2), h1(pe_ + 1.)), L_ * step(.35, massa_.b) * step(.975, h1(pe_)));
  float veia_ = massa_.a * tomada_ * (1. - L_);
  base_ = mix(base_, vec3(.25, .02, .035), clamp(veia_ * 1.3, 0., .9));
  // As poças enchem primeiro as juntas e os buracos, então a borda segue a pedra.
  float nivel_ = fbm(vLaje * .3 + 11.) - .06 * (relevo_.a - .5);
  float poca_ = smoothstep(.60, .625, nivel_), umida_ = smoothstep(.53, .61, nivel_);
  base_ *= 1. - .45 * umida_;
  base_ = mix(base_, mix(vec3(.24, .014, .028), vec3(.09, .12, .13), L_), poca_ * .92);
  diffuseColor.rgb = pow(base_, vec3(2.2));
`;

/** Os valores que mudam o chão: o quanto ele está limpo (antes e depois da onda) e a onda (x, z e raio). */
export interface Limpeza {
  uT: { value: number };
  uDe: { value: number };
  uPara: { value: number };
  uOnda: { value: Vector3 };
}

/** O chão de lajes numa peça só, do tamanho da arena. "luzes" são onde as tochas pintam o chão; "pontos", a nitidez do piso. */
export function criarChao(lado: number, ambiente: Texture, luzes: { x: number; z: number }[], tela: WebGLRenderer, pontos: number): { chao: Mesh; limpeza: Limpeza } {
  const n = Math.max(1, luzes.length);
  const lista = (luzes.length > 0 ? luzes : [{ x: 999, z: 999 }]).map((l) => `vec2(${l.x.toFixed(2)}, ${l.z.toFixed(2)})`).join(", ");
  const { massa, relevo } = assarPiso(tela, pontos);
  const forma = new PlaneGeometry(lado, lado).rotateX(-Math.PI / 2);
  const material = new MeshStandardMaterial({ color: "#ffffff", roughness: 0.95, envMap: ambiente, envMapIntensity: 1 });
  const limpeza: Limpeza = { uT: { value: 0 }, uDe: { value: 0 }, uPara: { value: 0 }, uOnda: { value: new Vector3() } };
  material.onBeforeCompile = (s) => {
    s.uniforms["uT"] = limpeza.uT;
    s.uniforms["uDe"] = limpeza.uDe;
    s.uniforms["uPara"] = limpeza.uPara;
    s.uniforms["uOnda"] = limpeza.uOnda;
    s.uniforms["uMassa"] = { value: massa };
    s.uniforms["uRelevo"] = { value: relevo };
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vLaje;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLaje = (modelMatrix * vec4(position, 1.)).xz;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\n" + FRAG_TOPO + `\nconst vec2 TOCHAS_[${n}] = vec2[](${lista});`)
      .replace("#include <color_fragment>", "#include <color_fragment>\n" + FRAG_COR)
      .replace("#include <normal_fragment_maps>", `
        vec2 incl_ = (relevo_.xy * 2. - 1.) * (1. - .97 * poca_) * 1.5;
        // Água e sangue ondulam bem devagar.
        if (poca_ > .01) incl_ += poca_ * .035 * vec2(ruido(vLaje * 2.2 + uT * .35) - .5, ruido(vLaje * 2.2 - uT * .3 + 9.) - .5);
        normal = normalize((viewMatrix * vec4(normalize(vec3(-incl_.x, 1., -incl_.y)), 0.)).xyz);`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = mix(mix(.98 - .22 * relevo_.b * massa_.g, .55, umida_), .14, poca_) - veia_ * .35;`)
      .replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse *= .35 + .65 * massa_.g; reflectedLight.indirectSpecular *= massa_.g;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(.75, .03, .03) * veia_ * veia_ * (.2 + .12 * sin(uT * 1.6 + vLaje.x * .7 + vLaje.y * .4)) * (1. - poca_);
        totalEmissiveRadiance += vec3(.7, 1., .6) * borda_ * .6;
        float tocha_ = 0.;
        for (int k = 0; k < ${n}; k++) {
          vec2 d_ = vLaje - TOCHAS_[k];
          tocha_ += exp(-dot(d_, d_) / 5.) * (.85 + .15 * sin(uT * 13. + float(k) * 7.) * sin(uT * 7.3 + float(k)));
        }
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .5, .2) * tocha_ * 3.4;`);
  };
  material.customProgramCacheKey = () => "chao-tormenta";
  const chao = new Mesh(forma, material);
  chao.receiveShadow = true;
  return { chao, limpeza };
}
