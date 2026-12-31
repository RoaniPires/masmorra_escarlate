import * as T from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { relief } from "../noise";

/*
 * O Lorde do Instante: um lekael, senhor de uma área de Tormenta, que domina o tempo.
 * Flutua alto, com rosto de inseto, olhos compostos acesos e uma coroa de chifres para trás.
 * No peito, uma ampulheta de vidro onde a areia vermelha corre. Duas foices no alto, duas mãos
 * finas embalando a ampulheta, um manto de farrapos de nuvem rubra e, em volta, três anéis de
 * quitina que giram como uma esfera armilar. Cada golpe dele tem um eco: uma sombra vermelha
 * que repete o mesmo golpe um instante depois.
 */

const { clamp } = T.MathUtils;
const C = (h: string) => new T.Color(h);

/** aPart.x: 0 quitina, 1 carne, 2 osso, 3 brilho, 4 vidro, 5 pano, 6 coração. aPart.y: brilho próprio. */
const P = { quitina: 0, carne: 1, osso: 2, brilho: 3, vidro: 4, pano: 5, coracao: 6 };
/** aRegiao: 0 corpo, 1 cauda, 2 foice, 3 mãos, 4 manto, 5 anel, 6 cabeça. aLado: (lado ou anel, 0 a 1 ao longo da peça). */
const R = { corpo: 0, cauda: 1, foice: 2, maos: 3, manto: 4, anel: 5, cabeca: 6 };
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
  g.setAttribute("aPart", new T.BufferAttribute(dados, 2));
  g.setAttribute("aRegiao", new T.BufferAttribute(reg, 1));
  g.setAttribute("aLado", new T.BufferAttribute(lados, 2));
  return g;
}

function bolha(centro: T.Vector3, escala: T.Vector3, detalhe: number, raio: (d: T.Vector3) => number) {
  const lisa = new T.SphereGeometry(1, detalhe * 2, detalhe);
  lisa.deleteAttribute("uv"); lisa.deleteAttribute("normal");
  const g = mergeVertices(lisa, 1e-4), pos = g.getAttribute("position"), d = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    const r = raio(d);
    pos.setXYZ(i, centro.x + d.x * r * escala.x, centro.y + d.y * r * escala.y, centro.z + d.z * r * escala.z);
  }
  g.computeVertexNormals();
  return g;
}

function membro(pontos: T.Vector3[], raio: (t: number) => number, lados = 10, partes = 24, achatar = 1) {
  const curva = new T.CatmullRomCurve3(pontos, false, "catmullrom", 0.3);
  const g = new T.TubeGeometry(curva, partes, 1, lados, false), pos = g.getAttribute("position"), c = new T.Vector3(), p = new T.Vector3();
  const quadros = curva.computeFrenetFrames(partes, false);
  for (let k = 0; k < pos.count; k++) {
    const i = Math.floor(k / (lados + 1)), t = i / partes; curva.getPointAt(t, c);
    p.fromBufferAttribute(pos, k).sub(c);
    // Achata ao longo da binormal: vira lâmina.
    const b = quadros.binormals[i] ?? new T.Vector3(0, 1, 0), along = p.dot(b);
    p.addScaledVector(b, along * (achatar - 1)).multiplyScalar(raio(t)).add(c);
    pos.setXYZ(k, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  return g;
}

const quitina: Tinta = (p, c) => {
  c.lerpColors(C("#120406"), C("#4a1016"), clamp(0.5 + relief(p.x * 4, p.y * 4, p.z * 4, 3) * 1.6, 0, 1));
  c.lerp(C("#6a1a1a"), clamp(relief(p.x * 9 + 4, p.y * 9, p.z * 9, 2) * 2.4 - 0.4, 0, 0.5));
  return 0;
};
const osso: Tinta = (p, c) => { c.lerpColors(C("#5a4838"), C("#cdbb98"), clamp(0.5 + relief(p.x * 10, p.y * 10, p.z * 10, 2) * 1.6, 0, 1)); return 0; };
const carne: Tinta = (p, c) => { c.lerpColors(C("#2a0408"), C("#8a1420"), clamp(0.5 + relief(p.x * 7, p.y * 7, p.z * 7, 2) * 1.6, 0, 1)); return 0.12; };

/** Onde fica o peito, com a ampulheta, e o centro dos anéis. */
export const PEITO = new T.Vector3(0, 2.75, 0.05);

function corpo() {
  const lista: T.BufferGeometry[] = [];
  // O tórax: segmentado como de vespa, com uma janela funda na frente, onde fica a ampulheta.
  lista.push(tingir(bolha(PEITO, new T.Vector3(0.58, 0.82, 0.45), 40, (d) => {
    const janela = d.z > 0.35 && Math.abs(d.y) < 0.55 && Math.abs(d.x) < 0.5 ? 0.45 : 0;
    return 1 - janela * clamp((d.z - 0.35) * 4, 0, 1) - 0.04 * Math.abs(Math.sin(d.y * 9)) + relief(d.x * 2, d.y * 2, d.z * 2, 3) * 0.14 + (d.x > 0.3 && d.y > 0.2 ? 0.12 : 0);
  }), P.quitina, R.corpo, quitina));
  // A ampulheta: dois cones de vidro, ponta com ponta, presos por hastes de osso.
  const vidro: Tinta = (_p, c) => { c.set("#ffffff"); return 0; };
  const cima = new T.ConeGeometry(0.2, 0.42, 24, 6, true).rotateX(Math.PI).translate(PEITO.x, PEITO.y + 0.21, PEITO.z + 0.22);
  const baixo = new T.ConeGeometry(0.2, 0.42, 24, 6, true).translate(PEITO.x, PEITO.y - 0.21, PEITO.z + 0.22);
  lista.push(tingir(cima, P.vidro, R.corpo, vidro), tingir(baixo, P.vidro, R.corpo, vidro));
  // A ampulheta presa por carne: tendões que saem das bordas e entram no peito.
  for (const y of [0.44, -0.44]) lista.push(tingir(bolha(new T.Vector3(PEITO.x, PEITO.y + y, PEITO.z + 0.22), new T.Vector3(0.24, 0.06, 0.24), 12, (d) => 1 + relief(d.x * 5, d.y * 5 + y, d.z * 5, 1) * 0.3), P.carne, R.corpo, carne));
  for (const a of [0.3, 2.4, 4.4]) for (const y of [0.4, -0.4]) {
    const de = new T.Vector3(PEITO.x + Math.cos(a) * 0.2, PEITO.y + y, PEITO.z + 0.22 + Math.sin(a) * 0.2);
    const ate = new T.Vector3(PEITO.x + Math.cos(a) * 0.42, PEITO.y + y * 1.3, PEITO.z + 0.05 + Math.sin(a) * 0.15);
    lista.push(tingir(membro([de, de.clone().lerp(ate, 0.5).add(new T.Vector3(0, -0.05, 0.05)), ate], (t) => 0.02 + 0.015 * t, 5, 8), P.carne, R.corpo, carne));
  }
  // A cintura fina e a cauda de vespa, segmentada, caindo para trás.
  const cauda = [new T.Vector3(0, 2.05, -0.05), new T.Vector3(0, 1.45, -0.2), new T.Vector3(0, 0.85, -0.55), new T.Vector3(0, 0.45, -1.1), new T.Vector3(0, 0.35, -1.6)];
  const ondaCauda = (p: T.Vector3) => clamp((2.05 - p.y) / 1.7 + Math.max(0, -p.z - 0.6) * 0.4, 0, 1);
  lista.push(tingir(membro(cauda, (t) => (0.3 * Math.sin(Math.min(1, t * 2.2 + 0.15) * Math.PI) * (1 - t * 0.6) + 0.04) * (1 - 0.12 * Math.abs(Math.sin(t * 30))), 16, 60), P.quitina, R.cauda, quitina, 0, ondaCauda));
  lista.push(tingir(new T.ConeGeometry(0.05, 0.4, 8).rotateX(-Math.PI / 2 - 0.2).translate(0, 0.32, -1.85), P.osso, R.cauda, osso, 0, () => 1));
  // Ombreiras de quitina com espinhos.
  for (const s of [-1, 1]) {
    const c = new T.Vector3(s * 0.55, 3.38, -0.02);
    lista.push(tingir(bolha(c, new T.Vector3(0.36, 0.22, 0.36), 16, (d) => 1 + relief(d.x * 3 + s, d.y * 3, d.z * 3, 2) * 0.1), P.quitina, R.corpo, quitina));
    for (let k = 0; k < 3; k++) {
      const espinho = new T.ConeGeometry(0.04, 0.35 - k * 0.07, 6).translate(0, 0.17, 0).rotateZ(-s * (0.5 + k * 0.35)).translate(c.x + s * 0.1 * k, c.y + 0.12, c.z - 0.1 + k * 0.1);
      lista.push(tingir(espinho, P.osso, R.corpo, osso));
    }
  }
  // Costelas abertas em volta da janela do peito, e dentes na borda: o peito é uma boca.
  for (const lado of [-1, 1]) for (let k = 0; k < 4; k++) {
    const y = PEITO.y + 0.42 - k * 0.27, abre = 1 - Math.abs(k - 1.5) * 0.12;
    const pontos = [new T.Vector3(lado * 0.45, y, -0.05), new T.Vector3(lado * 0.52 * abre, y + 0.03, 0.3), new T.Vector3(lado * 0.3, y - 0.04, 0.5), new T.Vector3(lado * 0.12, y - 0.1, 0.48)];
    lista.push(tingir(membro(pontos, (t) => 0.045 * (1 - t * 0.6), 7, 16), P.osso, R.corpo, osso));
  }
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2, rx = 0.27, ry = 0.5;
    const raiz = new T.Vector3(PEITO.x + Math.cos(a) * rx, PEITO.y + Math.sin(a) * ry, PEITO.z + 0.36);
    const dente = new T.ConeGeometry(0.03, 0.12 + (k % 3) * 0.04, 5).translate(0, 0.06, 0);
    dente.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(-Math.cos(a), -Math.sin(a) * 0.6, 0.35).normalize())).translate(raiz.x, raiz.y, raiz.z);
    lista.push(tingir(dente, P.osso, R.corpo, osso));
  }
  // Espinhos ao longo da cauda e bolhas de matéria vermelha brotando do corpo.
  const curva = new T.CatmullRomCurve3(cauda, false, "catmullrom", 0.3);
  for (let k = 0; k < 11; k++) {
    const t = 0.08 + k * 0.08, q = curva.getPointAt(t), tg = curva.getTangentAt(t);
    const costas = new T.Vector3(0, 1, 0).cross(tg).cross(tg).multiplyScalar(-1).normalize();
    const espinho = new T.ConeGeometry(0.03, 0.18 - k * 0.008, 5).translate(0, 0.09, 0);
    espinho.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), costas.clone().addScaledVector(tg, -0.4).normalize()));
    const raio = (0.3 * Math.sin(Math.min(1, t * 2.2 + 0.15) * Math.PI) * (1 - t * 0.6) + 0.04);
    espinho.translate(q.x + costas.x * raio, q.y + costas.y * raio, q.z + costas.z * raio);
    lista.push(tingir(espinho, P.osso, R.cauda, osso, 0, () => clamp(t * 1.2, 0, 1)));
  }
  const bolhas: [number, number, number, number][] = [[0.42, 3.05, -0.25, 0.11], [0.5, 2.88, -0.12, 0.08], [-0.38, 2.35, -0.3, 0.09], [0.15, 1.6, -0.35, 0.1], [-0.12, 1.25, -0.48, 0.07], [0.62, 3.5, 0.05, 0.07]];
  for (const [x, y, z, r] of bolhas) {
    lista.push(tingir(bolha(new T.Vector3(x, y, z), new T.Vector3(r, r, r), 10, (d) => 1 + relief(d.x * 4 + x * 9, d.y * 4, d.z * 4, 1) * 0.25), P.brilho, R.corpo, (p, c) => {
      const k = clamp((p.distanceTo(new T.Vector3(0, y, 0)) - Math.hypot(x, z)) / r * 0.7 + 0.3, 0, 1); c.lerpColors(C("#3a0206"), C("#ff3a12"), k); return 0.2 + 0.9 * k;
    }));
  }
  return lista;
}

function cabeca() {
  const lista: T.BufferGeometry[] = [];
  // A cabeça de inseto, comprida, pendendo para a frente.
  const centro = new T.Vector3(0, 3.78, 0.18);
  lista.push(tingir(bolha(centro, new T.Vector3(0.28, 0.36, 0.3), 24, (d) => 1 + Math.max(0, -d.y) * Math.max(0, d.z) * 0.5), P.quitina, R.cabeca, quitina));
  // Os olhos compostos: dois globos enormes, de facetas acesas.
  for (const s of [-1, 1]) {
    lista.push(tingir(new T.SphereGeometry(0.17, 32, 24).scale(0.9, 1.15, 1).translate(s * 0.2, 3.86, 0.3), P.brilho, R.cabeca, (_p, c) => { c.set("#5a0404"); return 0.75; }, 2));
  }
  // Olhos menores, em cacho, abaixo dos grandes, cada um de um tamanho.
  for (const [x, y, z, r] of [[-0.1, 3.68, 0.42, 0.035], [0.11, 3.66, 0.43, 0.04], [-0.17, 3.62, 0.38, 0.025], [0.19, 3.61, 0.37, 0.03], [0, 3.62, 0.45, 0.028], [0.05, 3.95, 0.38, 0.03]] as const) {
    lista.push(tingir(new T.SphereGeometry(r, 10, 8).translate(x, y, z), P.brilho, R.cabeca, (_p, c) => { c.set("#d01a0a"); return 1.4; }));
  }
  // Mandíbulas em gancho, que se abrem e fecham.
  for (const s of [-1, 1]) {
    const pontos = [new T.Vector3(s * 0.1, 3.55, 0.36), new T.Vector3(s * 0.22, 3.38, 0.5), new T.Vector3(s * 0.08, 3.22, 0.58)];
    lista.push(tingir(membro(pontos, (t) => 0.05 * (1 - t * 0.8), 7, 12), P.osso, R.cabeca, osso, s, () => 1));
  }
  // A coroa: chifres longos varrendo para trás, como os ponteiros de um relógio parado.
  for (let k = 0; k < 5; k++) {
    const a = (k / 4 - 0.5) * 1.9, comp = 0.9 + (1 - Math.abs(a)) * 0.8;
    const pontos = [new T.Vector3(Math.sin(a) * 0.2, 3.98, 0.06), new T.Vector3(Math.sin(a) * 0.5, 4.3, -0.2), new T.Vector3(Math.sin(a) * (0.7 + comp * 0.25), 4.25 + comp * 0.3, -0.35 - comp * 0.5)];
    const fim = pontos[2] ?? new T.Vector3();
    lista.push(tingir(membro(pontos, (t) => 0.085 * (1 - t * 0.92), 8, 16), P.quitina, R.cabeca, (p, c) => {
      quitina(p, c);
      const ponta = clamp(1 - p.distanceTo(fim) / 0.45, 0, 1);
      c.lerp(C("#c8b490"), ponta); return 0;
    }));
  }
  return lista;
}

function bracos() {
  const lista: T.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    // As foices: braço comprido, cotovelo alto e a lâmina curva, serrilhada, para a frente.
    const ombro = new T.Vector3(s * 0.75, 3.35, 0), cotovelo = new T.Vector3(s * 1.35, 3.75, 0.25), punho = new T.Vector3(s * 1.45, 3.05, 0.7);
    const onda = (p: T.Vector3) => clamp((Math.abs(p.x) - 0.7) / 0.8, 0, 1);
    lista.push(tingir(membro([ombro, cotovelo, punho], (t) => 0.1 - 0.04 * t, 8, 20), P.quitina, R.foice, quitina, s, onda));
    lista.push(tingir(bolha(cotovelo, new T.Vector3(0.11, 0.11, 0.11), 8, () => 1), P.quitina, R.foice, quitina, s, onda));
    // Espinhos de osso nas costas do braço e um esporão no cotovelo.
    const braco = new T.CatmullRomCurve3([ombro, cotovelo, punho]);
    for (let k = 0; k < 6; k++) {
      const q = braco.getPointAt(0.1 + k * 0.15);
      const esp = new T.ConeGeometry(0.025, 0.16, 5).translate(0, 0.08, 0).rotateZ(-s * 0.6).rotateX(-0.5).translate(q.x, q.y + 0.07, q.z - 0.04);
      lista.push(tingir(esp, P.osso, R.foice, osso, s, onda));
    }
    lista.push(tingir(new T.ConeGeometry(0.05, 0.45, 6).translate(0, 0.22, 0).rotateZ(-s * 0.3).rotateX(-0.6).translate(cotovelo.x, cotovelo.y + 0.05, cotovelo.z - 0.05), P.osso, R.foice, osso, s, onda));
    const lamina = [punho, new T.Vector3(s * 1.4, 2.55, 1.15), new T.Vector3(s * 1.1, 2.0, 1.45), new T.Vector3(s * 0.7, 1.75, 1.45)];
    lista.push(tingir(membro(lamina, (t) => 0.14 * (1 - t * 0.9), 10, 40, 0.16), P.quitina, R.foice, (p, c) => { quitina(p, c); c.lerp(C("#7a1418"), 0.35); return 0.05; }, s, () => 1));
    for (let k = 0; k < 6; k++) {
      const q = new T.CatmullRomCurve3(lamina).getPointAt(0.15 + k * 0.13);
      const dente = new T.ConeGeometry(0.02, 0.12, 4).rotateX(Math.PI / 2).translate(q.x - s * 0.05, q.y + 0.02, q.z - 0.08);
      lista.push(tingir(dente, P.osso, R.foice, osso, s, () => 1));
    }
    // As mãos finas, de dedos longos, embalando a ampulheta.
    const m0 = new T.Vector3(s * 0.45, 2.95, 0.15), m1 = new T.Vector3(s * 0.62, 2.55, 0.42), m2 = new T.Vector3(s * 0.32, 2.45, 0.6);
    lista.push(tingir(membro([m0, m1, m2], (t) => 0.05 - 0.015 * t, 7, 14), P.quitina, R.maos, quitina, s));
    for (let k = 0; k < 3; k++) {
      const dedo = [m2, m2.clone().add(new T.Vector3(-s * 0.1, 0.08 + k * 0.08, 0.05)), m2.clone().add(new T.Vector3(-s * 0.2, 0.18 + k * 0.12, -0.02))];
      lista.push(tingir(membro(dedo, (t) => 0.018 * (1 - t * 0.7), 5, 8), P.osso, R.maos, osso, s));
    }
  }
  return lista;
}

/** O manto: farrapos de nuvem rubra que caem dos ombros e das costas e ondulam. */
function manto() {
  const lista: T.BufferGeometry[] = [];
  for (let k = 0; k < 11; k++) {
    const a = Math.PI + (k / 10 - 0.5) * 2.9, larg = 0.4 + (k % 3) * 0.08, comp = 2.4 + ((k * 5) % 4) * 0.35;
    const raiz = new T.Vector3(Math.sin(a) * 0.55, 3.35, Math.cos(a) * 0.4);
    const g = new T.PlaneGeometry(larg, comp, 3, 30), pos = g.getAttribute("position"), v = new T.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const t = 0.5 - v.y / comp;
      // Farrapos: a ponta se rasga em tiras desiguais.
      const rasgo = t > 0.85 ? Math.abs(Math.sin(v.x * 40 + k)) * 0.25 * comp * (t - 0.85) : 0;
      const fora = 0.25 + t * 0.9;
      pos.setXYZ(i, raiz.x + Math.sin(a) * fora * t + Math.cos(a) * v.x, raiz.y - t * comp + rasgo, raiz.z + Math.cos(a) * fora * t - Math.sin(a) * v.x - t * 0.3);
    }
    g.computeVertexNormals();
    lista.push(tingir(g, P.pano, R.manto, (p, c) => {
      c.lerpColors(C("#140204"), C("#4a0a12"), clamp(0.5 + relief(p.x * 3, p.y * 3, p.z * 3, 2) * 1.6, 0, 1));
      const veia = Math.pow(1 - Math.abs(relief(p.x * 5, p.y * 2, p.z * 5, 1) * 4), 12);
      c.lerp(C("#c0200f"), clamp(veia, 0, 0.35)); return clamp(veia, 0, 1) * 0.18;
    }, k, (p) => clamp((3.35 - p.y) / comp, 0, 1)));
  }
  return lista;
}

/**
 * Três anéis de vértebras, como espinhas arrancadas, girando em volta do peito como uma esfera
 * armilar. Presas por um fio de carne; no lugar das horas, olhos que acompanham tudo.
 */
function aneis() {
  const lista: T.BufferGeometry[] = [];
  const pele: Tinta = (p, c) => { c.lerpColors(C("#1a0204"), C("#5a0a12"), clamp(0.5 + relief(p.x * 9, p.y * 9, p.z * 9, 1), 0, 1)); return 0.25; };
  [1.55, 1.88, 2.2].forEach((raio, k) => {
    const pedacos = 28 + k * 6;
    lista.push(tingir(new T.TorusGeometry(raio, 0.022, 6, 120).translate(PEITO.x, PEITO.y, PEITO.z), P.carne, R.anel, pele, k));
    for (let i = 0; i < pedacos; i++) {
      const a = (i / pedacos) * Math.PI * 2, c = new T.Vector3(Math.cos(a) * raio, Math.sin(a) * raio, 0);
      const tg = new T.Vector3(-Math.sin(a), Math.cos(a), 0), fora = c.clone().normalize(), base = c.clone().add(PEITO);
      if (i % 7 === 3) {
        // Um olho, no lugar de uma vértebra, preso num casulo de carne.
        lista.push(tingir(bolha(base, new T.Vector3(0.13, 0.13, 0.13), 8, (d) => 1 + relief(d.x * 4 + i, d.y * 4, d.z * 4, 1) * 0.25), P.carne, R.anel, pele, k));
        const olho = base.clone().addScaledVector(new T.Vector3(0, 0, 1), 0.06), olhar = new T.Vector3(fora.x * 0.4, fora.y * 0.4, 1).normalize();
        lista.push(tingir(new T.SphereGeometry(0.09, 14, 10).translate(olho.x, olho.y, olho.z), P.brilho, R.anel, (p, cor) => {
          const f = p.clone().sub(olho).normalize().dot(olhar);
          if (f > 0.85) { cor.set("#050000"); return 0; }
          if (f > 0.6) { cor.set("#ff3a14"); return 1.6; }
          cor.lerpColors(C("#d8c4a8"), C("#8a2020"), clamp(-f + 0.4, 0, 1)); return 0.05;
        }, k));
        continue;
      }
      // A vértebra: corpo alongado no sentido do anel, dois processos para os lados e um espinho para fora.
      const corpoV = new T.SphereGeometry(0.07, 10, 8).scale(1, 1.25, 0.9);
      corpoV.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), tg)).translate(base.x, base.y, base.z);
      lista.push(tingir(corpoV, P.osso, R.anel, osso, k));
      for (const lado of [-1, 1]) {
        const proc = new T.ConeGeometry(0.022, 0.15, 4).translate(0, 0.075, 0);
        proc.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(0, 0, lado).addScaledVector(fora, 0.3).normalize())).translate(base.x, base.y, base.z);
        lista.push(tingir(proc, P.osso, R.anel, osso, k));
      }
      const esp = new T.ConeGeometry(0.028, 0.12 + (i % 3) * 0.06, 5).translate(0, 0.06, 0);
      esp.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), fora.clone().addScaledVector(tg, -0.3).normalize())).translate(base.x + fora.x * 0.06, base.y + fora.y * 0.06, base.z);
      lista.push(tingir(esp, P.osso, R.anel, osso, k));
    }
  });
  return lista;
}

export function esculpirLorde() {
  return mergeGeometries([...corpo(), ...cabeca(), ...bracos(), ...manto(), ...aneis()]);
}

/** O Coração da Tormenta: o que fica depois que o Lorde cai. Meio enterrado, com artérias no chão. */
export function esculpirCoracao() {
  const lista: T.BufferGeometry[] = [];
  lista.push(tingir(bolha(new T.Vector3(0, 0.55, 0), new T.Vector3(0.85, 0.75, 0.75), 36, (d) => {
    // Dois lobos em cima e a ponta para baixo, de leve, como um coração de verdade, torto.
    const lobos = 0.12 * Math.max(0, d.y) * Math.abs(Math.sin(Math.atan2(d.z, d.x) * 1));
    return 1 + lobos + relief(d.x * 3, d.y * 3, d.z * 3, 3) * 0.12 - Math.max(0, -d.y - 0.5) * 0.3;
  }), P.coracao, R.corpo, (p, c) => { c.lerpColors(C("#140103"), C("#6a0a14"), clamp(0.5 + relief(p.x * 5, p.y * 5, p.z * 5, 3) * 1.8, 0, 1)); return 0.05; }));
  // As aortas: tubos grossos saindo de cima, cortados.
  for (const [x, z, inc] of [[-0.25, 0.1, -0.4], [0.2, -0.05, 0.3], [0.05, 0.3, 0.1]] as const) {
    const pontos = [new T.Vector3(x, 1.1, z), new T.Vector3(x + inc * 0.4, 1.55, z), new T.Vector3(x + inc, 1.8, z - 0.15)];
    lista.push(tingir(membro(pontos, (t) => 0.16 - 0.04 * t, 12, 12), P.coracao, R.corpo, (p, c) => { c.lerpColors(C("#2a0206"), C("#8a1a20"), clamp(0.5 + relief(p.x * 6, p.y * 6, p.z * 6, 2), 0, 1)); return 0.05; }));
  }
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.3, longe = 1.4 + (k % 3) * 0.35;
    const pontos = [new T.Vector3(Math.cos(a) * 0.5, 0.75 + (k % 2) * 0.25, Math.sin(a) * 0.45), new T.Vector3(Math.cos(a) * 1.0, 0.35, Math.sin(a) * 0.95), new T.Vector3(Math.cos(a + 0.2) * longe, 0.04, Math.sin(a + 0.2) * longe)];
    lista.push(tingir(membro(pontos, (t) => 0.2 * (1 - t * 0.6), 10, 18), P.coracao, R.corpo, (p, c) => { c.lerpColors(C("#1a0204"), C("#701018"), clamp(0.5 + relief(p.x * 6, p.y * 6, p.z * 6, 2), 0, 1)); return 0.3; }));
  }
  return mergeGeometries(lista);
}

const DOBRAR = `
attribute vec2 aPart, aLado; attribute float aRegiao; attribute vec4 aEstado; uniform float uTime;
varying float vBrilho, vPeca, vMorte, vReg; varying vec3 vLocal; varying vec2 vLado;
vec3 girarEm(vec3 p, vec3 eixo, float a) { float c = cos(a), s = sin(a); return p * c + cross(eixo, p) * s + eixo * dot(eixo, p) * (1. - c); }
void bend(inout vec3 p, inout vec3 n) {
  float reg = floor(aRegiao + .5), t = uTime + aEstado.x * 20., golpe = aEstado.y, m = aEstado.z, pressa = aEstado.w;
  vPeca = floor(aPart.x + .5); vLocal = p; vMorte = m; vReg = reg; vLado = aLado;
  vBrilho = aPart.y * (1. + .4 * sin(t * 3.3 + p.y * 2.));
  vec3 peito = vec3(${PEITO.x.toFixed(3)}, ${PEITO.y.toFixed(3)}, ${PEITO.z.toFixed(3)});
  // Os anéis: cada um gira num eixo, como uma esfera armilar; aceleram quando ele usa o tempo.
  if (reg == 5.) {
    float k = floor(aLado.x + .5);
    vec3 eixo = normalize(k == 0. ? vec3(1., .2, 0.) : k == 1. ? vec3(0., 1., .35) : vec3(.5, .3, 1.));
    vec3 base = normalize(k == 0. ? vec3(0., 0., 1.) : k == 1. ? vec3(1., 0., 0.) : vec3(0., 1., 0.));
    vec3 q = p - peito;
    // Põe cada anel deitado no seu plano e o faz girar.
    q = girarEm(q, base, k * 1.1 + .6);
    q = girarEm(q, eixo, t * (.35 + k * .17) * (k == 1. ? -1. : 1.) * (1. + 3. * pressa));
    n = girarEm(girarEm(n, base, k * 1.1 + .6), eixo, t * (.35 + k * .17) * (k == 1. ? -1. : 1.) * (1. + 3. * pressa));
    p = q + peito;
  }
  // O manto ondula como fumaça, mais na ponta.
  if (reg == 4.) { float o = aLado.y; p.x += sin(t * 1.6 + aLado.x * 1.3 + o * 4.) * .18 * o * o; p.z += cos(t * 1.3 + aLado.x + o * 3.) * .14 * o * o - .1 * o * o; }
  // A cauda balança devagar, como de escorpião no ar.
  if (reg == 1.) { float o = aLado.y; p.x += sin(t * 1.1 + o * 3.) * .2 * o * o; p.y += sin(t * .9) * .08 * o; }
  // As foices: erguidas, respiram; no golpe, sobem e descem cortando para a frente.
  if (reg == 2.) {
    float o = aLado.y, s = aLado.x;
    float sobe = smoothstep(0., .35, golpe) - smoothstep(.35, .55, golpe);
    float corta = smoothstep(.35, .55, golpe) - smoothstep(.75, 1., golpe);
    vec3 ombro = vec3(s * .75, 3.35, 0.);
    float a = (.06 * sin(t * 1.4 + s) - .9 * sobe + 1.4 * corta) * o;
    p = girarEm(p - ombro, vec3(1., 0., 0.), -a) + ombro;
    p.x -= s * corta * .35 * o;
  }
  // Mandíbulas abrem e fecham, nervosas.
  if (reg == 6. && aLado.y > .5) p.x += aLado.x * .03 * (sin(t * 7.) * .5 + .5);
  // As mãos finas tamborilam na ampulheta.
  if (reg == 3.) p.y += .015 * sin(t * 5. + aLado.x * 2. + p.x * 20.);
  // Flutua e respira (o coração fica no chão).
  if (vPeca != 6.) p.y += .14 * sin(t * 1.2) + .03 * sin(t * 2.7);
  // Morrer: desaba, encolhe e se desfaz em cinza. No eco, "m" é só o quanto ele já sumiu.
  #ifndef FANTASMA_
  if (m > 0.) { float e = smoothstep(0., 1., m); p.y = mix(p.y, p.y * .35, e); p.xz *= 1. + .25 * e; }
  #endif
}
`;

const ACABAMENTO = `
varying float vBrilho, vPeca, vMorte, vReg; varying vec3 vLocal; varying vec2 vLado;
uniform float uTime;
float s3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float grao3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(s3(i), s3(i + vec3(1,0,0)), f.x), mix(s3(i + vec3(0,1,0)), s3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(s3(i + vec3(0,0,1)), s3(i + vec3(1,0,1)), f.x), mix(s3(i + vec3(0,1,1)), s3(i + vec3(1,1,1)), f.x), f.y), f.z); }
/* Relevo da quitina: placas em escama, sulcos finos, poros e rachaduras. Devolve a altura (0 a 1). */
float relevoQ(vec3 p, float pc) {
  if (pc == 6.) return .55 * grao3(p * 6.) + .3 * grao3(p * 18.) + .15 * grao3(p * 45.);
  if (pc == 5.) return .6 * grao3(p * vec3(6., 2., 6.)) + .4 * grao3(p * vec3(30., 6., 30.));
  float escama = 1. - pow(abs(fract(p.y * 7. + .35 * grao3(p * 3.)) - .5) * 2., 6.);
  float fino = grao3(p * 22.), poro = smoothstep(.72, .8, grao3(p * 38.));
  float racha = pow(1. - abs(grao3(p * 5.) * 2. - 1.), 18.);
  return clamp(.45 * escama + .3 * fino - .35 * poro - .45 * racha + .2, 0., 1.);
}
/* Facetas hexagonais: distância até a borda da faceta mais próxima. */
float facetas(vec2 p) {
  vec2 r = vec2(1., 1.732), h = r * .5;
  vec2 a = mod(p, r) - h, b = mod(p - h, r) - h;
  vec2 g = dot(a, a) < dot(b, b) ? a : b;
  vec2 q = abs(g); return .5 - max(dot(q, normalize(r)), q.x);
}
`;

export interface Relogio { value: number }

function ligar(m: T.Material, relogio: Relogio, sombra: boolean, chave: string, fantasma: boolean): void {
  m.customProgramCacheKey = () => chave;
  m.onBeforeCompile = (s) => {
    s.uniforms["uTime"] = relogio;
    const def = fantasma ? "#define FANTASMA_\n" : "";
    s.vertexShader = def + DOBRAR + s.vertexShader
      .replace("#include <beginnormal_vertex>", sombra ? "#include <beginnormal_vertex>" : "#include <beginnormal_vertex>\nvec3 pD = position; bend(pD, objectNormal);")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (sombra ? "vec3 nD = vec3(0., 1., 0.); bend(transformed, nD);" : "transformed = pD;"));
    s.fragmentShader = def + ACABAMENTO + s.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      float pc_ = floor(vPeca + .5);
      float grao_ = grao3(vLocal * 10.);
      #ifdef FANTASMA_
        float some_ = 0.;
      #else
        float some_ = clamp((vMorte - .3) / .6, 0., 1.);
        if (grao_ < some_) discard;
      #endif`);
    if (sombra) return;
    s.fragmentShader = s.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
        float altC_ = (pc_ == 4. || pc_ == 3.) ? .5 : relevoQ(vLocal, pc_);
        // Frestas escuras, quinas gastas e, entre as placas, carne vermelha à mostra.
        diffuseColor.rgb *= .45 + .9 * altC_;
        float fresta_ = (pc_ == 0.) ? smoothstep(.22, .05, altC_) : 0.;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.45, .02, .04), fresta_ * .8);
        if (pc_ == 2.) diffuseColor.rgb *= .85 + .3 * grao3(vLocal * 40.);
        if (pc_ == 5.) diffuseColor.rgb *= .8 + .3 * grao3(vLocal * vec3(10., 20., 10.));
        float vidro_ = pc_ == 4. ? 1. : 0.;
        if (vidro_ > .5) diffuseColor.rgb = vec3(.06, .02, .03);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        float alt_ = (pc_ == 4. || pc_ == 3.) ? .5 : relevoQ(vLocal, pc_);
        if (pc_ != 4. && pc_ != 3.) {
          // Relevo de verdade na luz: o quanto cada ponto sobe ou desce.
          float h_ = alt_ * (pc_ == 5. ? .004 : .009);
          vec3 sx_ = dFdx(-vViewPosition), sy_ = dFdy(-vViewPosition), r1_ = cross(sy_, normal), r2_ = cross(normal, sx_);
          float det_ = dot(sx_, r1_); normal = normalize(abs(det_) * normal - sign(det_) * (dFdx(h_) * r1_ + dFdy(h_) * r2_));
        }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = pc_ == 4. ? .05 : pc_ == 3. ? .25 : pc_ == 5. ? .9 : pc_ == 6. ? .25 : pc_ == 1. ? .3 : mix(.7, .22, altC_) - fresta_ * .25;`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
        metalnessFactor = pc_ == 4. ? .15 : 0.;`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1., .2, .07) * vBrilho;
        totalEmissiveRadiance += vec3(.9, .08, .04) * fresta_ * (.25 + .2 * sin(uTime * 2. + vLocal.y * 5.));
        // Olhos compostos: cada faceta acesa por dentro, com borda escura.
        if (pc_ == 3. && vLado.x > 1.5) {
          vec3 d_ = normalize(vLocal - vec3(sign(vLocal.x) * .2, 3.86, .3));
          float f_ = facetas(vec2(atan(d_.z, d_.x), d_.y) * 16.);
          totalEmissiveRadiance *= smoothstep(.02, .14, f_) * (.45 + .7 * s3(floor(vec3(atan(d_.z, d_.x), d_.y, 0.) * 16.))) * (.6 + .5 * smoothstep(-.2, .8, d_.z));
        }
        // A areia da ampulheta: escorre de cima para baixo, e o fio no meio.
        if (vidro_ > .5) {
          vec3 a_ = vLocal - vec3(${PEITO.x.toFixed(3)}, ${PEITO.y.toFixed(3)}, ${(PEITO.z + 0.22).toFixed(3)});
          float nivel_ = fract(uTime * .08);
          float areia_ = a_.y > 0. ? step(a_.y, .42 * (1. - nivel_)) : step(a_.y, -.42 + .42 * nivel_);
          float grao_a = .7 + .3 * grao3(vec3(a_.xz * 40., a_.y * 40. + uTime * 6.));
          totalEmissiveRadiance += vec3(1., .16, .05) * areia_ * grao_a * 1.4;
          float fres_ = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.);
          totalEmissiveRadiance += vec3(1., .5, .4) * fres_ * .25;
        }
        // O coração bate: as veias acendem a cada batida.
        if (pc_ == 6.) {
          float bate_ = pow(max(0., sin(uTime * 5.)), 10.) + .6 * pow(max(0., sin(uTime * 5. - .9)), 10.);
          float veia_ = pow(1. - abs(grao3(vLocal * 3.5) * 2. - 1.), 14.);
          totalEmissiveRadiance += vec3(1., .12, .04) * (veia_ * (.15 + 1.4 * bate_) + .08 * bate_);
        }
        totalEmissiveRadiance += vec3(1., .3, .1) * 3. * some_ * step(grao_, some_ + .08);`)
      .replace("#include <dithering_fragment>", `#include <dithering_fragment>
        #ifdef FANTASMA_
          // O eco: só a silhueta, em vermelho, que some aos poucos.
          float fr_ = pow(1. - abs(dot(normal, normalize(vViewPosition))), 1.6);
          gl_FragColor = vec4(vec3(1., .12, .08) * (.25 + 1.4 * fr_), (.12 + .6 * fr_) * (1. - vMorte));
        #endif`);
  };
}

/** O Lorde, o eco dele (a sombra que repete o golpe) e o Coração da Tormenta. */
export function montarLorde(relogio: Relogio, ambiente: T.Texture) {
  const forma = esculpirLorde();
  const estado = new T.InstancedBufferAttribute(new Float32Array(4), 4), estadoEco = new T.InstancedBufferAttribute(new Float32Array(4), 4);
  forma.setAttribute("aEstado", estado);
  const formaEco = forma.clone(); formaEco.setAttribute("aEstado", estadoEco);
  const mat = new T.MeshStandardMaterial({ vertexColors: true, envMap: ambiente, envMapIntensity: 0.8, side: T.DoubleSide });
  const som = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  ligar(mat, relogio, false, "lorde", false); ligar(som, relogio, true, "lorde-sombra", false);
  const lorde = new T.InstancedMesh(forma, mat, 1);
  lorde.customDepthMaterial = som; lorde.castShadow = true; lorde.receiveShadow = true; lorde.frustumCulled = false;
  const matEco = new T.MeshStandardMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.FrontSide });
  ligar(matEco, relogio, false, "lorde-eco", true);
  const eco = new T.InstancedMesh(formaEco, matEco, 1); eco.frustumCulled = false;

  const formaCoracao = esculpirCoracao(), estadoCoracao = new T.InstancedBufferAttribute(new Float32Array(4), 4);
  formaCoracao.setAttribute("aEstado", estadoCoracao);
  const matC = new T.MeshStandardMaterial({ vertexColors: true, envMap: ambiente, envMapIntensity: 0.6 });
  const somC = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  ligar(matC, relogio, false, "coracao-tormenta", false); ligar(somC, relogio, true, "coracao-tormenta-sombra", false);
  const coracao = new T.InstancedMesh(formaCoracao, matC, 1);
  coracao.customDepthMaterial = somC; coracao.castShadow = true; coracao.receiveShadow = true; coracao.frustumCulled = false;
  return { lorde, eco, coracao, estado, estadoEco, estadoCoracao };
}
