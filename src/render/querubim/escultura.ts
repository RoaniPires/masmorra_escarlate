import { BufferAttribute, type BufferGeometry, Color, ConeGeometry, MathUtils, PlaneGeometry, Quaternion, SphereGeometry, TorusGeometry, Vector3 } from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { relevo, ruido } from "../guardiao/ruido";

const { clamp, smoothstep: suave } = MathUtils;

/** Raio da cabeça, em casas. */
const RAIO = 0.32;
/** Ângulo, a partir do alto da cabeça, em que a boca corta a esfera. */
const CORTE = 1.95;
/** Altura da boca: é ali que fica a dobradiça da mandíbula. */
export const BOCA = RAIO * Math.cos(CORTE);

/** Cada peça leva um número, para a placa de vídeo saber como mexê-la. */
const PECA = { cranio: 0, mandibula: 1, garganta: 2, asaEsquerda: 3, asaDireita: 4, asaEsquerdaTras: 5, asaDireitaTras: 6, fita: 7 };

const PEDRA_ESCURA = new Color("#4a433c");
const PEDRA_CLARA = new Color("#ddd3c4");
const RUBRO = new Color("#c41a28");
const OSSO = new Color("#ded0b4");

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

/** A rachadura desce torta da testa. Devolve a distância de um ponto até ela. */
const racha = (d: Vector3) => d.x - (0.1 + 0.06 * Math.sin(d.y * 9) + 0.02 * Math.sin(d.y * 23));

interface Relevo {
  cabelo: number;
  olho: number;
  alto: number;
}

/** O rosto de criança: as formas médias. Os riscos finos ficam no movimento.ts, desenhados ponto a ponto. */
function relevoDoRosto(d: Vector3): Relevo {
  const frente = suave(d.z, 0.1, 0.8);
  const ax = Math.abs(d.x);
  const cabelo = clamp(suave(d.y, 0.38, 0.62) + suave(-d.z, 0.15, 0.6) * suave(d.y, -0.35, 0.15), 0, 1) * (1 - suave(d.z, 0.3, 0.7) * (1 - suave(d.y, 0.5, 0.75)));
  const olho = morro(ax - 0.3, 0.12) * morro(d.y - 0.06, 0.09);
  const nariz = 0.07 * morro(d.x, 0.05) * morro(d.y + 0.04, 0.1) + 0.11 * morro(d.x, 0.06) * morro(d.y + 0.15, 0.055) + 0.035 * morro(ax - 0.05, 0.03) * morro(d.y + 0.19, 0.035);
  const olhos = -0.09 * olho + 0.05 * morro(ax - 0.3, 0.085) * morro(d.y - 0.07, 0.035) - 0.03 * morro(ax - 0.3, 0.09) * morro(d.y + 0.02, 0.03) + 0.06 * morro(ax - 0.27, 0.15) * morro(d.y - 0.2, 0.045);
  const boca = 0.045 * morro(d.x, 0.11) * morro(d.y + 0.315, 0.028) - 0.02 * morro(d.x, 0.02) * morro(d.y + 0.27, 0.035) + 0.045 * morro(d.x, 0.1) * morro(d.y + 0.44, 0.03) - 0.025 * morro(d.x, 0.13) * morro(d.y + 0.5, 0.025);
  const rosto = (0.15 * morro(ax - 0.4, 0.19) * morro(d.y + 0.21, 0.16) + nariz + olhos + boca + 0.09 * morro(d.x, 0.17) * morro(d.y + 0.64, 0.11)) * frente;
  const sulco = -0.06 * morro(racha(d), 0.028) * suave(d.z, -0.3, 0.2);
  return { cabelo, olho, alto: rosto + sulco + 0.035 * cabelo + relevo(d.x * 5, d.y * 5, d.z * 5, 2) * 0.012 };
}

function pintarPedra(d: Vector3, cor: Color, { alto, cabelo, olho }: Relevo): number {
  cor.lerpColors(PEDRA_ESCURA, PEDRA_CLARA, clamp(0.72 + alto * 3 + relevo(d.x * 7, d.y * 7, d.z * 7, 3) * 0.5 - cabelo * 0.15 - olho * 0.3, 0, 1));
  cor.lerp(new Color("#2a1614"), clamp(olho * 0.9, 0, 0.85));
  const veia = (1 - Math.abs(ruido(d.x * 6, d.y * 6, d.z * 6))) ** 18 * morro(racha(d), 0.12);
  const corte = morro(racha(d), 0.026) * suave(d.z, -0.3, 0.2);
  cor.lerp(new Color("#5a0710"), clamp(veia * 0.9, 0, 1)).lerp(new Color("#3a0608"), clamp(corte * 0.8, 0, 1));
  return veia * 0.3;
}

/** Uma fatia da cabeça: o crânio vai até a boca, e a mandíbula, da boca para baixo. */
function esculpirCabeca(inicio: number, tamanho: number, peca: number, aneis: number): BufferGeometry {
  const lisa = new SphereGeometry(1, 40, aneis, 0, Math.PI * 2, inicio, tamanho);
  lisa.deleteAttribute("uv");
  lisa.deleteAttribute("normal");
  const forma = mergeVertices(lisa, 1e-4);
  const pontos = forma.getAttribute("position");
  const d = new Vector3();
  const relevos: Relevo[] = [];
  for (let i = 0; i < pontos.count; i++) {
    d.fromBufferAttribute(pontos, i).normalize();
    const r = relevoDoRosto(d);
    relevos.push(r);
    const raio = RAIO * (1 + r.alto);
    // O pescoço, quebrado onde a cabeça se soltou da estátua.
    const y = Math.max(-0.235 + relevo(d.x * 9, 0, d.z * 9, 2) * 0.035, d.y * raio);
    pontos.setXYZ(i, d.x * raio, y, d.z * raio * 0.96);
  }
  forma.computeVertexNormals();
  return tingir(forma, peca, (p, cor, i) => {
    if (p.y < -0.21) {
      cor.lerpColors(new Color("#3a0508"), RUBRO, clamp(0.6 + relevo(p.x * 20, 0, p.z * 20, 2) * 2, 0, 1));
      return 0.9;
    }
    return pintarPedra(d.copy(p).normalize(), cor, relevos[i] ?? { alto: 0, cabelo: 0, olho: 0 });
  });
}

/** Uma fileira de dentes finos na boca. O rumo é 1 para os de cima e -1 para os de baixo. */
function esculpirDentes(peca: number, rumo: 1 | -1): BufferGeometry[] {
  return Array.from({ length: 15 }, (_, i) => {
    const volta = -1.15 + i * (2.3 / 14);
    const altura = 0.05 + 0.05 * morro(volta, 0.6) + (i % 2) * 0.015;
    const dente = new ConeGeometry(0.012, altura, 4, 1);
    dente.translate(0, (-rumo * altura) / 2, 0).rotateX(rumo * 0.25).translate(0, BOCA + rumo * 0.005, 0.275).rotateY(volta);
    return tingir(dente, peca, (_ponto, cor) => {
      cor.copy(OSSO);
      return 0;
    });
  });
}

/** Cachos de pedra em espiral, espalhados por cima da cabeça. */
function esculpirCachos(): BufferGeometry[] {
  const cachos: BufferGeometry[] = [];
  const quantos = 110;
  const giro = new Quaternion();
  const frente = new Vector3(0, 0, 1);
  for (let i = 0; i < quantos; i++) {
    const y = 1 - (i / (quantos - 1)) * 2;
    const volta = i * 2.39996;
    const d = new Vector3(Math.cos(volta) * Math.sqrt(1 - y * y), y, Math.sin(volta) * Math.sqrt(1 - y * y));
    const r = relevoDoRosto(d);
    if (r.cabelo < 0.6) continue;
    const tamanho = 0.028 + (i % 3) * 0.005;
    const cacho = new TorusGeometry(tamanho, tamanho * 0.55, 4, 7, Math.PI * 1.6);
    cacho.rotateZ(i).applyQuaternion(giro.setFromUnitVectors(frente, d));
    const lugar = d.multiplyScalar(RAIO * (1 + r.alto) - tamanho * 0.05);
    cacho.translate(lugar.x, lugar.y, lugar.z * 0.96);
    cachos.push(
      tingir(cacho, PECA.cranio, (p, cor) => {
        cor.lerpColors(PEDRA_ESCURA, PEDRA_CLARA, clamp(0.55 + (p.length() - RAIO * 1.05) * 6 + relevo(p.x * 20, p.y * 20, p.z * 20, 2), 0, 1));
        return 0;
      }),
    );
  }
  return cachos;
}

/** Asa de inseto: membrana fina com veias escuras. */
function esculpirAsa(peca: number, lado: 1 | -1, comprimento: number, largura: number, sobe: number, recua: number): BufferGeometry {
  const asa = new PlaneGeometry(1, 1, 10, 4);
  const pontos = asa.getAttribute("position");
  const lugares: [number, number][] = [];
  for (let i = 0; i < pontos.count; i++) {
    const u = pontos.getX(i) + 0.5;
    const v = pontos.getY(i) * 2;
    const x = u * comprimento;
    const y = v * largura * 0.5 * Math.sin(Math.PI * Math.min(u, 0.985)) ** 0.6 * (0.8 + 0.4 * u);
    const x1 = x * Math.cos(sobe) - y * Math.sin(sobe);
    const y1 = x * Math.sin(sobe) + y * Math.cos(sobe);
    pontos.setXYZ(i, lado * (0.16 + x1 * Math.cos(recua)), 0.1 + y1, -0.1 - x1 * Math.sin(recua) + v * 0.02);
    lugares.push([u, v]);
  }
  asa.computeVertexNormals();
  return tingir(asa, peca, (_ponto, cor, i) => {
    const [u, v] = lugares[i] ?? [0, 0];
    const veia = Math.max(morro(v - 0.45, 0.07), morro(v + 0.35, 0.07), morro(v, 0.05), morro(u - 0.35, 0.03), morro(u - 0.68, 0.025));
    cor.lerpColors(new Color("#e0b68a"), new Color("#7a5a6e"), clamp(u + Math.abs(v) * 0.3, 0, 1)).lerp(new Color("#2a1008"), veia * 0.85);
    return 0.08 * (1 - u);
  });
}

/** Fita de oração presa ao pescoço, com letras vermelhas. */
function esculpirFita(): BufferGeometry {
  const comprimento = 1.15;
  const fita = new PlaneGeometry(0.085, comprimento, 1, 16);
  const pontos = fita.getAttribute("position");
  for (let i = 0; i < pontos.count; i++) {
    const t = 0.5 - pontos.getY(i) / comprimento;
    const x = pontos.getX(i);
    const rasgo = t > 0.93 ? (Math.abs(x) * 6 - 0.2) * (t - 0.93) * 3 : 0;
    pontos.setXYZ(i, x * (1 - t * 0.25) + Math.sin(t * 4) * 0.03, -0.2 - t * 0.14, -0.14 - t * comprimento + rasgo);
  }
  fita.computeVertexNormals();
  return tingir(fita, PECA.fita, (p, cor) => {
    const t = (-0.14 - p.z) / comprimento;
    const letra = morro(((t * 15) % 1) - 0.5, 0.18) * morro(p.x, 0.02);
    cor.lerpColors(new Color("#d9c8a0"), new Color("#5a3a2a"), clamp(t * 1.2 - 0.1, 0, 1)).lerp(new Color("#7a0c18"), letra * 0.9);
    return letra * 0.25;
  });
}

/** O Querubim em duas peças: o corpo, opaco, e as asas, translúcidas. */
export function esculpirQuerubim(): { corpo: BufferGeometry; asas: BufferGeometry } {
  const garganta = new SphereGeometry(0.255, 14, 8).translate(0, -0.06, 0.01);
  const corpo = mergeGeometries([
    esculpirCabeca(0, CORTE, PECA.cranio, 24),
    esculpirCabeca(CORTE, Math.PI - CORTE, PECA.mandibula, 9),
    tingir(garganta, PECA.garganta, (p, cor) => {
      cor.lerpColors(new Color("#1a0204"), new Color("#7a0812"), clamp(p.z * 3, 0, 1));
      return clamp(p.z * 2, 0, 0.5);
    }),
    ...esculpirCachos(),
    ...esculpirDentes(PECA.cranio, 1),
    ...esculpirDentes(PECA.mandibula, -1),
    esculpirFita(),
  ]);
  const asas = mergeGeometries([
    esculpirAsa(PECA.asaEsquerda, -1, 0.72, 0.24, 0.22, 0.55),
    esculpirAsa(PECA.asaDireita, 1, 0.72, 0.24, 0.22, 0.55),
    esculpirAsa(PECA.asaEsquerdaTras, -1, 0.52, 0.18, -0.18, 0.95),
    esculpirAsa(PECA.asaDireitaTras, 1, 0.52, 0.18, -0.18, 0.95),
  ]);
  return { corpo, asas };
}
