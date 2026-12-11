import type { Scene, Texture } from "three";
import { Matrix4, Quaternion, Vector3 } from "three";
import type { MundoLeitura } from "../../mundo/mundo";
import { sorte, type Particulas } from "../disparos/particulas";
import { criarEscaravelhos as montar } from "./escultura";

/** Quantos cabem na tela ao mesmo tempo. */
const MAXIMO = 4;
/** Segundos do empurrão e da pá caindo. */
const EMPURRAO = 0.55;
const QUEDA = 1.4;
const VIRADA = 10;

interface Besouro { giro: number; sorte: number; anda: number; empurra: number; recarga: number; ferido: number; quebra: number; clarao: number; ix: number; iy: number; tinhaPa: boolean }

/** Desenha os escaravelhos. Devolve a função que os atualiza a cada quadro. */
export function criarEscaravelhos(cena: Scene, ambiente: Texture, brilho: Particulas): (mundo: MundoLeitura, dt: number) => void {
  const relogio = { value: 0 };
  const { malhas, estado, escudo } = montar(MAXIMO, relogio, ambiente);
  for (const malha of malhas) {
    malha.count = 0;
    cena.add(malha);
  }
  const vivos = new Map<object, Besouro>();
  const matriz = new Matrix4();
  const lugar = new Vector3();
  const rotacao = new Quaternion();
  const eixo = new Vector3(0, 1, 0);
  const um = new Vector3(1, 1, 1);

  /** Faíscas onde o tiro bate na pá. */
  function faiscas(x: number, z: number, fx: number, fz: number): void {
    brilho.soltar({ x, y: 0.75, z, vida: 0.16, tam: [0.3, 1.2], cor: ["#fff0c0", "#ff3a2a"], alfa: [1, 0], forma: 2 });
    for (let i = 0; i < 6; i++) brilho.soltar({ x, y: 0.75, z, vx: fx * sorte(1, 4) + sorte(-2, 2), vy: sorte(0, 3), vz: fz * sorte(1, 4) + sorte(-2, 2), gravidade: -9, vida: sorte(0.2, 0.4), tam: [0.07, 0.02], cor: ["#ffe08a", "#ff3a2a"], alfa: [1, 0.4] });
  }

  /** Lascas de quitina e sangue quando a pá se parte. */
  function estilhacar(x: number, z: number, fx: number, fz: number): void {
    for (let i = 0; i < 30; i++) {
      const a = Math.atan2(fx, fz) + sorte(-1.2, 1.2), v = sorte(2, 5);
      brilho.soltar({ x: x + fx * 1.3, y: sorte(0.3, 1.1), z: z + fz * 1.3, vx: Math.sin(a) * v, vy: sorte(1, 4), vz: Math.cos(a) * v, gravidade: -14, vida: sorte(0.5, 1), tam: [0.12, 0.04], cor: ["#ff8a4a", "#5a0a10"], alfa: [1, 0.5] });
    }
  }

  return (mundo, dt) => {
    relogio.value += dt;
    const [jogador] = mundo.with("jogador", "posicao");
    const eventos = [...mundo.with("evento", "posicao")];
    const sumidos = new Set(vivos.keys());
    let i = 0;

    for (const entidade of mundo.with("escaravelho", "posicao")) {
      if (i >= MAXIMO) break;
      sumidos.delete(entidade);
      const { escaravelho, posicao, velocidade, pa } = entidade;
      let b = vivos.get(entidade);
      if (!b) {
        b = { giro: escaravelho.rumo, sorte: Math.random(), anda: 0, empurra: -1, recarga: 0, ferido: pa ? 0 : 1, quebra: pa ? 0 : 1, clarao: 0, ix: 0, iy: 0.75, tinhaPa: pa !== undefined };
        vivos.set(entidade, b);
      }
      b.giro += Math.atan2(Math.sin(escaravelho.rumo - b.giro), Math.cos(escaravelho.rumo - b.giro)) * Math.min(1, dt * VIRADA);
      const fx = Math.sin(b.giro), fz = Math.cos(b.giro);
      const mexe = velocidade !== undefined && Math.hypot(velocidade.x, velocidade.z) > 0.3 ? 1 : 0;
      b.anda += (mexe - b.anda) * Math.min(1, dt * 6);

      // O empurrão: anima quando o jogador encosta de frente e é jogado para trás.
      b.recarga -= dt;
      const perto = jogador !== undefined && Math.hypot(jogador.posicao.x - posicao.x, jogador.posicao.z - posicao.z) < 2.4;
      if (pa && perto && b.empurra < 0 && b.recarga <= 0 && eventos.some(({ evento }) => evento.tipo === "repulsa")) b.empurra = 0;
      if (b.empurra >= 0) {
        b.empurra += dt / EMPURRAO;
        if (b.empurra >= 1) {
          b.empurra = -1;
          b.recarga = 0.4;
        }
      }

      // O tiro que bateu na pá: o clarão nasce onde ele bateu.
      for (const { evento, posicao: onde } of eventos) {
        if (evento.tipo !== "reflexo") continue;
        const rx = onde.x - posicao.x, rz = onde.z - posicao.z;
        if (Math.hypot(rx, rz) > 2.5) continue;
        b.clarao = 1;
        b.ix = rx * fz - rz * fx;
        b.iy = 0.75;
        faiscas(onde.x, onde.z, fx, fz);
      }
      b.clarao = Math.max(0, b.clarao - dt * 3);

      // A pá quebrou: cai, e ele fica ferido.
      if (b.tinhaPa && !pa) estilhacar(posicao.x, posicao.z, fx, fz);
      b.tinhaPa = pa !== undefined;
      if (!pa) {
        b.quebra = Math.min(1, b.quebra + dt / QUEDA);
        b.ferido = Math.min(1, b.ferido + dt / 0.8);
      }

      matriz.compose(lugar.set(posicao.x, 0, posicao.z), rotacao.setFromAxisAngle(eixo, b.giro), um);
      for (const malha of malhas) malha.setMatrixAt(i, matriz);
      estado.setXYZW(i, b.sorte, b.anda, Math.max(0, b.empurra), b.ferido);
      escudo.setXYZW(i, b.clarao, b.quebra, b.ix, b.iy);
      i += 1;
    }
    for (const entidade of sumidos) vivos.delete(entidade);

    for (const malha of malhas) {
      malha.count = i;
      malha.instanceMatrix.needsUpdate = true;
    }
    estado.needsUpdate = true;
    escudo.needsUpdate = true;
  };
}

