import {
  BufferAttribute, type BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, type Curve, MathUtils, Quaternion,
  SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { criarSorteio, relevo, ruido } from "./ruido";
import { anotar, QUANTOS } from "./tentaculos";

const { smoothstep: suave, clamp } = MathUtils;

const SANGUE = new Color("#1d0509");
const CARNE = new Color("#7a1a26");
const FERIDA = new Color("#c9594f");
const OSSO_VELHO = new Color("#2a1610");
const OSSO = new Color("#e8d3ac");
const VENTOSA = new Color("#d98a78");

/** Dá uma cor a cada ponto da peça. */
function pintar(peca: BufferGeometry, escolher: (ponto: Vector3, cor: Color, indice: number) => void): BufferGeometry {
  const pontos = peca.getAttribute("position");
  const cores = new Float32Array(pontos.count * 3);
  const ponto = new Vector3();
  const cor = new Color();
  for (let i = 0; i < pontos.count; i++) {
    escolher(ponto.fromBufferAttribute(pontos, i), cor, i);
    cor.toArray(cores, i * 3);
  }
  peca.setAttribute("color", new BufferAttribute(cores, 3));
  return peca;
}

/** O globo, com a frente um pouco saltada. A pupila fica virada para +z. */
export function esculpirGlobo(): BufferGeometry {
  const globo = new SphereGeometry(1, 56, 40);
  const pontos = globo.getAttribute("position");
  const ponto = new Vector3();
  for (let i = 0; i < pontos.count; i++) {
    ponto.fromBufferAttribute(pontos, i);
    const longe = Math.acos(clamp(ponto.y, -1, 1));
    ponto.multiplyScalar(1 + 0.07 * (1 - suave(longe, 0.3, 0.7)));
    pontos.setXYZ(i, ponto.x, ponto.y, ponto.z);
  }
  globo.rotateX(Math.PI / 2);
  globo.computeVertexNormals();
  return globo;
}

/** Meia esfera de carne amassada, com rugas e verrugas. O lado é 1 para a de cima e -1 para a de baixo. */
export function esculpirPalpebra(lado: 1 | -1): BufferGeometry {
  const lisa = new SphereGeometry(1.1, 110, 50, 0, Math.PI * 2, 0, Math.PI / 2);
  // Sem isto, a emenda da esfera apareceria como uma costura.
  lisa.deleteAttribute("uv");
  lisa.deleteAttribute("normal");
  const peca = mergeVertices(lisa, 1e-4);

  const pontos = peca.getAttribute("position");
  const altos: number[] = [];
  const d = new Vector3();
  for (let i = 0; i < pontos.count; i++) {
    d.fromBufferAttribute(pontos, i).normalize();
    const y = d.y * lado;
    const frente = suave(d.z, 0.1, 0.9);
    const massa = relevo(d.x * 2.4, y * 2.4, d.z * 2.4);
    const faixa = frente * suave(d.y, 0.03, 0.2) * (1 - suave(d.y, 0.5, 0.95));
    const ruga = Math.sin(d.y * 34 + relevo(d.x * 3, y * 3, d.z * 3) * 7) * faixa;
    const verruga = Math.max(0, ruido(d.x * 8, y * 8, d.z * 8) - 0.28) * (1 - frente * 0.7);
    const beirada = Math.exp(-((d.y / 0.07) ** 2)) * 0.1;
    altos.push(massa * 1.3 + ruga * 0.35 + verruga * 1.5);
    const raio = 1.12 + massa * 0.18 + ruga * 0.024 + verruga * 0.45 + beirada;
    pontos.setXYZ(i, d.x * raio, d.y * raio, d.z * raio);
  }
  // O fundo das dobras fica escuro, e o alto, claro.
  pintar(peca, (_ponto, cor, i) => {
    const t = clamp(0.5 + (altos[i] ?? 0), 0, 1);
    if (t < 0.5) cor.lerpColors(SANGUE, CARNE, t * 2);
    else cor.lerpColors(CARNE, FERIDA, t * 2 - 1);
  });
  peca.computeVertexNormals();
  if (lado < 0) peca.rotateZ(Math.PI);
  return peca;
}

interface Tubo {
  partes: number;
  lados: number;
  raio: number;
  /** Grossura em cada altura, de 0 (base) a 1 (ponta). */
  grossura: (t: number) => number;
  colorir: (cor: Color, t: number, irregular: number) => void;
}

/** Tubo que afina até a ponta: serve para chifre e para tentáculo. */
function esculpirTubo(curva: Curve<Vector3>, { partes, lados, raio, grossura, colorir }: Tubo): BufferGeometry {
  const peca = new TubeGeometry(curva, partes, raio, lados, false);
  const pontos = peca.getAttribute("position");
  const centro = new Vector3();
  const p = new Vector3();
  const anel = lados + 1;
  const irregular = (i: number): number => {
    const volta = ((i % anel) / lados) * Math.PI * 2;
    return relevo(Math.cos(volta) * 1.5 + centro.x * 3, centro.y * 5, Math.sin(volta) * 1.5 + centro.z * 3, 3);
  };
  const altos: number[] = [];
  for (let i = 0; i < pontos.count; i++) {
    const t = Math.floor(i / anel) / partes;
    curva.getPointAt(t, centro);
    const alto = irregular(i);
    altos.push(alto);
    p.fromBufferAttribute(pontos, i).sub(centro).multiplyScalar(grossura(t) * (1 + alto * 0.25)).add(centro);
    pontos.setXYZ(i, p.x, p.y, p.z);
  }
  pintar(peca, (_ponto, cor, i) => colorir(cor, Math.floor(i / anel) / partes, altos[i] ?? 0));
  peca.computeVertexNormals();
  return peca;
}

/** Coroa de nove chifres. */
export function esculpirChifres(): BufferGeometry {
  const pecas: BufferGeometry[] = [];
  for (let i = -4; i <= 4; i++) {
    const volta = i * 0.34;
    const tamanho = 1.15 - Math.abs(i) * 0.12;
    const direcao = new Vector3(Math.sin(volta), Math.cos(volta), -0.45).normalize();
    const base = direcao.clone().multiplyScalar(0.98);
    const meio = direcao.clone().multiplyScalar(1.1 + tamanho * 0.55).add(new Vector3(0, 0, -0.28));
    const ponta = direcao.clone().multiplyScalar(1.1 + tamanho * 0.9).add(new Vector3(Math.sin(volta) * 0.1, 0.16, 0.34));
    pecas.push(
      esculpirTubo(new CatmullRomCurve3([base, meio, ponta]), {
        partes: 30,
        lados: 9,
        raio: 0.17,
        grossura: (t) => (1 - t) ** 0.75 * (1 + 0.09 * Math.sin(t * 60)) + 0.01,
        colorir: (cor, t, alto) => cor.lerpColors(OSSO_VELHO, OSSO, clamp(t * 1.25 + alto * 0.7, 0, 1)),
      }),
    );
  }
  return mergeGeometries(pecas);
}

/** Espinhos de osso na beirada da pálpebra. */
export function esculpirCilios(lado: 1 | -1): BufferGeometry {
  const pecas: BufferGeometry[] = [];
  for (let i = -7; i <= 7; i++) {
    const volta = i * 0.17;
    const fora = new Vector3(Math.sin(volta), -0.35 * lado, Math.cos(volta)).normalize();
    const espinho = new ConeGeometry(0.05, 0.3 + 0.1 * Math.cos(volta * 1.4), 6, 3);
    espinho.translate(0, 0.14, 0);
    espinho.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), fora));
    espinho.translate(Math.sin(volta) * 1.2, 0.05 * lado, Math.cos(volta) * 1.2);
    pecas.push(
      pintar(espinho, (p, cor) => cor.lerpColors(OSSO_VELHO, OSSO, clamp((Math.hypot(p.x, p.z) - 1.15) * 4, 0, 1))),
    );
  }
  return mergeGeometries(pecas);
}

/** Dez tentáculos que descem e se abrem pelo chão, com ventosas. */
export function esculpirTentaculos(): BufferGeometry {
  const sortear = criarSorteio(7);
  const pecas: BufferGeometry[] = [];
  for (let i = 0; i < QUANTOS; i++) {
    const volta = (i / QUANTOS) * Math.PI * 2 + 0.2;
    const x = Math.cos(volta);
    const z = Math.sin(volta);
    const aberto = 1.3 + sortear() * 0.8;
    const saida = i % 2 ? 0.6 : 0.4;
    const caminho: [longe: number, altura: number][] = [
      [saida, -0.7],
      [saida + 0.35, -1],
      [saida + 0.4, -1.4],
      [saida + 0.4 + aberto * 0.5, -1.6],
      [saida + 0.4 + aberto, -1.5 + sortear() * 0.4],
    ];
    const curva = new CatmullRomCurve3(caminho.map(([longe, altura]) => new Vector3(x * longe, altura, z * longe)));
    const raio = 0.17 + sortear() * 0.05;
    const grossura = (t: number) => (1 - t) ** 0.8 + 0.03;
    const partes = 36;
    const lados = 9;
    const braco = esculpirTubo(curva, {
      partes,
      lados,
      raio,
      grossura,
      colorir: (cor, t, alto) => cor.lerpColors(CARNE, SANGUE, clamp(t * 0.8 - alto, 0, 1)),
    });
    anotar(braco, i, volta, curva, (ponto) => Math.floor(ponto / (lados + 1)) / partes);
    const ventosas = esculpirVentosas(curva, new Vector3(-x, 0, -z), (t) => grossura(t) * raio);
    for (const { peca, t } of ventosas) anotar(peca, i, volta, curva, () => t);
    pecas.push(braco, ...ventosas.map(({ peca }) => peca));
  }
  return mergeGeometries(pecas);
}

function esculpirVentosas(curva: Curve<Vector3>, dentro: Vector3, raioEm: (t: number) => number) {
  const giro = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), dentro);
  return Array.from({ length: 8 }, (_, i) => {
    const t = 0.2 + i * 0.08;
    const raio = raioEm(t);
    const lugar = curva.getPointAt(t).addScaledVector(dentro, raio * 0.95);
    const ventosa = new TorusGeometry(raio * 0.42, raio * 0.2, 5, 8);
    ventosa.applyQuaternion(giro).translate(lugar.x, lugar.y, lugar.z);
    return { peca: pintar(ventosa, (_ponto, cor) => cor.copy(VENTOSA)), t };
  });
}
