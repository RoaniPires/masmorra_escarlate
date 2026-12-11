import { BufferAttribute, type BufferGeometry, CatmullRomCurve3, Color, LatheGeometry, MathUtils, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { relevo, ruido } from "../guardiao/ruido";
import { entre, type Marca } from "../guardiao/tempo";

const { clamp, smoothstep: suave } = MathUtils;

/** Altura da boca do sino, acima do chão. */
export const BASE = 0.3;

/** Cada peça leva um número, para a placa de vídeo saber como mexê-la. */
const PECA = { bronze: 0, alca: 1, carne: 2, olho: 3, lingua: 4, corrente: 5 };

const morro = (distancia: number, largura: number) => Math.exp(-((distancia / largura) ** 2));

/** Dá cor a cada ponto e devolve quanto ele brilha sozinho. */
type Tinta = (ponto: Vector3, cor: Color, indice: number) => number;

function tingir(forma: BufferGeometry, peca: number, tinta: Tinta): BufferGeometry {
  const pontos = forma.getAttribute("position");
  const cores = new Float32Array(pontos.count * 3);
  const dados = new Float32Array(pontos.count * 2);
  const ponto = new Vector3();
  const cor = new Color();
  for (let i = 0; i < pontos.count; i++) {
    const brilho = tinta(ponto.fromBufferAttribute(pontos, i), cor, i);
    cor.toArray(cores, i * 3);
    dados.set([peca, brilho], i * 2);
  }
  forma.setAttribute("color", new BufferAttribute(cores, 3));
  forma.setAttribute("aPeca", new BufferAttribute(dados, 2));
  forma.deleteAttribute("uv");
  return forma;
}

/** Raio do sino em cada altura, da boca ao topo, com as faixas em relevo. */
const PERFIL: Marca[] = [[0, 0.8], [0.06, 0.82], [0.12, 0.75], [0.25, 0.66], [0.45, 0.6], [0.65, 0.56], [0.85, 0.53], [1.02, 0.5], [1.15, 0.45], [1.27, 0.34], [1.35, 0.18], [1.38, 0.001]];
const raioDoSino = (y: number) => entre(y, PERFIL) + 0.018 * (morro(y - 0.16, 0.018) + morro(y - 0.2, 0.018) + morro(y - 0.98, 0.02) + morro(y - 1.14, 0.02));

/** O sino, com parede grossa: sobe por fora e desce por dentro. Amassado, porque caiu da torre. */
function esculpirSino(): BufferGeometry {
  const alturas = 30;
  const perfil: Vector2[] = [];
  for (let i = alturas; i >= 0; i--) {
    const y = (i / alturas) * 1.3;
    perfil.push(new Vector2(Math.max(0.001, raioDoSino(y) - 0.06), y));
  }
  for (let i = 0; i <= alturas; i++) {
    const y = (i / alturas) * 1.38;
    perfil.push(new Vector2(raioDoSino(y), y));
  }
  const liso = new LatheGeometry(perfil, 40);
  liso.deleteAttribute("uv");
  liso.deleteAttribute("normal");
  const sino = mergeVertices(liso, 1e-4);
  const pontos = sino.getAttribute("position");
  const p = new Vector3();
  for (let i = 0; i < pontos.count; i++) {
    p.fromBufferAttribute(pontos, i);
    const volta = Math.atan2(p.x, p.z);
    const amassado = 1 - 0.07 * morro(volta - 0.9, 0.3) * morro(p.y - 0.35, 0.25) + relevo(Math.sin(volta) * 2, p.y * 2, Math.cos(volta) * 2, 2) * 0.03;
    const torto = p.y < 0.05 ? 0.03 * Math.sin(volta) : 0;
    pontos.setXYZ(i, p.x * amassado, p.y + BASE + torto, p.z * amassado);
  }
  sino.computeVertexNormals();

  return tingir(sino, PECA.bronze, (ponto, cor) => {
    const volta = Math.atan2(ponto.x, ponto.z);
    const y = ponto.y - BASE;
    if (Math.hypot(ponto.x, ponto.z) < raioDoSino(y) - 0.03) {
      cor.set("#1a0a08");
      return 0;
    }
    const s = Math.sin(volta);
    const c = Math.cos(volta);
    // A corrosão vermelha da Tormenta sobe da boca.
    const ferrugem = suave(relevo(s * 2.5, y * 2.5, c * 2.5, 4) + (0.75 - y) * 0.35, 0.05, 0.35);
    cor.lerpColors(new Color("#3a2612"), new Color("#8a6232"), clamp(0.4 + relevo(s * 6, y * 6, c * 6, 3) * 1.4, 0, 1));
    cor.lerp(new Color("#2a2a1c"), clamp(morro(y - 0.16, 0.05) + morro(y - 0.98, 0.06), 0, 0.5));
    cor.lerp(new Color("#22040a"), ferrugem * 0.95);
    const veia = (1 - Math.abs(ruido(s * 5, y * 5, c * 5))) ** 26 * ferrugem;
    cor.lerp(new Color("#8a0e1c"), veia * 0.8);
    return veia * 0.35;
  });
}

/** As alças quebradas no topo e um pedaço de corrente arrastando atrás. */
function esculpirAlcas(): BufferGeometry[] {
  const alcas = ([[0, 0, true], [Math.PI / 2, 0.35, false], [Math.PI / 2, -0.35, true]] as const).map(([giro, inclina, inteira]) => {
    const alca = new TorusGeometry(0.17, 0.045, 6, 14, Math.PI * (inteira ? 1 : 0.6));
    alca.rotateY(giro).rotateZ(inclina * 0.3).translate(0, BASE + 1.36, 0);
    return tingir(alca, PECA.alca, (p, cor) => {
      cor.lerpColors(new Color("#3a2410"), new Color("#9a6a34"), clamp(0.5 + relevo(p.x * 12, p.y * 12, p.z * 12, 2) * 1.5, 0, 1));
      return 0;
    });
  });
  const elos = Array.from({ length: 6 }, (_, i) => {
    const elo = new TorusGeometry(0.06, 0.017, 4, 8).scale(1, 1.5, 1);
    if (i % 2) elo.rotateY(Math.PI / 2);
    elo.rotateX(Math.PI / 2 - 0.35).translate(0.12, BASE + 1.2 - i * 0.2, -0.3 - i * 0.14);
    return tingir(elo, PECA.corrente, (_ponto, cor) => {
      cor.set("#4a3a2a");
      return 0;
    });
  });
  return [...alcas, ...elos];
}

/** A massa viva que carrega o sino, saindo pela boca. */
function esculpirCarne(): BufferGeometry {
  const lisa = new SphereGeometry(1, 40, 20);
  lisa.deleteAttribute("uv");
  lisa.deleteAttribute("normal");
  const carne = mergeVertices(lisa, 1e-4);
  const pontos = carne.getAttribute("position");
  const d = new Vector3();
  const dobras: number[] = [];
  for (let i = 0; i < pontos.count; i++) {
    d.fromBufferAttribute(pontos, i).normalize();
    const caroco = relevo(d.x * 2.2, d.y * 2.2, d.z * 2.2, 4);
    const dobra = Math.sin(d.y * 20 + caroco * 8) * 0.02;
    dobras.push(caroco + dobra * 3);
    const r = 1 + caroco * 0.3 + dobra;
    const y = d.y * r;
    const raio = (y > 0 ? 0.68 : 0.9 + 0.06 * Math.sin(Math.atan2(d.x, d.z) * 5)) * r;
    pontos.setXYZ(i, d.x * raio, Math.max(0.02, 0.28 + y * (y > 0 ? 0.55 : 0.3)), d.z * raio);
  }
  carne.computeVertexNormals();
  return tingir(carne, PECA.carne, (p, cor, i) => {
    const veia = (1 - Math.abs(ruido(p.x * 7, p.y * 7, p.z * 7))) ** 12;
    cor.lerpColors(new Color("#120104"), new Color("#6e1420"), clamp(0.5 + (dobras[i] ?? 0) * 1.6, 0, 1)).lerp(new Color("#d0283a"), veia * 0.6);
    return veia * 0.5 + (p.y < 0.06 ? 0.15 : 0);
  });
}

/** Olhos espiando por baixo da boca do sino: [volta, distância, tamanho]. */
const OLHOS = [[0.05, 0.95, 1], [0.38, 0.9, 0.5], [-0.32, 0.92, 0.7], [0.2, 0.86, 0.25], [-0.62, 0.88, 0.35], [0.7, 0.86, 0.8], [-0.12, 0.83, 0.2]] as const;

function esculpirOlhos(): BufferGeometry[] {
  return OLHOS.map(([volta, longe, tamanho]) => {
    const centro = new Vector3(Math.sin(volta) * longe * 0.97, 0.17 + tamanho * 0.05, Math.cos(volta) * longe * 0.97);
    const frente = new Vector3(Math.sin(volta), 0.25, Math.cos(volta)).normalize();
    const olho = new SphereGeometry(0.032 + tamanho * 0.035, 10, 8).rotateX(-0.25).translate(centro.x, centro.y, centro.z);
    const rumo = new Vector3();
    return tingir(olho, PECA.olho, (p, cor) => {
      const encara = rumo.copy(p).sub(centro).normalize().dot(frente);
      if (encara > 0.93) {
        cor.set("#050102");
        return 0;
      }
      if (encara > 0.72) {
        cor.lerpColors(new Color("#ffb02e"), new Color("#a81420"), (0.93 - encara) * 5);
        return 1.2;
      }
      cor.set("#a88a6e").lerp(new Color("#5a0a12"), clamp(1.2 - encara, 0, 1) * 0.8);
      return 0;
    });
  });
}

/** Tiras de carne que se arrastam pelo chão. */
function esculpirLinguas(): BufferGeometry[] {
  return Array.from({ length: 6 }, (_, i) => {
    const volta = (i / 6) * Math.PI * 2 + 0.5;
    const x = Math.sin(volta);
    const z = Math.cos(volta);
    const comprimento = 0.6 + (i % 3) * 0.25;
    const caminho: [number, number][] = [[0.7, 0.25], [0.95, 0.1], [1.2 + comprimento * 0.4, 0.04], [1.25 + comprimento, 0.03]];
    const curva = new CatmullRomCurve3(caminho.map(([r, y]) => new Vector3(x * r + z * 0.05 * r * r, y, z * r - x * 0.05 * r * r)));
    const partes = 14;
    const lados = 6;
    const lingua = new TubeGeometry(curva, partes, 0.09, lados, false);
    const pontos = lingua.getAttribute("position");
    const centro = new Vector3();
    const p = new Vector3();
    for (let k = 0; k < pontos.count; k++) {
      const t = Math.floor(k / (lados + 1)) / partes;
      curva.getPointAt(t, centro);
      p.fromBufferAttribute(pontos, k).sub(centro).multiplyScalar((1 - t) ** 0.7 + 0.08);
      p.y *= 0.55;
      p.add(centro);
      pontos.setXYZ(k, p.x, Math.max(0.01, p.y), p.z);
    }
    lingua.computeVertexNormals();
    return tingir(lingua, PECA.lingua, (ponto, cor) => {
      cor.lerpColors(new Color("#5a0e16"), new Color("#170204"), clamp((Math.hypot(ponto.x, ponto.z) - 0.8) * 0.9, 0, 1));
      return 0;
    });
  });
}

/** O Sino inteiro, numa peça só. */
export function esculpirSinoVivo(): BufferGeometry {
  return mergeGeometries([esculpirSino(), ...esculpirAlcas(), esculpirCarne(), ...esculpirOlhos(), ...esculpirLinguas()]);
}
