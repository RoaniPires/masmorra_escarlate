import { AdditiveBlending, BoxGeometry, BufferAttribute, type BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial, OctahedronGeometry, PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry, type Texture, TorusGeometry, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Limpeza } from "../chao";
import { ALTURA, type Plano } from "./plano";

/*
 * As paredes vivas, desenhadas a partir do plano. Na Tormenta, a pedra é rubra, com veias que pulsam
 * e sangue escorrido, e cristais brotam da base; a cada chefe derrotado a onda de limpeza passa, os
 * cristais encolhem até sumir e a arena vira uma ruína ao ar livre: pedra clara, hera descendo do
 * alto e capim ao pé das paredes. A luz das tochas acesas é pintada no chão (chao.ts).
 */

const PARTILHADO = `
uniform float uT, uDe, uPara; uniform vec3 uOnda, uFoco;
float hP(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float nP(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hP(i), hP(i + vec2(1, 0)), f.x), mix(hP(i + vec2(0, 1)), hP(i + vec2(1, 1)), f.x), f.y); }
float limpoEm(vec2 xz) { return mix(uDe, uPara, 1. - smoothstep(uOnda.z - 1.5, uOnda.z, length(xz - uOnda.xy))); }
// Abre a parede em pontilhado onde ela fica entre a câmera e o herói.
void furar(vec3 p) {
  vec3 a = uFoco + vec3(0., .9, 0.), ab = cameraPosition - a;
  float t = clamp(dot(p - a, ab) / dot(ab, ab), 0., 1.);
  float d = length(p - a - ab * t);
  float some = (1. - smoothstep(1.3, 2.4, d)) * smoothstep(.0, .06, t);
  if (some > 0. && hP(floor(gl_FragCoord.xy)) < some * .85) discard;
}
`;

type Uniformes = Limpeza & { uFoco: { value: Vector3 } };
function ligar(s: { uniforms: Record<string, unknown> }, u: Uniformes) {
  s.uniforms["uT"] = u.uT; s.uniforms["uDe"] = u.uDe; s.uniforms["uPara"] = u.uPara; s.uniforms["uOnda"] = u.uOnda; s.uniforms["uFoco"] = u.uFoco;
}
const VERT_MUNDO = `#include <begin_vertex>
  #ifdef USE_INSTANCING
  vMundo = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
  #else
  vMundo = (modelMatrix * vec4(transformed, 1.)).xyz;
  #endif`;

/** Um material comum que só ganha o furo para a câmera e a posição no mundo. */
function comFuro(m: MeshStandardMaterial, u: Uniformes, chave: string) {
  m.onBeforeCompile = (s) => {
    ligar(s, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMundo;").replace("#include <begin_vertex>", VERT_MUNDO);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vMundo;\n" + PARTILHADO).replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nfurar(vMundo);");
  };
  m.customProgramCacheKey = () => chave;
  return m;
}

/** A pedra: cada bloco com seu tom, gasto nas quinas, com veias e sangue na Tormenta e musgo depois. */
function materialDePedra(u: Uniformes, ambiente: Texture) {
  const m = new MeshStandardMaterial({ color: "#ffffff", roughness: 0.92, envMap: ambiente, envMapIntensity: 0.45 });
  m.onBeforeCompile = (s) => {
    ligar(s, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aTom; varying float vTom; varying vec3 vMundo; varying vec3 vLocal; varying vec3 vNM;")
      .replace("#include <begin_vertex>", VERT_MUNDO + "\nvTom = aTom; vLocal = position; vNM = normalize(mat3(modelMatrix * instanceMatrix) * normal);");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vTom; varying vec3 vMundo; varying vec3 vLocal; varying vec3 vNM;\n" + PARTILHADO)
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nfurar(vMundo);")
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 an_ = abs(vNM);
        vec2 q_ = an_.y > .6 ? vMundo.xz : an_.x > an_.z ? vMundo.zy : vMundo.xy;
        float L_ = limpoEm(vMundo.xz);
        // Tom do bloco, granulado e manchas grandes que atravessam várias pedras.
        float g_ = nP(q_ * 11.) * .6 + nP(q_ * 31.) * .4, mancha_ = nP(q_ * .7 + 3.);
        vec3 tor_ = mix(vec3(.20, .15, .18), vec3(.40, .33, .35), vTom) * (.75 + .5 * mancha_);
        vec3 lim_ = mix(vec3(.5, .44, .34), vec3(.72, .64, .5), vTom) * (.8 + .4 * mancha_);
        vec3 cor_ = mix(tor_, lim_, L_) * (.8 + .35 * g_);
        // Quinas gastas e lascadas: escuras perto das bordas do bloco.
        vec3 b_ = .5 - abs(vLocal);
        float quina_ = smoothstep(.06, 0., min(min(an_.x > .6 ? 1. : b_.x, an_.y > .6 ? 1. : b_.y), an_.z > .6 ? 1. : b_.z) - nP(q_ * 18.) * .05);
        cor_ *= 1. - quina_ * .45;
        // Na Tormenta: veias rubras que pulsam e sangue que escorre de onde a pedra racha.
        float veia_ = smoothstep(.035, 0., abs(nP(q_ * 2.3 + 7.) - .5)) * smoothstep(.45, .75, nP(q_ * .5));
        float escorre_ = smoothstep(.7, .85, nP(vec2(q_.x * 4.1, 1.))) * smoothstep(-.4, .9, nP(vec2(q_.x * 4.1, q_.y * .8)) + (vMundo.y - 1.) * .4);
        cor_ = mix(cor_, vec3(.14, .0, .02), escorre_ * (1. - L_) * .85);
        cor_ = mix(cor_, vec3(.35, .02, .04), veia_ * (1. - L_));
        // Depois de limpa: musgo nas fiadas de baixo e no alto das pedras.
        float musgo_ = smoothstep(.55, .75, nP(q_ * 3.)) * (smoothstep(1.2, .1, vMundo.y) + step(.7, vNM.y)) * L_;
        cor_ = mix(cor_, vec3(.24, .38, .1) * (.7 + .5 * g_), clamp(musgo_, 0., 1.) * .85);
        // Limpa, a hera desce do alto da parede em cortinas de comprimentos diferentes.
        float cortina_ = smoothstep(.35, .8, nP(vec2(q_.x * .7, 5.)));
        float folha_ = smoothstep(.42, .6, nP(q_ * 9.) * .7 + nP(q_ * 23.) * .3);
        float hera_ = step(${ALTURA.toFixed(2)} - cortina_ * 2.2 - nP(q_ * vec2(3., 1.)) * .4, vMundo.y) * folha_ * L_;
        cor_ = mix(cor_, mix(vec3(.1, .22, .06), vec3(.3, .48, .12), nP(q_ * 31.)), hera_);
        diffuseColor.rgb = pow(cor_, vec3(2.2));`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        float rel_ = g_ * .5 - quina_ * .6 + hera_ * nP(q_ * 40.) * 1.2;
        normal = normalize(normal + (dFdx(rel_) * cross(normal, dFdy(-vViewPosition)) + dFdy(rel_) * cross(dFdx(-vViewPosition), normal)) * 3.);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(.9, .05, .05) * veia_ * (1. - L_) * (.25 + .2 * sin(uT * 2. + vMundo.x * .5));`);
  };
  m.customProgramCacheKey = () => "pedra-parede";
  return m;
}

function tingir(g: BufferGeometry, cor: string) {
  if (g.getAttribute("uv")) g.deleteAttribute("uv");
  const c = new Color(cor), n = g.getAttribute("position").count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute("color", new BufferAttribute(a, 3));
  return g.index ? g.toNonIndexed() : g;
}

function suporte(acesa: boolean) {
  return mergeGeometries([
    tingir(new BoxGeometry(0.07, 0.07, 0.38).translate(0, 0, 0.19), "#1a1414"),
    tingir(new BoxGeometry(0.05, 0.3, 0.05).rotateX(0.7).translate(0, -0.1, 0.12), "#1a1414"),
    tingir(new CylinderGeometry(0.15, 0.08, 0.17, 8, 1, true).translate(0, 0.08, 0.38), "#231a18"),
    tingir(new SphereGeometry(0.11, 8, 6).scale(1, 0.55, 1).translate(0, 0.14, 0.38), acesa ? "#ff6a1a" : "#1c1514"),
  ]);
}

function instanciar(g: BufferGeometry, mat: MeshStandardMaterial | ShaderMaterial, ms: Matrix4[]) {
  const im = new InstancedMesh(g, mat, Math.max(1, ms.length));
  ms.forEach((m, i) => im.setMatrixAt(i, m));
  im.count = ms.length;
  return im;
}

/** As paredes, as tochas, as correntes, os cristais, o capim e os estandartes. "foco" é onde está o herói: a parede se abre entre ele e a câmera. */
export function criarParedes(plano: Plano, limpeza: Limpeza, ambiente: Texture): { grupo: Group; foco: Vector3 } {
  const u: Uniformes = { ...limpeza, uFoco: { value: new Vector3() } };
  const grupo = new Group();

  const blocos = instanciar(new RoundedBoxGeometry(1, 1, 1, 2, 0.06), materialDePedra(u, ambiente), plano.blocos.map((b) => b.m));
  blocos.geometry.setAttribute("aTom", new InstancedBufferAttribute(new Float32Array(plano.blocos.map((b) => b.tom)), 1));
  blocos.castShadow = blocos.receiveShadow = true;
  grupo.add(blocos);

  // Tochas, acesas e apagadas, e a chama de cada acesa, sempre de frente para a câmera.
  const q = new Quaternion(), y = new Vector3(0, 1, 0), um = new Vector3(1, 1, 1), m = new Matrix4();
  const ferro = comFuro(new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.5, envMap: ambiente }), u, "ferro");
  for (const acesa of [true, false]) {
    const t = plano.tochas.filter((x) => x.acesa === acesa);
    grupo.add(instanciar(suporte(acesa), ferro, t.map((x) => m.clone().compose(x.pos, q.setFromAxisAngle(y, x.rumo), um))));
  }
  const acesas = plano.tochas.filter((x) => x.acesa);
  const chamas = instanciar(new PlaneGeometry(0.7, 1.1).translate(0, 0.45, 0), new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uT: limpeza.uT },
    vertexShader: `
      uniform float uT; varying vec2 vUv; varying float vSorte;
      void main() {
        vUv = uv; vSorte = fract(instanceMatrix[3].x * .37 + instanceMatrix[3].z * .71);
        vec4 c = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
        float tremor = 1. + .12 * sin(uT * 17. + vSorte * 40.) + .08 * sin(uT * 31. + vSorte * 9.);
        c.xy += position.xy * vec2(1., tremor) * (.8 + .4 * vSorte);
        gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: `
      uniform float uT; varying vec2 vUv; varying float vSorte;
      void main() {
        vec2 p = vUv * 2. - 1.; p.x *= 1.6;
        float sobe = vUv.y, onda = sin(sobe * 9. - uT * 12. + vSorte * 20.) * .12 * sobe;
        float chama = smoothstep(1., .2, length(vec2(p.x + onda, (p.y + .5) * .7)) + sobe * .45);
        gl_FragColor = vec4(mix(vec3(1., .3, .05), vec3(1., .85, .5), smoothstep(.3, .9, chama)) * chama * 1.6, 1.);
      }`,
  }), acesas.map((x) => m.clone().compose(x.pos.clone().add(new Vector3(0, 0.18, 0.38).applyAxisAngle(y, x.rumo)), q.identity(), um)));
  chamas.renderOrder = 5;
  grupo.add(chamas);

  // Correntes e grilhões.
  const elo = tingir(new TorusGeometry(0.06, 0.017, 5, 10).scale(1, 1.25, 1), "#2a2524");
  grupo.add(instanciar(elo, comFuro(new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.8, envMap: ambiente }), u, "elo"), plano.correntes));

  // Cristais da Tormenta: pulsam, e encolhem até sumir quando a arena limpa.
  const cristal = new MeshStandardMaterial({ color: "#3a0810", roughness: 0.25, metalness: 0.1, envMap: ambiente, envMapIntensity: 1.2, flatShading: true });
  cristal.onBeforeCompile = (s) => {
    ligar(s, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vMundo; varying float vAlto;\n" + PARTILHADO.replace(/void furar[\s\S]*$/, ""))
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        float some_ = limpoEm(instanceMatrix[3].xz);
        transformed *= 1. - smoothstep(0., .6, some_);
        vAlto = position.y + .5;
        ${VERT_MUNDO.replace("#include <begin_vertex>", "")}`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vMundo; varying float vAlto;\n" + PARTILHADO)
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nfurar(vMundo);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float pulso_ = .55 + .45 * sin(uT * 2.4 + vMundo.x * 1.3 + vMundo.z * .9);
        totalEmissiveRadiance += vec3(1., .08, .1) * (pow(vAlto, 2.) * 1.3 + .1) * pulso_;`);
  };
  cristal.customProgramCacheKey = () => "cristal-parede";
  const cristais = instanciar(new OctahedronGeometry(0.5, 0).scale(1, 1, 1).translate(0, 0.5, 0), cristal, plano.cristais);
  cristais.castShadow = true;
  grupo.add(cristais);

  // Capim ao pé das paredes: cresce onde a onda de limpeza passou.
  const capim = new ShaderMaterial({
    side: DoubleSide, alphaTest: 0.5,
    uniforms: { uT: u.uT, uDe: u.uDe, uPara: u.uPara, uOnda: u.uOnda, uFoco: u.uFoco },
    vertexShader: PARTILHADO.replace(/void furar[\s\S]*$/, "") + `
      varying vec2 vUv; varying float vSorte;
      void main() {
        vUv = uv; vSorte = fract(instanceMatrix[3].x * .41 + instanceMatrix[3].z * .23);
        float cresce = smoothstep(.3, .9, limpoEm(instanceMatrix[3].xz));
        vec3 p = position * vec3(1., cresce, 1.);
        p.x += sin(uT * 1.8 + vSorte * 20.) * .06 * uv.y * cresce;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `
      varying vec2 vUv; varying float vSorte;
      float h(float x) { return fract(sin(x * 91.7) * 43758.5); }
      void main() {
        // Folhas finas: cada coluna da textura é uma lâmina de altura própria.
        float col = floor(vUv.x * 9.), dentro = abs(fract(vUv.x * 9.) - .5);
        float alto = .45 + .55 * h(col + vSorte * 13.);
        if (vUv.y > alto || dentro > .45 * (1. - vUv.y / alto)) discard;
        vec3 cor = mix(vec3(.12, .2, .05), mix(vec3(.4, .55, .16), vec3(.55, .6, .25), h(col * 3.)), vUv.y / alto);
        // Uma florzinha em algumas pontas.
        if (h(col + vSorte * 7.) > .88 && vUv.y > alto - .07) cor = mix(vec3(.95, .85, .3), vec3(.85, .4, .6), step(.5, h(col * 5. + vSorte)));
        gl_FragColor = vec4(cor * 1.25, 1.);
      }`,
  });
  const tufo = mergeGeometries([0, 1, 2].map((k) => new PlaneGeometry(0.5, 0.5).translate(0, 0.25, 0).rotateY((k * Math.PI) / 3)));
  grupo.add(instanciar(tufo, capim, plano.tufos));

  // Estandartes: cada um de um tamanho, rasgado do seu jeito, balançando devagar.
  const pano = new MeshStandardMaterial({ side: DoubleSide, roughness: 0.95, color: "#ffffff" });
  pano.onBeforeCompile = (s) => {
    ligar(s, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uT; varying vec2 vPano; varying vec3 vMundo; varying float vSorte;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vPano = uv; vSorte = fract(instanceMatrix[3].x * .31 + instanceMatrix[3].z * .53);
        float solto_ = 1. - uv.y;
        transformed.z += sin(uT * 1.3 + vSorte * 30. + solto_ * 3.) * .06 * solto_ + .03 * solto_;
        ${VERT_MUNDO.replace("#include <begin_vertex>", "")}`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vPano; varying vec3 vMundo; varying float vSorte;\n" + PARTILHADO)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
        furar(vMundo);
        // O rasgo de baixo e os furos: cada estandarte tem os seus.
        vec2 u_ = vPano;
        float rasgo_ = .12 + .35 * vSorte + .25 * nP(vec2(u_.x * (5. + vSorte * 8.), vSorte * 9.)) - .1 * abs(sin(u_.x * 23. + vSorte * 40.));
        if (u_.y < rasgo_) discard;
        if (nP(u_ * vec2(6., 9.) + vSorte * 17.) > .82 - (1. - u_.y) * .06) discard;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float L_ = limpoEm(vMundo.xz);
        float borda_ = step(u_.x, .09) + step(.91, u_.x) + step(.9, u_.y);
        vec2 c_ = abs(u_ - vec2(.5, .66)); float losango_ = step(c_.x * 1.4 + c_.y, .17) - step(c_.x * 1.4 + c_.y, .11);
        vec3 cor_ = mix(vec3(.4, .04, .07), vec3(.3, .06, .09), L_) * (.75 + .35 * nP(u_ * 25.));
        cor_ = mix(cor_, vec3(.62, .46, .18) * (.7 + .4 * nP(u_ * 40.)), clamp(borda_ + losango_, 0., 1.));
        cor_ *= .55 + .45 * smoothstep(rasgo_, rasgo_ + .2, u_.y);
        cor_ = mix(cor_, vec3(.1, .0, .02), smoothstep(.5, .75, nP(u_ * 4. + vSorte * 11.)) * (1. - L_) * .8);
        diffuseColor.rgb = pow(cor_, vec3(2.2));`);
  };
  pano.customProgramCacheKey = () => "estandarte";
  const gPano = new PlaneGeometry(1, 1, 6, 16).translate(0, -0.5, 0);
  grupo.add(instanciar(gPano, pano, plano.panos), instanciar(tingir(new CylinderGeometry(0.025, 0.025, 1.15, 6).rotateZ(Math.PI / 2), "#2a1c14"), ferro, plano.panos.map((p) => { const pos = new Vector3(), r = new Quaternion(), s = new Vector3(); p.decompose(pos, r, s); return new Matrix4().compose(pos.setY(pos.y + 0.02), r, new Vector3(s.x, 1, 1)); })));

  return { grupo, foco: u.uFoco.value };
}
