import * as T from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { relevo } from "../guardiao/ruido";
import { entre, type Marca } from "../guardiao/tempo";

/*
 * O Semeador: uma bolsa de carne que flutua, cheia de matéria vermelha da Tormenta.
 * Pelas costas sai uma chaminé de osso, por onde ele cospe bolotas que caem em arco
 * e apodrecem o chão. Por baixo arrasta uma cortina de filamentos. Não tem pernas.
 */

const { clamp } = T.MathUtils;
const C = (h: string) => new T.Color(h);
const morro = (d: number, l: number) => Math.exp(-((d / l) ** 2));

/** aPeca.x: 0 bolsa, 1 placas de osso, 2 chaminé, 3 boca acesa da chaminé, 4 filamentos, 5 olhos. aPeca.y: brilho próprio. */
const P = { bolsa: 0, placa: 1, chamine: 2, boca: 3, filamento: 4, olho: 5 };
type Tinta = (p: T.Vector3, c: T.Color, i: number) => number;

function tingir(g: T.BufferGeometry, peca: number, tinta: Tinta, ondula?: (p: T.Vector3) => number) {
  const pos = g.getAttribute("position"), cores = new Float32Array(pos.count * 3), dados = new Float32Array(pos.count * 2), onda = new Float32Array(pos.count);
  const p = new T.Vector3(), c = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const b = tinta(p, c, i);
    c.toArray(cores, i * 3); dados.set([peca, b], i * 2); onda[i] = ondula ? ondula(p) : 0;
  }
  g.setAttribute("color", new T.BufferAttribute(cores, 3));
  g.setAttribute("aPeca", new T.BufferAttribute(dados, 2));
  g.setAttribute("aOnda", new T.BufferAttribute(onda, 1));
  g.deleteAttribute("uv");
  return g;
}

/** Raio da bolsa em cada altura: estreita embaixo, barriga larga, ombro e o topo fechando. */
const PERFIL: Marca[] = [[0.5, 0.17], [0.56, 0.27], [0.62, 0.25], [0.72, 0.42], [0.9, 0.62], [1.08, 0.7], [1.28, 0.66], [1.48, 0.52], [1.66, 0.36], [1.82, 0.26], [1.95, 0.2], [2.02, 0.05]];
/** O pescoço se curva para trás, até a chaminé. */
const curva = (y: number) => -(Math.max(0, y - 1.3) ** 2) * 0.55;

function bolsa() {
  const perfil: T.Vector2[] = [];
  for (let i = 0; i <= 70; i++) { const y = 0.5 + (i / 70) * 1.52; perfil.push(new T.Vector2(Math.max(0.005, entre(y, PERFIL)), y)); }
  const liso = new T.LatheGeometry(perfil, 96);
  liso.deleteAttribute("uv"); liso.deleteAttribute("normal");
  const g = mergeVertices(liso, 1e-4);
  const pos = g.getAttribute("position"), p = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const a = Math.atan2(p.x, p.z), s = Math.sin(a), c = Math.cos(a);
    // Gomos como numa cabaça, caroços e uma costura funda na frente; o lábio de baixo dobra para fora.
    const gomo = Math.abs(Math.sin(a * 3 + 0.3 * Math.sin(p.y * 3))) ** 0.6;
    const k = 1 + relevo(s * 1.4, p.y * 1.4, c * 1.4, 3) * 0.12 + (gomo - 0.6) * 0.08 * clamp((p.y - 0.7) * 2, 0, 1) - 0.06 * morro(a, 0.07) * morro(p.y - 1.1, 0.35);
    pos.setXYZ(i, p.x * k, p.y + relevo(s * 3, p.y * 3, c * 3, 2) * 0.025, p.z * k + curva(p.y));
  }
  g.computeVertexNormals();
  return tingir(g, P.bolsa, (q, cor) => {
    const a = Math.atan2(q.x, q.z), s = Math.sin(a), c = Math.cos(a);
    // As veias vêm no shader, ponto a ponto; aqui só a cor de fundo, carne escura e barriga mais clara.
    const barriga = morro(q.y - 1.05, 0.3) * clamp(c, 0, 1);
    cor.lerpColors(C("#120204"), C("#3a0810"), clamp(0.5 + relevo(s * 3, q.y * 3, c * 3, 3) * 1.3, 0, 1));
    cor.lerp(C("#6a1822"), barriga * 0.5);
    if (q.y < 0.64) cor.lerp(C("#0c0103"), 0.75);
    return 0;
  });
}

/** Uma fileira de vértebras saltando nas costas, descendo da chaminé. */
function placas() {
  return Array.from({ length: 7 }, (_, i) => {
    const y = 1.72 - i * 0.14, t = 1 - i * 0.11;
    const r = entre(y, PERFIL) * 0.97;
    const g = new T.SphereGeometry(1, 16, 10);
    g.scale(0.11 * t, 0.06 * t, 0.09 * t);
    const pos = g.getAttribute("position");
    for (let k = 0; k < pos.count; k++) if (pos.getZ(k) < 0) pos.setZ(k, pos.getZ(k) * (1.8 + Math.abs(pos.getX(k)) * 4));
    g.computeVertexNormals();
    g.rotateX(-0.4 - i * 0.05).translate(0, y, -r + curva(y));
    return tingir(g, P.placa, (p, cor) => {
      cor.lerpColors(C("#5a4a38"), C("#d2c3a8"), clamp(0.6 + relevo(p.x * 12, p.y * 12, p.z * 12, 2) * 1.5, 0, 1));
      return 0;
    });
  });
}

/** A chaminé de osso nas costas: em gomos, como vértebras, com a boca acesa por dentro. */
const BASE_DA_CHAMINE = new T.Vector3(0, 1.84, -0.4);
const INCLINA = -0.62;
function chamine() {
  const fora: T.Vector2[] = [], dentro: T.Vector2[] = [];
  for (let i = 0; i <= 30; i++) {
    const y = (i / 30) * 0.72;
    const r = 0.2 - y * 0.1 + 0.02 * Math.max(0, Math.sin(y * 34)) + 0.06 * morro(y - 0.7, 0.05);
    fora.push(new T.Vector2(r, y));
  }
  for (let i = 30; i >= 0; i--) { const y = (i / 30) * 0.7; dentro.push(new T.Vector2(0.11 - y * 0.03, y)); }
  const ajeitar = (g: T.BufferGeometry) => { g.rotateX(INCLINA); g.translate(BASE_DA_CHAMINE.x, BASE_DA_CHAMINE.y, BASE_DA_CHAMINE.z); return g; };
  const osso = tingir(ajeitar(new T.LatheGeometry(fora, 28)), P.chamine, (p, cor) => {
    const gomo = Math.max(0, Math.sin((p.y - 1.7) * 34));
    cor.lerpColors(C("#3a2c20"), C("#bfae8e"), clamp(0.35 + gomo * 0.55 + relevo(p.x * 10, p.y * 10, p.z * 10, 2), 0, 1));
    return 0;
  });
  const boca = tingir(ajeitar(new T.LatheGeometry(dentro, 20)), P.boca, (p, cor) => {
    const fundo = clamp(1 - (p.y - 1.7) / 0.6, 0, 1);
    cor.lerpColors(C("#ff8a2a"), C("#5a0408"), 1 - fundo);
    return 0.4 + fundo * 1.6;
  });
  // Espinhos de osso em volta da boca.
  const espinhos = Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * Math.PI * 2, g = new T.ConeGeometry(0.03, 0.16 + (i % 2) * 0.08, 6);
    g.rotateX(0.5).rotateY(-a).translate(Math.sin(a) * 0.17, 0.74, Math.cos(a) * 0.17);
    return tingir(ajeitar(g), P.chamine, (_p, cor) => { cor.set("#d8c9ad"); return 0; });
  });
  const colar = new T.TorusGeometry(0.23, 0.06, 8, 20); colar.rotateX(Math.PI / 2).translate(0, 0.04, 0);
  const anel = tingir(ajeitar(colar), P.chamine, (p, cor) => { cor.lerpColors(C("#3a2a1e"), C("#a8967a"), clamp(0.5 + relevo(p.x * 14, p.y * 14, p.z * 14, 2) * 1.5, 0, 1)); return 0; });
  return [osso, boca, anel, ...espinhos];
}

/** A cortina de filamentos que pende da boca de baixo e se arrasta. aOnda: 0 na raiz, 1 na ponta. */
function filamentos() {
  return Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2 + (i % 3) * 0.13, r = 0.16 + (i % 2) * 0.06;
    const fim = 0.04 + (i % 4) * 0.06, abre = 0.1 + (i % 3) * 0.06;
    const curva = new T.CatmullRomCurve3([
      new T.Vector3(Math.sin(a) * r, 0.6, Math.cos(a) * r),
      new T.Vector3(Math.sin(a) * (r + abre * 0.5), 0.4, Math.cos(a) * (r + abre * 0.5)),
      new T.Vector3(Math.sin(a + 0.15) * (r + abre), 0.22, Math.cos(a + 0.15) * (r + abre)),
      new T.Vector3(Math.sin(a + 0.25) * (r + abre * 1.3), fim, Math.cos(a + 0.25) * (r + abre * 1.3)),
    ]);
    const lados = 6, partes = 12, g = new T.TubeGeometry(curva, partes, 1, lados, false);
    const pos = g.getAttribute("position"), centro = new T.Vector3(), p = new T.Vector3();
    for (let k = 0; k < pos.count; k++) {
      const t = Math.floor(k / (lados + 1)) / partes; curva.getPointAt(t, centro);
      p.fromBufferAttribute(pos, k).sub(centro).multiplyScalar(0.03 * (1 - t) ** 0.8 + 0.005).add(centro); pos.setXYZ(k, p.x, p.y, p.z);
    }
    g.computeVertexNormals();
    return tingir(g, P.filamento, (q, cor) => { const t = clamp((0.6 - q.y) / 0.56, 0, 1); cor.lerpColors(C("#6a0e18"), C("#0e0204"), t); return t > 0.85 ? 0.6 : 0; }, (q) => clamp((0.6 - q.y) / 0.56, 0, 1));
  });
}

/** Um punhado de olhos afundados na barriga, com pálpebras de carne e pupila em fenda. */
function olhos() {
  const lista: [number, number, number][] = [[0.0, 1.12, 0.085], [0.34, 1.24, 0.055], [-0.32, 1.0, 0.06], [0.24, 0.94, 0.04], [-0.2, 1.34, 0.045], [0.5, 1.04, 0.035], [-0.52, 1.22, 0.035]];
  return lista.flatMap(([a, y, r]) => {
    const raio = entre(y, PERFIL);
    const frente = new T.Vector3(Math.sin(a), 0.12, Math.cos(a)).normalize();
    const centro = new T.Vector3(Math.sin(a) * raio, y, Math.cos(a) * raio + curva(y)).addScaledVector(frente, -r * 0.35);
    const lado = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), frente).normalize(), cima = new T.Vector3().crossVectors(frente, lado);
    const g = new T.SphereGeometry(r, 24, 18).translate(centro.x, centro.y, centro.z);
    const d = new T.Vector3();
    const olho = tingir(g, P.olho, (p, cor) => {
      d.copy(p).sub(centro).normalize();
      const encara = d.dot(frente), x = d.dot(lado), yy = d.dot(cima);
      if (encara > 0.55 && Math.abs(x) < 0.09 && Math.abs(yy) < 0.5) { cor.set("#060102"); return 0; }
      if (encara > 0.55) { cor.lerpColors(C("#ffcf5a"), C("#b00c1c"), clamp((0.95 - encara) * 2.5, 0, 1)); return 1.3; }
      cor.set("#c8a090").lerp(C("#5a0a14"), clamp(0.9 - encara, 0, 1) * 0.8);
      return 0;
    });
    const palpebra = new T.TorusGeometry(r * 1.02, r * 0.38, 8, 20);
    palpebra.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), frente)).translate(centro.x, centro.y, centro.z).translate(frente.x * r * 0.35, frente.y * r * 0.35, frente.z * r * 0.35);
    return [olho, tingir(palpebra, P.bolsa, (_p, cor) => { cor.set("#3a0810"); return 0; })];
  });
}

export function esculpirSemeador() {
  return mergeGeometries([bolsa(), ...placas(), ...chamine(), ...filamentos(), ...olhos()]);
}

/** De onde a bolota sai, no corpo parado, antes da animação. */
export const BOCA = BASE_DA_CHAMINE.clone().add(new T.Vector3(0, 0.72, 0).applyAxisAngle(new T.Vector3(1, 0, 0), INCLINA));
