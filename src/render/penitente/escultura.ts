import {
  BufferAttribute, type BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, MathUtils,
  PlaneGeometry, Quaternion, RingGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { criarSorteio, relevo, ruido } from "../guardiao/ruido";
import { entre, type Marca } from "../guardiao/tempo";

const { clamp, lerp } = MathUtils;

/** O Penitente é mais alto do que largo. O movimento.ts desfaz e refaz esta medida. */
export const ALONGAR = 1.16;

/** Cada peça leva um número, para a placa de vídeo saber como mexê-la. */
const PECA = {
  manto: 0, capuz: 1, mascaraEsquerda: 2, mascaraDireita: 3, bracoGrande: 4, olho: 5, aureola: 6, bracoFino: 7,
  capa: 8, estola: 9, ombro: 10, risco1: 11, risco2: 12, risco3: 13,
};

const PANO_ESCURO = new Color("#0a0407");
const PANO_CLARO = new Color("#380b14");
const PODRE = new Color("#b3182c");
const LOUCA = new Color("#cdbba6");
const LOUCA_SUJA = new Color("#7d6658");
const CASCA = new Color("#120709");
const CASCA_CLARA = new Color("#5a1420");
const OSSO = new Color("#e2cfae");
const SANGUE = new Color("#7a0c18");
const ORBITA = new Color("#14040a");
const BEIRA = new Color("#6b4a24");
const IRIS = new Color("#ffb02e");
const IRIS_FORA = new Color("#a81420");
const CIMA = new Vector3(0, 1, 0);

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

/** Move cada ponto da forma, sem deixar costura na emenda. */
function esculpir(lisa: BufferGeometry, mover: (ponto: Vector3) => void): BufferGeometry {
  lisa.deleteAttribute("uv");
  lisa.deleteAttribute("normal");
  const forma = mergeVertices(lisa, 1e-4);
  const pontos = forma.getAttribute("position");
  const ponto = new Vector3();
  for (let i = 0; i < pontos.count; i++) {
    mover(ponto.fromBufferAttribute(pontos, i));
    pontos.setXYZ(i, ponto.x, ponto.y, ponto.z);
  }
  forma.computeVertexNormals();
  return forma;
}

/** Morro arredondado: 1 no centro e 0 longe. */
const morro = (distancia: number, largura: number) => Math.exp(-((distancia / largura) ** 2));

interface Pano {
  peca: number;
  voltas: number;
  alturas: number;
  /** Raio em cada altura, de 0 (barra) a 1 (gola). */
  perfil: Marca[];
  base: number;
  topo: number;
  cauda: number;
}

/** Um cilindro que vira roupa, com pregas fundas e barra em farrapos. */
function costurar({ peca, voltas, alturas, perfil, base, topo, cauda }: Pano): BufferGeometry {
  const pregas: { altura: number; prega: number; volta: number }[] = [];
  const forma = esculpir(new CylinderGeometry(1, 1, 1, voltas, alturas, true), (p) => {
    const altura = p.y + 0.5;
    const volta = Math.atan2(p.x, p.z);
    const s = Math.sin(volta);
    const c = Math.cos(volta);
    const baixo = (1 - altura) ** 1.6;
    const tras = (1 - c) / 2;
    const prega = Math.sin(volta * 9 + ruido(s * 2, altura * 2, c * 2) * 4);
    const dente = Math.abs(Math.sin(volta * 6.5 + ruido(s * 3, 1, c * 3) * 3)) * 0.75;
    const rasgo = (dente + (ruido(s * 5, 4, c * 5) + 0.5) * 0.6) * 0.62;
    const y = lerp(base, topo, altura) + rasgo * (1 - altura) ** 3 - tras * cauda * 0.15 * baixo;
    const irregular = 1 + prega * (0.05 + 0.11 * baixo) + relevo(s * 3, y * 3, c * 3, 2) * 0.12;
    const raio = entre(altura, perfil) * irregular + tras * cauda * baixo;
    pregas.push({ altura, prega, volta });
    p.set(s * raio, y, c * raio * 0.86);
  });

  return tingir(forma, peca, (p, cor, i) => {
    const { altura, prega, volta } = pregas[i] ?? { altura: 1, prega: 0, volta: 0 };
    cor.lerpColors(PANO_ESCURO, PANO_CLARO, clamp(0.42 + prega * 0.4 + relevo(p.x * 5, p.y * 5, p.z * 5, 2) * 0.6, 0, 1));
    cor.multiplyScalar(0.55 + 0.45 * clamp(prega * 0.5 + 0.5, 0, 1));
    if (peca === PECA.capa) {
      cor.multiplyScalar(0.8 + altura * 0.5);
      return 0;
    }
    cor.multiplyScalar(1 - 0.55 * clamp((p.y - 0.55) * 1.6, 0, 1)); // a sombra da capa
    // A corrupção sobe pela barra como veias.
    const veia = (1 - Math.abs(ruido(Math.sin(volta) * 4, p.y * 4, Math.cos(volta) * 4))) ** 16 * clamp(1 - altura * 2.2, 0, 1);
    cor.lerp(PODRE, clamp(veia * 0.9, 0, 0.85));
    return veia * 0.75;
  });
}

/** Casca aberta na frente, com a ponta caída para trás. */
function esculpirCapuz(): BufferGeometry {
  const abertura = 0.74;
  const beirada = (p: Vector3) => morro(Math.abs(Math.atan2(p.x, p.z)) - abertura, 0.16);
  const lisa = new SphereGeometry(1, 20, 11, Math.PI / 2 + abertura, Math.PI * 2 - abertura * 2, 0, Math.PI * 0.82);
  const capuz = esculpir(lisa, (p) => {
    const alto = Math.max(0, p.y);
    const beira = beirada(p);
    const largo = 1 + relevo(p.x * 2.5, p.y * 2.5, p.z * 2.5, 3) * 0.16 + beira * 0.09;
    p.set(
      p.x * 0.33 * largo,
      1.74 + p.y * 0.42 * largo + alto ** 3 * 0.18,
      p.z * 0.34 * largo - alto ** 2.2 * 0.32 + 0.02 + beira * 0.05,
    );
  });
  return tingir(capuz, PECA.capuz, (p, cor) => {
    cor.lerpColors(PANO_ESCURO, PANO_CLARO, clamp(0.45 + relevo(p.x * 6, p.y * 6, p.z * 6, 3) * 1.5, 0, 1));
    cor.lerp(BEIRA, beirada(p) * 0.5);
    return 0;
  });
}

/** O olho do Guardião, escondido atrás da máscara. */
function esculpirOlho(): BufferGeometry {
  const olho = new SphereGeometry(0.17, 16, 10);
  olho.rotateX(Math.PI / 2);
  olho.scale(0.95, 1.25, 0.8);
  olho.translate(0, 1.75, 0.15);
  return tingir(olho, PECA.olho, (p, cor) => {
    const x = p.x / 0.16;
    const y = (p.y - 1.75) / 0.21;
    const longe = Math.hypot(x, y * 1.25);
    if ((x / 0.16) ** 2 + (y / 0.62) ** 2 < 1) {
      cor.set("#050102");
      return 0;
    }
    if (longe > 0.72) {
      cor.set("#5a0f16");
      return 0;
    }
    cor.lerpColors(IRIS, IRIS_FORA, clamp(longe * 1.35, 0, 1)).multiplyScalar(0.75 + 0.4 * Math.sin(Math.atan2(y, x) * 22));
    return 0.55 * (1 - longe);
  });
}

/** Metade de um rosto de porcelana, quebrado no meio, com dentes escondidos na rachadura. */
function esculpirMascara(lado: 1 | -1): BufferGeometry[] {
  const peca = lado < 0 ? PECA.mascaraEsquerda : PECA.mascaraDireita;
  const rosto = esculpir(new PlaneGeometry(1, 2, 6, 12), (p) => {
    const y = p.y;
    const corte = 0.014 + 0.03 * Math.abs(((y * 3.5 + 10) % 1) - 0.5) * 2;
    const queixo = y < 0 ? 1 - 0.34 * y * y : 1;
    const meia = 0.25 * Math.sqrt(Math.max(0.002, 1 - Math.abs(y) ** 2.4)) * queixo;
    const x = lerp(Math.min(corte, meia * 0.7), meia, p.x + 0.5);
    const nariz = 0.055 * morro(x, 0.045) * morro(y - 0.02, 0.22);
    const orbita = -0.05 * morro(x - 0.115, 0.062) * morro(y - 0.2, 0.1);
    const maca = 0.026 * morro(x - 0.16, 0.07) * morro(y + 0.1, 0.16);
    const curva = Math.sqrt(Math.max(0, 1 - (x / 0.27) ** 2)) * Math.sqrt(Math.max(0, 1 - y * y * 0.85));
    p.set(x * lado, 1.75 + y * 0.36, 0.15 + 0.17 * curva + nariz + orbita + maca);
  });
  tingir(rosto, peca, (p, cor) => {
    const x = Math.abs(p.x);
    const y = (p.y - 1.75) / 0.36;
    cor.lerpColors(LOUCA, LOUCA_SUJA, clamp((x / 0.26) ** 3 * 0.8 + Math.max(0, -y - 0.3) * 0.3, 0, 1));
    cor.lerp(ORBITA, clamp(morro(x - 0.115, 0.055) * morro(y - 0.2, 0.1) * 1.5, 0, 1));
    const choro = y < 0.18 && y > -0.62 ? morro(x - 0.112, 0.014) : 0;
    const boca = morro(x, 0.075) * morro(y + 0.525, 0.022);
    cor.lerp(SANGUE, clamp(choro * 0.95 + boca * 0.9 + morro(x, 0.032) * 0.8, 0, 1));
    return morro(y - 0.2, 0.035) * morro(x - 0.115, 0.018) * 2.2 + morro(x, 0.018) * 0.2;
  });

  const dentes = Array.from({ length: 6 }, (_, i) => {
    const y = -0.55 + i * 0.21 + (lado > 0 ? 0.1 : 0);
    const dente = new ConeGeometry(0.02, 0.15 - Math.abs(y) * 0.06, 4, 1);
    dente.rotateZ((lado * Math.PI) / 2).rotateY(lado * -0.25).translate(lado * 0.075, 1.75 + y * 0.36, 0.25);
    return pintarDeOsso(dente, peca);
  });
  return [rosto, ...dentes];
}

function pintarDeOsso(forma: BufferGeometry, peca: number): BufferGeometry {
  return tingir(forma, peca, (_ponto, cor) => {
    cor.copy(OSSO);
    return 0;
  });
}

const GROSSURA: Marca[] = [[0, 0.8], [0.24, 0.5], [0.31, 1.25], [0.37, 1.2], [0.45, 0.55], [0.6, 1.2], [0.72, 1], [1, 0.03]];

/** Braço de inseto, dobrado como o de um louva-a-deus e terminado em lâmina com farpas. */
function esculpirBraco(peca: number, caminho: [number, number, number][], raio: number): BufferGeometry[] {
  const partes = 14;
  const lados = 5;
  const curva = new CatmullRomCurve3(caminho.map(([x, y, z]) => new Vector3(x, y, z)), false, "catmullrom", 0.35);
  const braco = new TubeGeometry(curva, partes, raio, lados, false);
  const pontos = braco.getAttribute("position");
  const alturaDe = (i: number) => Math.floor(i / (lados + 1)) / partes;
  const centro = new Vector3();
  const p = new Vector3();
  for (let i = 0; i < pontos.count; i++) {
    const t = alturaDe(i);
    curva.getPointAt(t, centro);
    p.fromBufferAttribute(pontos, i).sub(centro).multiplyScalar(entre(t, GROSSURA)).add(centro);
    pontos.setXYZ(i, p.x, p.y, p.z);
  }
  braco.computeVertexNormals();
  tingir(braco, peca, (_ponto, cor, i) => {
    const t = alturaDe(i);
    cor.lerpColors(CASCA, CASCA_CLARA, clamp(t * 1.1 - 0.15 + Math.sin(t * 60) * 0.15, 0, 1));
    if (t > 0.72) cor.lerp(OSSO, (t - 0.72) * 2.8);
    return t > 0.34 && t < 0.4 ? 0.25 : 0;
  });

  const farpas = [0.52, 0.65, 0.78].map((t) => {
    const lugar = curva.getPointAt(t);
    const rumo = curva.getTangentAt(t);
    const fora = new Vector3(0, -rumo.z, rumo.y).normalize().addScaledVector(rumo, 0.7).normalize();
    const farpa = new ConeGeometry(raio * 0.35, raio * 1.7, 4, 1).translate(0, raio * 1.2, 0);
    farpa.applyQuaternion(new Quaternion().setFromUnitVectors(CIMA, fora)).translate(lugar.x, lugar.y, lugar.z);
    return pintarDeOsso(farpa, peca);
  });
  return [braco, ...farpas];
}

/** Faixa de sacerdote pendurada no peito, com barra dourada. */
function esculpirEstola(lado: 1 | -1, comprimento: number): BufferGeometry {
  const estola = new PlaneGeometry(0.13, comprimento, 4, 6);
  const pontos = estola.getAttribute("position");
  for (let i = 0; i < pontos.count; i++) {
    const t = 0.5 - pontos.getY(i) / comprimento;
    const x = lado * 0.115 + pontos.getX(i) + lado * t * 0.05;
    pontos.setXYZ(i, x, 1.46 - t * comprimento, 0.27 + 0.2 * Math.min(1, t * 2.2) + t * 0.05);
  }
  estola.computeVertexNormals();
  return tingir(estola, PECA.estola, (p, cor) => {
    const x = p.x - lado * 0.115 - ((lado * (1.46 - p.y)) / comprimento) * 0.05;
    cor.set(Math.abs(x) > 0.05 ? "#b8863f" : "#8f1424");
    return 0;
  });
}

/** Casca crescendo por cima de um dos ombros. */
function esculpirOmbro(sortear: () => number): BufferGeometry[] {
  return Array.from({ length: 4 }, () => {
    const altura = 0.16 + sortear() * 0.22;
    const ponta = new ConeGeometry(0.06 + sortear() * 0.03, altura, 4, 1).translate(0, altura / 2, 0);
    ponta.rotateX(-0.5 + sortear() * 0.7).rotateZ(0.35 + sortear() * 0.75);
    ponta.translate(-0.2 - sortear() * 0.14, 1.4 + sortear() * 0.06, -0.14 + sortear() * 0.28);
    return tingir(ponta, PECA.ombro, (p, cor) => {
      cor.lerpColors(CASCA, CASCA_CLARA, clamp((p.y - 1.42) * 3, 0, 1));
      return 0;
    });
  });
}

/** Espinhos soltos no ar, em volta da cabeça. Falta um pedaço. */
function esculpirAureola(sortear: () => number): BufferGeometry[] {
  return [0, 1, 2, 3, 4, 5, 8].flatMap((i) => {
    const volta = (i / 9) * Math.PI * 2 + 0.3;
    const altura = 0.2 + sortear() * 0.24;
    const espinho = new ConeGeometry(0.052, altura, 3, 1);
    espinho.rotateZ(-0.35).translate(0, 0.46 + altura / 2, 0).rotateZ(-volta).translate(0, 1.84, -0.26);
    const arco = new TorusGeometry(0.47, 0.028, 3, 3, 0.6);
    arco.rotateZ(Math.PI / 2 - volta - 0.3).translate(0, 1.84, -0.26);
    return [espinho, arco].map((forma) =>
      tingir(forma, PECA.aureola, (p, cor) => {
        const longe = Math.hypot(p.x, p.y - 1.84);
        cor.lerpColors(CASCA_CLARA, CASCA, clamp((longe - 0.45) * 3, 0, 1));
        return clamp(1 - Math.abs(longe - 0.44) * 45, 0, 1) * 1.1;
      }),
    );
  });
}

/** Rastro vermelho que a garra deixa no ar. */
function esculpirRisco(peca: number, giro: number): BufferGeometry {
  const risco = new RingGeometry(0.5, 1, 16, 1, 0, 2.5);
  const pontos = risco.getAttribute("position");
  for (let i = 0; i < pontos.count; i++) {
    const volta = Math.atan2(pontos.getY(i), pontos.getX(i));
    const dentro = Math.hypot(pontos.getX(i), pontos.getY(i)) < 0.75;
    const raio = dentro ? 1.12 - 0.17 * Math.sin(clamp(volta / 2.5, 0, 1) * Math.PI) : 1.14;
    pontos.setXYZ(i, Math.cos(volta) * raio, Math.sin(volta) * raio, 0);
  }
  risco.rotateZ(Math.PI / 2 - 1.25).rotateX(Math.PI / 2).rotateZ(giro).translate(0, 1, 0.1);
  return tingir(risco, peca, (_ponto, cor) => {
    cor.set("#300204");
    return 2;
  });
}

/** O Penitente inteiro, numa peça só. */
export function esculpirPenitente(): BufferGeometry {
  const sortear = criarSorteio(5);
  const inteiro = mergeGeometries([
    costurar({
      peca: PECA.manto, voltas: 44, alturas: 8, base: 0.02, topo: 1.56, cauda: 0.42,
      perfil: [[0, 0.44], [0.25, 0.4], [0.55, 0.32], [0.75, 0.28], [0.9, 0.31], [1, 0.14]],
    }),
    costurar({
      peca: PECA.capa, voltas: 34, alturas: 4, base: 0.62, topo: 1.58, cauda: 0.2,
      perfil: [[0, 0.46], [0.45, 0.43], [0.8, 0.35], [1, 0.17]],
    }),
    esculpirCapuz(),
    esculpirOlho(),
    ...esculpirMascara(-1),
    ...esculpirMascara(1),
    esculpirEstola(-1, 0.98),
    esculpirEstola(1, 0.74),
    // Três braços: um grande de um lado e dois finos do outro.
    ...esculpirBraco(PECA.bracoGrande, [[-0.2, 1.36, 0.08], [-0.6, 1.66, -0.02], [-0.84, 1.2, 0.3], [-0.76, 0.8, 0.66], [-0.46, 0.46, 1.05]], 0.085),
    ...esculpirBraco(PECA.bracoFino, [[0.2, 1.36, 0.08], [0.55, 1.5, 0.1], [0.68, 1.12, 0.38], [0.52, 0.92, 0.76]], 0.052),
    ...esculpirBraco(PECA.bracoFino, [[0.18, 1.2, 0.1], [0.5, 1.14, 0.16], [0.6, 0.8, 0.38], [0.4, 0.58, 0.66]], 0.044),
    ...esculpirOmbro(sortear),
    ...esculpirAureola(sortear),
    esculpirRisco(PECA.risco1, 0.5),
    esculpirRisco(PECA.risco2, -0.55),
    esculpirRisco(PECA.risco3, 0),
  ]);
  return inteiro.scale(1, ALONGAR, 1);
}
