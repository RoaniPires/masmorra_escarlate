import { congelar, haNevasca } from "../gelo-shader";
import { InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, type Scene, type Texture, Vector3 } from "three";
import type { MundoLeitura } from "../../mundo/mundo";
import { esculpirSinoVivo } from "./escultura";
import { criarMateriais } from "./movimento";

/** Vivos e morrendo, ao mesmo tempo na tela. */
const MAXIMO = 40;
const CLARAO = 0.09;
/** Segundos que a carne leva para se esvaziar e o sino, para se desfazer. */
const MORTE = 2.2;
/** A esta distância do jogador, em casas, ele ergue o sino. */
const PERTO = 2;
const ATAQUE = 0.9;
const DESCANSO = 0.5;
/** O bruto é pesado: vira devagar. */
const VIRADA = 2.5;

interface Sino {
  gelo?: number;
  pausa?: number;
  x: number;
  z: number;
  giro: number;
  sorte: number;
  vida: number;
  clarao: number;
  /** Segundos desde que começou o ataque. */
  ataque: number;
  morte: number;
  andando: boolean;
}

interface Ponto {
  readonly x: number;
  readonly z: number;
}

/** Desenha todos os brutos. Devolve a função que os atualiza a cada quadro. */
export function criarSinos(cena: Scene, ambiente: Texture): (mundo: MundoLeitura, dt: number) => void {
  const relogio = { value: 0 };
  const { corpo, sombra } = criarMateriais(relogio, ambiente);
  const forma = esculpirSinoVivo();
  const estado = new InstancedBufferAttribute(new Float32Array(MAXIMO * 4), 4);
  const clarao = new InstancedBufferAttribute(new Float32Array(MAXIMO), 1);
  forma.setAttribute("aEstado", estado);
  forma.setAttribute("aClarao", clarao);
  const gelo = new InstancedBufferAttribute(new Float32Array(MAXIMO * 2), 2);
  forma.setAttribute("aGelo", gelo);
  const malha = new InstancedMesh(forma, corpo, MAXIMO);
  malha.customDepthMaterial = sombra;
  malha.castShadow = true;
  malha.receiveShadow = true;
  malha.frustumCulled = false;
  malha.count = 0;
  cena.add(malha);

  const vivos = new Map<object, Sino>();
  let morrendo: Sino[] = [];
  const matriz = new Matrix4();
  const lugar = new Vector3();
  const rotacao = new Quaternion();
  const eixo = new Vector3(0, 1, 0);
  const tamanho = new Vector3(1, 1, 1);

  function pintar(i: number, s: Sino): void {
    matriz.compose(lugar.set(s.x, 0, s.z), rotacao.setFromAxisAngle(eixo, s.giro), tamanho);
    malha.setMatrixAt(i, matriz);
    estado.setXYZW(i, s.sorte, Math.min(1, s.ataque / ATAQUE), s.morte, s.andando && s.ataque === 0 && s.morte === 0 ? 1 : 0);
    clarao.setX(i, s.clarao > 0 ? 1 : 0);
    gelo.setXY(i, s.gelo ?? 0, s.pausa ?? 0);
  }

  return (mundo, dt) => {
    relogio.value += dt;
    const [jogador] = mundo.with("jogador", "posicao");
    const sumidos = new Set(vivos.keys());
    let i = 0;

    const gela = haNevasca(mundo);
    for (const entidade of mundo.with("posicao", "velocidade", "vida", "aparencia")) {
      if (entidade.aparencia !== "bruto" || i >= MAXIMO) continue;
      sumidos.delete(entidade);
      const { posicao, velocidade, vida } = entidade;
      let s = vivos.get(entidade);
      if (!s) {
        s = { x: 0, z: 0, giro: 0, sorte: Math.random(), vida: vida.resta, clarao: 0, ataque: 0, morte: 0, andando: false };
        vivos.set(entidade, s);
      }
      s.x = posicao.x;
      s.z = posicao.z;
      s.andando = Math.hypot(velocidade.x, velocidade.z) > 0.1;
      const longe = virar(s, posicao, jogador?.posicao, dt);
      atacar(s, longe < PERTO, dt);
      s.clarao = vida.resta < s.vida ? CLARAO : Math.max(0, s.clarao - dt);
      s.vida = vida.resta;
      congelar(s, gela && entidade.paralisado !== undefined, relogio.value, dt);
      pintar(i, s);
      i += 1;
    }

    // Só cai quem morreu de fato: ao reiniciar a partida, todos somem de uma vez.
    const houveMorte = [...mundo.with("evento")].some(({ evento }) => evento.tipo === "morte" && evento.quem === "bruto");
    for (const entidade of sumidos) {
      const s = vivos.get(entidade);
      vivos.delete(entidade);
      if (s && houveMorte) morrendo.push({ ...s, ataque: 0, clarao: 0 });
      else morrendo = [];
    }
    for (const s of morrendo) s.morte += dt / MORTE;
    morrendo = morrendo.filter((s) => s.morte < 1);
    for (const s of morrendo) {
      if (i >= MAXIMO) break;
      pintar(i, s);
      i += 1;
    }

    malha.count = i;
    malha.instanceMatrix.needsUpdate = true;
    estado.needsUpdate = true;
    clarao.needsUpdate = true;
    gelo.needsUpdate = true;
  };
}

/** Vira o Sino devagar para o jogador e devolve a distância entre os dois. */
function virar(s: Sino, daqui: Ponto, jogador: Ponto | undefined, dt: number): number {
  if (!jogador) return Infinity;
  const x = jogador.x - daqui.x;
  const z = jogador.z - daqui.z;
  const alvo = Math.atan2(x, z);
  s.giro += Math.atan2(Math.sin(alvo - s.giro), Math.cos(alvo - s.giro)) * Math.min(1, dt * VIRADA);
  return Math.hypot(x, z);
}

/** Começa o ataque quando o jogador está perto; um ataque começado sempre termina. */
function atacar(s: Sino, perto: boolean, dt: number): void {
  if (s.ataque === 0 && !perto) return;
  s.ataque += dt;
  if (s.ataque > ATAQUE + DESCANSO) s.ataque = 0;
}
