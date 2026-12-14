import * as T from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { relevo } from "../guardiao/ruido";

/*
 * O Escaravelho Rubro: um besouro do tamanho de uma carroça, com a carapaça furta-cor da
 * Tormenta, que vai do rubi ao ouro e ao violeta conforme o ângulo. Na frente da cabeça, a
 * pá polida que usa para empurrar: ela devolve os tiros. Antenas em leque, acesas na ponta.
 * Quando empurra, entreabre as asas e mostra o brilho de dentro. Sem a pá, fica ferido:
 * a carapaça racha e acende, e ele passa a morder.
 */

const { clamp } = T.MathUtils;
const C = (h: string) => new T.Color(h);

/** aPeca.x: 0 carapaça, 1 carne, 2 quitina escura, 3 brilho, 5 pá, 6 borda da pá. */
const P = { casca: 0, carne: 1, quitina: 2, brilho: 3, osso: 4, pa: 5, borda: 6 };
/** aRegiao: 0 corpo, 1 perna, 2 cabeça e pá, 3 élitro (aLado diz qual), 4 antena. */
const R = { corpo: 0, perna: 1, cabeca: 2, elitro: 3, antena: 4 };
type Tinta = (p: T.Vector3, c: T.Color) => number;

function tingir(g: T.BufferGeometry, peca: number, regiao: number, tinta: Tinta, lado = 0, onda?: (p: T.Vector3) => number) {
  if (g.getAttribute("uv")) g.deleteAttribute("uv");
  if (!g.index) { g.deleteAttribute("normal"); g = mergeVertices(g, 1e-5); g.computeVertexNormals(); }
  const pos = g.getAttribute("position"), n = pos.count, cores = new Float32Array(n * 3), dados = new Float32Array(n * 2), reg = new Float32Array(n), lados = new Float32Array(n * 2);
  const p = new T.Vector3(), c = new T.Color();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(pos, i);
    dados.set([peca, tinta(p, c)], i * 2); c.toArray(cores, i * 3); reg[i] = regiao; lados.set([lado, onda ? onda(p) : 0], i * 2);
  }
  g.setAttribute("color", new T.BufferAttribute(cores, 3));
  g.setAttribute("aPeca", new T.BufferAttribute(dados, 2));
  g.setAttribute("aRegiao", new T.BufferAttribute(reg, 1));
  g.setAttribute("aLado", new T.BufferAttribute(lados, 2));
  return g;
}

function bolha(centro: T.Vector3, escala: T.Vector3, detalhe: number, raio: (d: T.Vector3) => number, filtro?: (d: T.Vector3) => boolean) {
  const lisa = new T.SphereGeometry(1, detalhe * 2, detalhe);
  lisa.deleteAttribute("uv"); lisa.deleteAttribute("normal");
  const g = mergeVertices(lisa, 1e-4);
  if (filtro && g.index) {
    // Mantém só os triângulos cujos três cantos passam no filtro.
    const idx = g.index, pos = g.getAttribute("position"), d = new T.Vector3(), novo: number[] = [];
    for (let k = 0; k < idx.count; k += 3) {
      const a = idx.getX(k), b = idx.getX(k + 1), c = idx.getX(k + 2);
      if ([a, b, c].every((i) => filtro(d.fromBufferAttribute(pos, i).clone().normalize()))) novo.push(a, b, c);
    }
    g.setIndex(novo);
  }
  const pos = g.getAttribute("position"), d = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    const r = raio(d);
    pos.setXYZ(i, centro.x + d.x * r * escala.x, centro.y + d.y * r * escala.y, centro.z + d.z * r * escala.z);
  }
  g.computeVertexNormals();
  return g;
}

function membro(pontos: T.Vector3[], raio: (t: number) => number, lados = 8, partes = 12) {
  const curva = new T.CatmullRomCurve3(pontos, false, "catmullrom", 0.2);
  const g = new T.TubeGeometry(curva, partes, 1, lados, false), pos = g.getAttribute("position"), c = new T.Vector3(), p = new T.Vector3();
  for (let k = 0; k < pos.count; k++) {
    const t = Math.floor(k / (lados + 1)) / partes; curva.getPointAt(t, c);
    p.fromBufferAttribute(pos, k).sub(c).multiplyScalar(raio(t)).add(c); pos.setXYZ(k, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  return g;
}

const casca: Tinta = (p, c) => {
  c.lerpColors(C("#0a0506"), C("#2e1612"), clamp(0.5 + relevo(p.x * 5, p.y * 5, p.z * 5, 3) * 1.6, 0, 1));
  c.lerp(C("#4a0a10"), clamp(relevo(p.x * 9 + 2, p.y * 9, p.z * 9, 2) * 2.5 - 0.3, 0, 0.6));
  return 0;
};
const quitina: Tinta = (p, c) => { c.lerpColors(C("#0c0608"), C("#2a1418"), clamp(0.5 + relevo(p.x * 8, p.y * 8, p.z * 8, 2) * 1.5, 0, 1)); return 0; };
const carne: Tinta = (p, c) => { c.lerpColors(C("#2a0408"), C("#7a1018"), clamp(0.5 + relevo(p.x * 7, p.y * 7, p.z * 7, 2) * 1.5, 0, 1)); return 0.1; };

/** O topo do dorso, onde as duas asas duras se encontram. */
const COSTURA = new T.Vector3(0, 1.18, -0.25);

function corpo() {
  const lista: T.BufferGeometry[] = [];
  // Os élitros: duas cascas abauladas, com estrias finas, que se abrem pela costura do meio.
  for (const lado of [-1, 1]) {
    // Torto: um lado maior que o outro, cheio de caroços.
    const g = bolha(new T.Vector3(0, 0.62, -0.25), new T.Vector3(lado < 0 ? 1.04 : 0.94, lado < 0 ? 0.66 : 0.58, 1.18), 40,
      (d) => 1 - 0.012 * Math.abs(Math.sin(d.x * 26)) + 0.05 * Math.max(0, -d.z - 0.6) + relevo(d.x * 2.2 + lado, d.y * 2.2, d.z * 2.2, 3) * 0.1,
      (d) => d.y > -0.25 && d.x * lado >= -0.001);
    lista.push(tingir(g, P.casca, R.elitro, casca, lado));
  }
  // O pronoto: o escudo do peito, liso e mais alto na frente.
  lista.push(tingir(bolha(new T.Vector3(0, 0.74, 0.78), new T.Vector3(0.78, 0.42, 0.5), 32, (d) => 1 + 0.08 * Math.max(0, d.y) * Math.max(0, d.z), (d) => d.y > -0.3), P.casca, R.corpo, casca));
  // A barriga, por baixo, de carne escura e segmentada.
  lista.push(tingir(bolha(new T.Vector3(0, 0.5, -0.15), new T.Vector3(0.86, 0.3, 1.15), 28, (d) => 1 - 0.04 * Math.abs(Math.sin(d.z * 14))), P.carne, R.corpo, carne));
  lista.push(tingir(bolha(new T.Vector3(0, 0.55, 0.75), new T.Vector3(0.62, 0.28, 0.42), 20, () => 1), P.quitina, R.corpo, quitina));
  // A cabeça, baixa, atrás da pá, com dois olhos acesos.
  lista.push(tingir(bolha(new T.Vector3(0, 0.6, 1.05), new T.Vector3(0.4, 0.24, 0.28), 20, () => 1), P.quitina, R.cabeca, quitina));
  for (const lado of [-1, 1]) {
    lista.push(tingir(new T.SphereGeometry(0.07, 14, 10).scale(1, 0.8, 1).translate(lado * 0.32, 0.66, 1.12), P.brilho, R.cabeca, (_p, c) => { c.set("#ff4a2a"); return 2.2; }));
  }
  // Caroços de carne e olhos parasitas brotando da carapaça, olhando para todo lado.
  const centro = new T.Vector3(0, 0.62, -0.25), d = new T.Vector3(), sorte = (k: number) => { const x = Math.sin(k * 91.7 + 13.1) * 43758.5; return x - Math.floor(x); };
  for (let k = 0; k < 22; k++) {
    d.set(sorte(k) * 2 - 1, 0.25 + sorte(k + 50) * 0.75, sorte(k + 99) * 2 - 1.2).normalize();
    const lado = d.x < 0 ? -1 : 1;
    const raio = 1 + relevo(d.x * 2.2 + lado, d.y * 2.2, d.z * 2.2, 3) * 0.1;
    const ponto = new T.Vector3(d.x * raio * (lado < 0 ? 1.04 : 0.94), d.y * raio * (lado < 0 ? 0.66 : 0.58), d.z * raio * 1.18).add(centro);
    if (k < 8) {
      const r = 0.1 + sorte(k + 7) * 0.1;
      lista.push(tingir(bolha(ponto, new T.Vector3(r, r * 0.8, r), 10, (q) => 1 + relevo(q.x * 3 + k, q.y * 3, q.z * 3, 1) * 0.25), P.carne, R.corpo, carne));
    } else {
      const r = 0.035 + sorte(k + 3) * 0.05, olhar = d.clone().add(new T.Vector3(sorte(k + 5) - 0.5, 0, sorte(k + 6) - 0.5)).normalize();
      lista.push(tingir(bolha(ponto, new T.Vector3(r * 1.5, r * 1.3, r * 1.5), 6, () => 1), P.carne, R.corpo, carne));
      const ol = ponto.clone().addScaledVector(d, r * 0.6);
      lista.push(tingir(new T.SphereGeometry(r, 12, 8).translate(ol.x, ol.y, ol.z), P.brilho, R.corpo, (p, c) => {
        const f = p.clone().sub(ol).normalize().dot(olhar);
        if (f > 0.85) { c.set("#050000"); return 0; }
        if (f > 0.55) { c.set("#ff3a1a"); return 1.8; }
        c.set("#c8b090"); return 0.08;
      }));
    }
  }
  // Mandíbulas serrilhadas, cruzando por baixo da pá.
  for (const s of [-1, 1]) {
    const pontos = [new T.Vector3(s * 0.45, 0.45, 1.2), new T.Vector3(s * 0.95, 0.5, 1.6), new T.Vector3(s * 0.85, 0.48, 2.05), new T.Vector3(s * 0.45, 0.42, 2.25)];
    lista.push(tingir(membro(pontos, (t) => 0.13 * (1 - t * 0.85) + 0.02 * Math.sin(t * 9), 8, 20), P.quitina, R.cabeca, (p, c) => { quitina(p, c); if (p.z > 2.0) c.lerp(C("#6a0a0e"), 0.8); return 0; }));
    for (let k = 0; k < 4; k++) {
      const q = new T.CatmullRomCurve3(pontos).getPointAt(0.35 + k * 0.13);
      lista.push(tingir(new T.ConeGeometry(0.035, 0.16, 5).rotateZ(s * Math.PI / 2).translate(q.x - s * 0.1, q.y, q.z), P.osso, R.cabeca, (_p, c) => { c.set("#c8b898"); return 0; }));
    }
  }
  return lista;
}

/** Seis pernas de três gomos, com espinhos, cravadas no chão. Trípode: 0, 3, 4 juntas. */
function pernas() {
  const lista: T.BufferGeometry[] = [];
  const raizes: [number, number][] = [[0.75, 0.62], [0.1, 0.7], [-0.6, 0.66]];
  raizes.forEach(([z, x0], k) => {
    for (const s of [-1, 1]) {
      const i = k * 2 + (s > 0 ? 0 : 1), fase = [0, 3, 4].includes(i) ? 0 : Math.PI;
      const abre = z > 0.5 ? 0.5 : z < -0.3 ? -0.45 : 0;
      // Pernas desiguais: umas mais longas, outras tortas.
      const torta = 0.85 + ((i * 37) % 7) / 7 * 0.35;
      const raiz = new T.Vector3(s * x0, 0.48, z);
      const joelho = new T.Vector3(s * (x0 + 0.42 * torta), 0.72 * torta, z + abre * 0.4 + (torta - 1) * 0.3);
      const tornozelo = new T.Vector3(s * (x0 + 0.72 * torta), 0.28, z + abre * 0.8 - (torta - 1) * 0.4);
      const pe = new T.Vector3(s * (x0 + 0.86 * torta), 0.02, z + abre);
      const alto = (p: T.Vector3) => clamp(1 - p.y / 0.9, 0, 1) * clamp(Math.abs(p.x) - x0, 0, 1.2);
      lista.push(tingir(membro([raiz, joelho], (t) => 0.13 - 0.03 * t * t + 0.03 * Math.sin(t * Math.PI)), P.quitina, R.perna, quitina, fase, alto));
      lista.push(tingir(membro([joelho, tornozelo, pe], (t) => 0.095 - 0.07 * t), P.quitina, R.perna, quitina, fase, alto));
      lista.push(tingir(bolha(joelho, new T.Vector3(0.12, 0.12, 0.12), 8, () => 1), P.quitina, R.perna, quitina, fase, alto));
      for (let e = 0; e < 3; e++) {
        const t = 0.25 + e * 0.2, ponto = joelho.clone().lerp(tornozelo, t);
        const espinho = new T.ConeGeometry(0.03, 0.14, 5).translate(0, 0.05, 0).rotateZ(-s * 1.2).translate(ponto.x, ponto.y, ponto.z);
        lista.push(tingir(espinho, P.quitina, R.perna, quitina, fase, alto));
      }
    }
  });
  return lista;
}

/** Antenas que terminam em leques de três lâminas, acesas por dentro. */
/** Antenas como chicotes, longas, tortas e cheias de nós. */
function antenas() {
  const lista: T.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const pontos = [new T.Vector3(s * 0.22, 0.7, 1.15), new T.Vector3(s * 0.5, 1.1, 1.3), new T.Vector3(s * 0.85, 1.25, 1.1), new T.Vector3(s * 1.15, 1.05, 0.7)];
    const onda = (p: T.Vector3) => clamp(Math.abs(p.x) / 1.15, 0, 1);
    lista.push(tingir(membro(pontos, (t) => (0.028 - 0.02 * t) * (1 + 0.35 * Math.abs(Math.sin(t * 40))), 6, 40), P.quitina, R.antena, quitina, s, onda));
  }
  return lista;
}

export function esculpirCorpo() {
  return mergeGeometries([...corpo(), ...pernas(), ...antenas()]);
}

/** A pá: um leque curvo à frente da cabeça, inclinado para trás, com a borda serrilhada. */
export const ESCUDO = { centro: new T.Vector3(0, 0.62, 1.55), largura: 1.8, altura: 1.1 };

export function esculpirEscudo() {
  const { centro, largura, altura } = ESCUDO, lista: T.BufferGeometry[] = [];
  const U = 64, V = 20, pos: number[] = [], idx: number[] = [];
  const ponto = (u: number, v: number, folga: number) => {
    // u de -1 a 1 em volta do leque; v de 0 (base) a 1 (borda).
    const a = u * 1.25, dente = v > 0.999 ? 0.07 * Math.max(0, Math.sin(u * 22 * Math.PI)) - 0.12 * Math.max(0, relevo(u * 4, 1, 0, 2) * 3 - 0.3) : 0;
    const r = v * (1 + dente) + folga;
    const x = Math.sin(a) * r * largura / 2, y = (Math.cos(a) * r) * altura - 0.1;
    // Côncava como uma colher, e inclinada para trás.
    // Sulcos que saem do meio, e a borda roída, desigual.
    const z = -0.25 * (x * x + (y * 0.6) ** 2) - y * 0.35 + 0.03 * Math.sin(u * 14) * v + relevo(x * 3, y * 3, 0, 2) * 0.05;
    return new T.Vector3(x, y + centro.y - 0.35, z + centro.z);
  };
  for (const face of [0, 1]) {
    const base = pos.length / 3, esp = face ? -0.05 : 0;
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
      const p = ponto(i / U * 2 - 1, j / V, 0); pos.push(p.x, p.y, p.z + esp);
    }
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) {
      const a = base + j * (U + 1) + i, b = a + U + 1;
      if (face) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  lista.push(tingir(g, P.pa, R.cabeca, (p, c) => { casca(p, c); c.lerp(C("#5a1a12"), clamp(relevo(p.x * 6, p.y * 6, 1, 2) * 2, 0, 0.5)); return 0; }));
  // O olho enorme no meio da pá, sem pálpebra, molhado, com a carne em volta.
  const meio = ponto(0, 0.42, 0).add(new T.Vector3(0, 0, 0.06)), frente = new T.Vector3(0, -0.25, 1).normalize();
  lista.push(tingir(bolha(meio.clone().add(new T.Vector3(0, 0, -0.04)), new T.Vector3(0.3, 0.22, 0.12), 14, (q) => 1 + relevo(q.x * 4, q.y * 4, q.z * 4, 1) * 0.2), P.carne, R.cabeca, carne));
  lista.push(tingir(new T.SphereGeometry(0.19, 36, 24).scale(1, 0.85, 0.75).translate(meio.x, meio.y, meio.z + 0.04), P.brilho, R.cabeca, (p, c) => {
    const q = p.clone().sub(meio).normalize(), f = q.dot(frente), x = Math.abs(q.x);
    if (f > 0.8 && x < 0.08 + (f - 0.8) * 0.3) { c.set("#050000"); return 0; }
    if (f > 0.6) { c.lerpColors(C("#ff6a1a"), C("#8a0808"), 1 - clamp((f - 0.6) / 0.35, 0, 1)); return 1.1; }
    c.lerpColors(C("#a88a78"), C("#5a1010"), clamp(-f + 0.5 + relevo(p.x * 20, p.y * 20, p.z * 20, 1), 0, 1)); return 0;
  }));
  // A borda grossa, de quitina escura, seguindo o serrilhado.
  const aro: T.Vector3[] = [];
  for (let i = 0; i <= 96; i++) aro.push(ponto(i / 96 * 2 - 1, 1, 0.005));
  lista.push(tingir(membro(aro, () => 0.04, 6, 192), P.borda, R.cabeca, quitina));

  return mergeGeometries(lista);
}

const DOBRAR = `
attribute vec2 aPeca, aLado; attribute float aRegiao, aMorte; attribute vec4 aEstado, aEscudo; uniform float uT;
varying float vBrilho, vPeca, vFerido, vClarao, vQuebra, vAbre, vMorte; varying vec3 vLocal; varying vec2 vImpacto;
void dobrar(inout vec3 p, inout vec3 n) {
  float reg = floor(aRegiao + .5), t = uT + aEstado.x * 20., anda = aEstado.y, empurra = aEstado.z, ferido = aEstado.w;
  vPeca = floor(aPeca.x + .5); vLocal = p; vFerido = ferido; vClarao = aEscudo.x; vQuebra = aEscudo.y; vImpacto = aEscudo.zw;
  vBrilho = aPeca.y * (1. + .35 * sin(t * 3. + p.x * 5.));
  float e = sin(clamp(empurra, 0., 1.) * 3.1416);
  // O passo acompanha a rapidez: cada ciclo avança 0,7 casa (1,8 casa/s sadio, 1 ferido).
  float passo = t * (16.2 - 7.2 * ferido);
  // Os élitros se entreabrem quando ele empurra, e tremem.
  vAbre = 0.;
  if (reg == 3.) {
    float abre = e * (.35 + .05 * sin(t * 60.)) + .04 * ferido;
    vAbre = abre;
    vec3 o = vec3(0., ${COSTURA.y.toFixed(3)}, ${COSTURA.z.toFixed(3)});
    vec3 q = p - o; float a = -aLado.x * abre, c = cos(a), s = sin(a);
    q.xy = mat2(c, s, -s, c) * q.xy; q.z -= abre * .2 * (q.z + 1.);
    p = q + o; n.xy = mat2(c, s, -s, c) * n.xy;
  }
  // Passo de trípode: um trio de pernas sobe e avança enquanto o outro apoia.
  if (reg == 1.) {
    float f = passo + aLado.x;
    // No ar o pé vai para a frente; no chão, volta para trás, empurrando o corpo.
    p.y += max(0., sin(f)) * .22 * anda * aLado.y;
    p.z -= cos(f) * .35 * anda * aLado.y;
  } else {
    p.y += .025 * abs(sin(passo)) * anda + .008 * sin(t * 2.);
    p.x += .02 * sin(passo) * anda * smoothstep(.3, 1.2, p.y);
  }
  // Antenas: balançam devagar e se eriçam no empurrão.
  if (reg == 4.) { p.x += aLado.y * aLado.y * (.05 * sin(t * 2.3 + aLado.x) + aLado.x * .1 * e); p.z += aLado.y * .08 * sin(t * 1.7 + aLado.x); }
  // O empurrão: abaixa a cabeça e investe com a pá.
  if (reg == 2. || reg == 4.) { p.z += e * .45; p.y -= e * .08; }
  else if (reg != 1.) p.z += e * .2;
  // Ferido: arrasta o corpo e a cabeça pende.
  if (reg != 1.) p.y -= ferido * .08;
  #ifdef ESCUDO_
    float q = vQuebra; p.y -= q * q * 1.2; p.z += q * .8; p.x *= 1. + q * .2;
  #endif
  // Morrer: as pernas se encolhem tremendo, as antenas caem e ele tomba de costas.
  float m = aMorte; vMorte = m;
  if (m > 0.) {
    float encolhe = smoothstep(0., .45, m), treme = 1. - smoothstep(.35, .7, m);
    if (reg == 1.) {
      p = mix(p, vec3(sign(p.x) * .55, .5, p.z * .6), encolhe * aLado.y * .8);
      p.y += encolhe * .3 * aLado.y;
      p.x += sin(t * 45. + aLado.x * 3. + p.z * 9.) * .04 * aLado.y * treme;
    }
    if (reg == 4.) p.y -= encolhe * .3 * aLado.y;
    float tomba = smoothstep(.25, .65, m);
    float a = tomba * 2.7, c = cos(a), s = sin(a);
    vec3 q = p - vec3(0., .45, 0.);
    q.xy = mat2(c, s, -s, c) * q.xy;
    p = q + vec3(0., .45 + tomba * .4, 0.);
    n.xy = mat2(c, s, -s, c) * n.xy;
  }
}
`;

const ACABAMENTO = `
varying float vBrilho, vPeca, vFerido, vClarao, vQuebra, vAbre, vMorte; varying vec3 vLocal; varying vec2 vImpacto;
uniform float uT;
float s3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float grao3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(s3(i), s3(i + vec3(1,0,0)), f.x), mix(s3(i + vec3(0,1,0)), s3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(s3(i + vec3(0,0,1)), s3(i + vec3(1,0,1)), f.x), mix(s3(i + vec3(0,1,1)), s3(i + vec3(1,1,1)), f.x), f.y), f.z); }
/* Furta-cor: rubi, ouro e violeta conforme o ângulo, como película fina. */
vec3 furtaCor(float k) {
  // Só um brilho de óleo por cima da quitina escura: vinho e violeta sujo.
  float t = fract(k) * 2.;
  return t < 1. ? mix(vec3(.35, .03, .05), vec3(.22, .05, .25), t) : mix(vec3(.22, .05, .25), vec3(.35, .03, .05), t - 1.);
}
`;

export interface Relogio { value: number }

function ligar(m: T.Material, relogio: Relogio, sombra: boolean, chave: string, escudo: boolean): void {
  m.customProgramCacheKey = () => chave;
  m.onBeforeCompile = (s) => {
    s.uniforms["uT"] = relogio;
    const def = escudo ? "#define ESCUDO_\n" : "";
    s.vertexShader = def + DOBRAR + s.vertexShader
      .replace("#include <beginnormal_vertex>", sombra ? "#include <beginnormal_vertex>" : "#include <beginnormal_vertex>\nvec3 pD = position; dobrar(pD, objectNormal);")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (sombra ? "vec3 nD = vec3(0., 1., 0.); dobrar(transformed, nD);" : "transformed = pD;"));
    s.fragmentShader = def + ACABAMENTO + s.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      // A peça vem interpolada: arredonda antes de comparar.
      float pc_ = floor(vPeca + .5);
      // Depois de tombar, vira brasa e cinza.
      float cinza_ = grao3(vLocal * 10.), some_ = clamp((vMorte - .6) / .4, 0., 1.);
      if (cinza_ < some_) discard;
      #ifdef ESCUDO_
        if (s3(floor(vLocal * 9.)) < (vQuebra - .25) * 1.5) discard;
      #endif`);
    if (sombra) return;
    s.fragmentShader = s.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
        float brilhante_ = (pc_ == 0. || pc_ == 5.) ? 1. : 0.;
        float estria_ = pc_ == 0. ? pow(abs(sin(vLocal.x * 26.)), 18.) : 0.;
        if (pc_ == 2. || pc_ == 6.) diffuseColor.rgb *= .8 + .4 * grao3(vLocal * 30.);
        if (brilhante_ > .5) {
          // A cor muda com o ângulo e um pouco com o lugar, como asa de besouro.
          float olhar_ = abs(dot(normalize(vNormal), normalize(vViewPosition)));
          diffuseColor.rgb = mix(diffuseColor.rgb, furtaCor((1. - olhar_) * .8 + vLocal.z * .1), pow(1. - olhar_, 2.) * .35) * (1. - .4 * estria_);
        }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = brilhante_ > .5 ? .38 + .25 * grao3(vLocal * 14.) + .1 * estria_ : pc_ == 1. ? .45 : .35 + .2 * grao3(vLocal * 12.);`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
        metalnessFactor = brilhante_ > .5 ? .25 : pc_ == 2. || pc_ == 6. ? .3 : 0.;`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1., .25, .1) * vBrilho;
        totalEmissiveRadiance += vec3(1., .3, .08) * 3. * some_ * step(cinza_, some_ + .08);
        if (brilhante_ > .5) {
          float borda_ = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.);
          totalEmissiveRadiance += vec3(.4, .03, .06) * borda_ * .3;
        }
        if (pc_ == 0.) {
          // A costura entre os élitros acende; mais quando eles se abrem.
          float costura_ = 1. - smoothstep(.0, .025 + vAbre * .1, abs(vLocal.x));
          totalEmissiveRadiance += vec3(1., .2, .08) * costura_ * (.5 + 4. * vAbre);
          // Ferido: a carapaça racha e as rachaduras queimam.
          float racha_ = pow(1. - abs(grao3(vLocal * 4.5) * 2. - 1.), 22.);
          totalEmissiveRadiance += vec3(1., .18, .04) * racha_ * (.12 + vFerido * 2.) * (.8 + .2 * sin(uT * 3. + vLocal.z * 4.));
        }
        if (pc_ == 5.) {
          float racha2_ = pow(1. - abs(grao3(vLocal * 5.) * 2. - 1.), 26.);
          totalEmissiveRadiance += vec3(1., .18, .04) * racha2_ * .15;
          float d_ = length(vLocal.xy - vImpacto);
          totalEmissiveRadiance += vec3(1., .9, .7) * vClarao * (exp(-d_ * d_ * 25.) * 3. + (1. - smoothstep(.0, .05, abs(d_ - (1. - vClarao) * .7))) * 1.2);
        }`);
  };
}

/** Corpo e pá, em malhas separadas: a pá pode quebrar e cair sozinha. */
export function criarEscaravelhos(quantos: number, relogio: Relogio, ambiente: T.Texture) {
  const estado = new T.InstancedBufferAttribute(new Float32Array(quantos * 4), 4);
  const escudo = new T.InstancedBufferAttribute(new Float32Array(quantos * 4), 4);
  const morte = new T.InstancedBufferAttribute(new Float32Array(quantos), 1);
  const malhas = [esculpirCorpo(), esculpirEscudo()].map((g, i) => {
    g.setAttribute("aEstado", estado); g.setAttribute("aEscudo", escudo); g.setAttribute("aMorte", morte);
    const mat = new T.MeshStandardMaterial({ vertexColors: true, envMap: ambiente, envMapIntensity: 1.1, side: T.DoubleSide });
    const som = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
    ligar(mat, relogio, false, "escaravelho" + i, i === 1); ligar(som, relogio, true, "escaravelho-sombra" + i, i === 1);
    const malha = new T.InstancedMesh(g, mat, quantos);
    malha.customDepthMaterial = som; malha.castShadow = true; malha.receiveShadow = i === 0; malha.frustumCulled = false;
    return malha;
  });
  return { malhas, estado, escudo, morte };
}
