import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/*
 * A Água-Viva Rubra (o modelo): flutua sobre a arena como se a chuva da Tormenta tivesse criado vida.
 * O sino é translúcido, com canais acesos; dentro, um olho só, cercado por quatro órgãos
 * dourados. Por baixo, braços de babado e vinte tentáculos com luzes que correm até a ponta.
 * Ao morrer, faz mitose: estica, estrangula no meio e vira duas menores.
 */

const { clamp, smoothstep } = T.MathUtils;
const C = (h: string) => new T.Color(h);

/** aPart.x: 0 sino, 1 tentáculo, 2 braço, 3 olho, 4 órgão. aPart.y: brilho próprio. aOnda: 0 na raiz, 1 na ponta (no sino: 0 no topo, 1 na borda). aLado: fase. */
const P = { sino: 0, tentaculo: 1, braco: 2, olho: 3, orgao: 4 };
type Tinta = (p: T.Vector3, c: T.Color, i: number) => number;

function tingir(g: T.BufferGeometry, peca: number, tinta: Tinta, onda?: (p: T.Vector3, i: number) => number, lado = 0) {
  g.deleteAttribute("uv");
  const pos = g.getAttribute("position"), n = pos.count, cores = new Float32Array(n * 3), dados = new Float32Array(n * 2), ondas = new Float32Array(n), lados = new Float32Array(n);
  const p = new T.Vector3(), c = new T.Color();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(pos, i);
    ondas[i] = onda ? onda(p, i) : 0;
    dados.set([peca, tinta(p, c, i)], i * 2); c.toArray(cores, i * 3); lados[i] = lado;
  }
  g.setAttribute("color", new T.BufferAttribute(cores, 3));
  g.setAttribute("aPart", new T.BufferAttribute(dados, 2));
  g.setAttribute("aOnda", new T.BufferAttribute(ondas, 1));
  g.setAttribute("aLado", new T.BufferAttribute(lados, 1));
  return g;
}

const ALTURA = 1.3;

/** Um ponto do sino: u dá a volta, v vai do topo (0) à borda (1), que dobra um pouco para dentro. */
function sinoEm(u: number, v: number, alvo: T.Vector3) {
  const th = v * 1.85, lobo = Math.cos(u * 8);
  const raio = 0.78 * Math.sin(th) * (1 + 0.07 * lobo * v ** 5);
  return alvo.set(Math.cos(u) * raio, ALTURA + 0.55 * Math.cos(th) - 0.06 * Math.max(0, lobo) * v ** 6, Math.sin(u) * raio);
}

function sino() {
  const U = 112, V = 34, pos: number[] = [], vs: number[] = [], idx: number[] = [], p = new T.Vector3();
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
    const u = (i / U) * Math.PI * 2, v = Math.max(0.002, j / V);
    sinoEm(u, v, p); pos.push(p.x, p.y, p.z); vs.push(v);
  }
  for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) {
    const a = j * (U + 1) + i, b = a + U + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return tingir(g, P.sino, (_p, c, i) => { c.lerpColors(C("#a01434"), C("#300010"), vs[i] ?? 0); return 0; }, (_p, i) => vs[i] ?? 0);
}

/** Vinte tentáculos finos saindo da borda, de comprimentos diferentes. */
function tentaculos() {
  const lista: T.BufferGeometry[] = [], raiz = new T.Vector3();
  for (let k = 0; k < 20; k++) {
    const u = (k / 20) * Math.PI * 2 + 0.08, comp = 0.85 + ((k * 7) % 5) * 0.12;
    sinoEm(u, 0.98, raiz);
    const g = new T.TubeGeometry(new T.LineCurve3(new T.Vector3(0, 0, 0), new T.Vector3(0, -comp, 0)), 28, 0.014, 4, false);
    const pos = g.getAttribute("position"), v = new T.Vector3();
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); const o = -v.y / comp; pos.setXYZ(i, v.x * (1 - o * 0.7), v.y, v.z * (1 - o * 0.7)); }
    g.translate(raiz.x, raiz.y, raiz.z); g.computeVertexNormals();
    const topo = raiz.y;
    lista.push(tingir(g, P.tentaculo, (_p, c) => { c.set("#7a0a24"); return 0; }, (q) => clamp((topo - q.y) / comp, 0, 1), k * 1.7));
  }
  return lista;
}

/** Quatro braços de babado pendendo do centro, torcidos. */
function bracos() {
  return [0, 1, 2, 3].map((k) => {
    const comp = 1.0, g = new T.PlaneGeometry(0.16, comp, 4, 56);
    const pos = g.getAttribute("position"), v = new T.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const y = v.y - comp / 2, borda = Math.abs(v.x) / 0.08, o = -y / comp;
      const z = Math.sin(y * 30 + k) * 0.05 * borda * (0.4 + o), giro = y * 5 + k;
      const larg = 1 - o * 0.5;
      pos.setXYZ(i, (v.x * larg) * Math.cos(giro) - z * Math.sin(giro), y, (v.x * larg) * Math.sin(giro) + z * Math.cos(giro));
    }
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    g.translate(Math.cos(a) * 0.07, ALTURA - 0.1, Math.sin(a) * 0.07); g.computeVertexNormals();
    return tingir(g, P.braco, (q, c) => { c.lerpColors(C("#ff3a50"), C("#4a0214"), clamp(Math.abs(q.x) * 5, 0, 1)); return 0.35; }, (q) => clamp((ALTURA - 0.1 - q.y) / comp, 0, 1), k * 2.1);
  });
}

/** O olho no meio do sino, olhando para a frente e para baixo: íris acesa e pupila em fenda. */
function olho() {
  const g = new T.SphereGeometry(0.2, 48, 32), frente = new T.Vector3(0, -0.5, 1).normalize(), lado = new T.Vector3(1, 0, 0);
  const centro = new T.Vector3(0, ALTURA - 0.02, 0.04), d = new T.Vector3();
  g.translate(centro.x, centro.y, centro.z);
  return tingir(g, P.olho, (p, c) => {
    d.copy(p).sub(centro).normalize();
    const f = d.dot(frente), x = Math.abs(d.dot(lado));
    if (f > 0.86 && x < 0.045 + (f - 0.86) * 0.25) { c.set("#050002"); return 0; }
    if (f > 0.74) { c.lerpColors(C("#ff9a2a"), C("#c8102a"), 1 - smoothstep(f, 0.78, 0.97)); return 1.6; }
    c.lerpColors(C("#c8a890"), C("#6a1424"), smoothstep(-f, -0.3, 0.6)); return 0.12;
  });
}

/** Seis filhotes girando em volta do olho: águas-vivas em miniatura, as próximas que vão nascer dela. */
function orgaos() {
  const lista: T.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2, r = 0.095 + (k % 2) * 0.02;
    const centro = new T.Vector3(Math.cos(a) * 0.42, ALTURA + 0.02 + (k % 2) * 0.12, Math.sin(a) * 0.42);
    const inclina = new T.Quaternion().setFromEuler(new T.Euler(0.5 * Math.sin(k * 2.3), a, 0.4 * Math.cos(k * 1.7)));
    // O sininho, aberto para baixo e com a borda dobrada.
    const sino = new T.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, 1.7).scale(1, 1.25, 1);
    sino.applyQuaternion(inclina).translate(centro.x, centro.y, centro.z);
    lista.push(tingir(sino, P.orgao, (p, c) => {
      const alto = clamp((p.y - centro.y) / (r * 0.75) + 0.3, 0, 1);
      c.lerpColors(C("#ffb6c0"), C("#a0103a"), alto); return 0.25 + (1 - alto) * 0.5;
    }));
    // Três fiapos de tentáculo pendendo.
    for (let f = 0; f < 5; f++) {
      const b = (f / 5) * Math.PI * 2 + k;
      const fio = new T.CylinderGeometry(0.007, 0.002, r * 3, 4, 14).translate(Math.cos(b) * r * 0.7, -r * 1.6, Math.sin(b) * r * 0.7);
      fio.applyQuaternion(inclina).translate(centro.x, centro.y, centro.z);
      const baixo = new T.Vector3(0, -1, 0).applyQuaternion(inclina), q = new T.Vector3();
      lista.push(tingir(fio, P.orgao, (_p, c) => { c.set("#ff8a9a"); return 0.5; }, (p) => clamp((q.copy(p).sub(centro).dot(baixo) - r * 0.1) / (r * 3), 0, 1), k * 1.3 + f * 2.1));
    }
  }
  return lista;
}

const DOBRAR = `
attribute vec2 aPart; attribute float aOnda, aLado; attribute vec4 aEstado; uniform float uTime;
varying float vBrilho, vMorte, vPeca, vRasga, vOnda, vCorte, vPulso; varying vec3 vLocal;
void bend(inout vec3 p, inout vec3 n) {
  float id = floor(aPart.x + .5), t = uTime + aEstado.x * 20., rasga = aEstado.y, m = aEstado.z, anda = aEstado.w;
  vPeca = id; vLocal = p; vMorte = m; vRasga = rasga; vOnda = aOnda; vBrilho = aPart.y;
  // Os embriões giram em volta do olho.
  if (id == 4.) {
    // Os fiapos das filhas ondulam, cada um no seu tempo, e se encolhem a cada pulso.
    float o = aOnda, fase = t * 4.5 - o * 5. + aLado;
    p.x += sin(fase) * .05 * o; p.z += cos(fase * .9) * .05 * o; p.y += o * o * .03 * sin(t * 3. + aLado);
    float g = t * .7; p.xz = mat2(cos(g), -sin(g), sin(g), cos(g)) * p.xz;
  }
  // Nado: o sino contrai rápido e relaxa devagar.
  float f = fract(t * .8), k = smoothstep(0., .16, f) - smoothstep(.16, 1., f);
  vPulso = k;
  float peso = id == 0. ? smoothstep(.2, 1., aOnda) : id == 1. ? 1. : .3;
  p.xz *= 1. - .16 * k * peso;
  if (id == 0.) p.y += .07 * k * aOnda;
  // Tentáculos e braços ondulam e ficam para trás quando ela avança.
  if (id == 1. || id == 2.) {
    float o = aOnda, onda = t * 3.2 - o * 7. + aLado;
    p.x += sin(onda) * (id == 1. ? .11 : .05) * o;
    p.z += cos(onda * .8) * .07 * o - o * o * (.15 + .45 * anda);
    p.y += o * o * (.18 * k + .2 * anda);
  }
  p.y += .1 * sin(t * 1.6) + .05 * k;
  p.y = max(p.y, .03);
  // Mitose: estica de lado, estrangula no meio e as duas metades se afastam.
  vCorte = 0.;
  if (rasga > 0.) {
    float s = smoothstep(0., 1., rasga);
    p.x *= 1. + .8 * s;
    float cintura = exp(-pow(p.x / (.2 + .25 * s), 2.));
    p.yz = mix(p.yz, vec2(${ALTURA}, 0.), .55 * s * cintura);
    p.x += sign(p.x) * smoothstep(.55, 1., rasga) * .5;
    vCorte = cintura * smoothstep(.5, .9, rasga);
  }
  // Morrer: murcha, desce e se espalha.
  if (m > 0.) { float e = smoothstep(0., 1., m); p.y = mix(p.y, .04 + p.y * .12, e); p.xz *= 1. + .6 * e; }
}
`;

const ACABAMENTO = `
uniform float uTime;
varying float vBrilho, vMorte, vPeca, vRasga, vOnda, vCorte, vPulso; varying vec3 vLocal;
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
      float grao_ = grao3(vLocal * 9.);
      float some_ = clamp((vMorte - .25) / .6, 0., 1.);
      if (grao_ < some_ || vCorte > .45 + .5 * grao_) discard;`);
    if (sombra) return;
    s.fragmentShader = s.fragmentShader
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float fres_ = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.);
        float ang_ = atan(vLocal.z, vLocal.x);
        if (vPeca < .5) {
          // Sino: canais radiais, a borda acesa e manchas que brilham no topo.
          float canal_ = pow(abs(cos(ang_ * 8.)), 60.) * smoothstep(.15, .8, vOnda);
          float borda_ = smoothstep(.88, 1., vOnda);
          float mancha_ = smoothstep(.72, .8, grao3(vLocal * 16.)) * (1. - smoothstep(.3, .7, vOnda));
          totalEmissiveRadiance += vec3(1., .05, .14) * (.12 + fres_ * .9 + canal_ * 1.4 + borda_ * 1.5 + mancha_ * .9) * (1. + .5 * vPulso);
          diffuseColor.a = clamp(.16 + fres_ * .55 + canal_ * .35 + borda_ * .4 + mancha_ * .3, 0., .92);
        } else if (vPeca < 1.5) {
          // Tentáculo: luzes que correm da raiz até a ponta.
          float luz_ = pow(max(0., sin(vOnda * 34. - uTime * 7.)), 8.);
          totalEmissiveRadiance += vec3(1., .12, .22) * (.2 + luz_ * 2.4);
          diffuseColor.a = (.45 + luz_ * .5) * (1. - vOnda * .45);
        } else if (vPeca < 2.5) {
          totalEmissiveRadiance += vec3(1., .08, .18) * (.25 + fres_ * .8);
          diffuseColor.a = .3 + fres_ * .45;
        } else {
          totalEmissiveRadiance += diffuseColor.rgb * vBrilho * (1. + .3 * vPulso);
        }
        totalEmissiveRadiance += vec3(1., .2, .3) * 2. * some_ * step(grao_, some_ + .1);
        diffuseColor.a *= 1. - some_ * .7;`);
  };
}

export function criarAguasVivas(quantos: number, relogio: Relogio, ambiente: T.Texture) {
  const estado = new T.InstancedBufferAttribute(new Float32Array(quantos * 4), 4);
  const geleia = mergeGeometries([sino(), ...tentaculos(), ...bracos()]), dentro = mergeGeometries([olho(), ...orgaos()]);
  const malhas = [geleia, dentro].map((g, i) => {
    g.setAttribute("aEstado", estado);
    const mat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, envMap: ambiente, envMapIntensity: 0.8, roughness: 0.15, transparent: i === 0, depthWrite: i !== 0 });
    const som = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
    ligar(mat, relogio, false, "viva" + i); ligar(som, relogio, true, "viva-sombra" + i);
    const malha = new T.InstancedMesh(g, mat, quantos);
    malha.customDepthMaterial = som; malha.castShadow = true; malha.frustumCulled = false; malha.renderOrder = i === 0 ? 1 : 0;
    return malha;
  });
  const tri = (g: T.BufferGeometry) => (g.index ? g.index.count : g.getAttribute("position").count) / 3;
  return { malhas, estado, triangulos: tri(geleia) + tri(dentro) };
}
