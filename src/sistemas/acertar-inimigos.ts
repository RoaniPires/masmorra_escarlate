import { ADAGA } from "../calculo/adaga";
import { LORDE } from "../calculo/chefe";
import { AGUA_VIVA, CHANCE_DE_CORACAO, ESCARAVELHO, ESPERA_DO_CORACAO, ULTIMO_TAMANHO } from "../calculo/inimigos";
import type { Componentes } from "../componentes/componentes";
import { criarCoracao } from "../entidades/coracao";
import { criarGema } from "../entidades/gema";
import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** Do centro do tiro até a borda, em casas. */
const RAIO_DO_TIRO = 0.25;

/**
 * Gasta o tiro que encostou, fere o inimigo e, se ele morrer, conta o ponto e deixa as gemas.
 * Faltando vida ao jogador, raramente deixa um coração no lugar delas, um por vez no chão.
 */
export function sistemaAcertarInimigos(mundo: Mundo, { sortear }: Quadro): void {
  for (const tiro of mundo.with("tiro", "posicao")) {
    for (const inimigo of mundo.with("persegue", "posicao", "raio")) {
      const x = inimigo.posicao.x - tiro.posicao.x;
      const z = inimigo.posicao.z - tiro.posicao.z;
      if (Math.hypot(x, z) > RAIO_DO_TIRO + inimigo.raio) continue;
      // O tiro devolvido pela pá passa pelos escaravelhos; nos outros, acerta.
      if (tiro.refletido && inimigo.escaravelho) continue;
      if (inimigo.pa && inimigo.escaravelho && pelaFrente(inimigo.escaravelho.rumo, -x, -z)) {
        devolver(mundo, tiro, inimigo.escaravelho.rumo, sortear());
        gastarPa(mundo, inimigo);
        break;
      }

      mundo.remove(tiro);
      // A estrela tira 1; a adaga, um terço. O arredondamento evita que três terços deixem um resto.
      const sobra = inimigo.vida ? Math.round((inimigo.vida.resta - (tiro.adaga ? ADAGA.dano : 1)) * 1e6) / 1e6 : 0;
      if (inimigo.vida && sobra > 0.001) {
        inimigo.vida.resta = sobra;
        if (tiro.adaga) paralisar(mundo, inimigo, sortear);
        avisar(mundo, { tipo: "acerto" }, inimigo.posicao);
        break;
      }
      const { x: gemaX, z: gemaZ } = inimigo.posicao;
      if (podeCair(mundo) && sortear() < CHANCE_DE_CORACAO) {
        criarCoracao(mundo, { x: gemaX, z: gemaZ });
        const relogio = mundo.with("relogio").first?.relogio;
        if (relogio) relogio.ultimoCoracao = relogio.segundos;
      }
      else for (let i = 0; i < (inimigo.recompensa ?? 1); i++) criarGema(mundo, { x: gemaX + i * 0.3, z: gemaZ });
      avisar(mundo, { tipo: "morte", quem: inimigo.aparencia }, inimigo.posicao);
      // O Lorde que cai deixa no lugar o Coração da Tormenta, que segura a luta até ser destruído.
      if (inimigo.lorde && inimigo.chefe) deixarCoracao(mundo, inimigo.posicao, inimigo.chefe.total, inimigo.lorde.volta);
      // A água-viva não some: para e se divide. Sem "persegue", ninguém mais a acerta.
      if (inimigo.aguaViva && inimigo.aguaViva.tamanho < ULTIMO_TAMANHO) {
        mundo.removeComponent(inimigo, "persegue");
        mundo.addComponent(inimigo, "mitose", { resta: AGUA_VIVA.mitose });
      } else mundo.remove(inimigo);
      for (const { placar } of mundo.with("placar")) placar.mortos += 1;
      break;
    }
  }
}

/**
 * A adaga paralisa quem não está paralisado; a paralisia não se renova. No chefe, só num 20 no d20.
 * Paralisado, ele para na hora.
 */
function paralisar(mundo: Mundo, inimigo: Partial<Componentes>, sortear: () => number): void {
  if (inimigo.paralisado) return;
  if (inimigo.chefe && sortear() < 1 - ADAGA.chanceNoChefe) return;
  mundo.addComponent(inimigo, "paralisado", { resta: ADAGA.paralisia });
  if (inimigo.velocidade) {
    inimigo.velocidade.x = 0;
    inimigo.velocidade.z = 0;
  }
}

/** Põe o Coração da Tormenta onde o Lorde caiu. */
function deixarCoracao(mundo: Mundo, { x, z }: { x: number; z: number }, total: number, volta: number): void {
  const resistencia = Math.round(total * LORDE.coracao.fracao);
  mundo.add({
    posicao: { x, z },
    velocidade: { x: 0, z: 0 },
    persegue: 0,
    raio: 1,
    recompensa: 0,
    vida: { resta: resistencia, protecao: 0 },
    chefe: { total: resistencia },
    coracaoTormenta: { resta: LORDE.coracao.dura, total, volta },
    aparencia: "coracaoTormenta",
  });
}

/** Diz se o ponto (relativo ao escaravelho) está do lado para onde ele está virado. */
function pelaFrente(rumo: number, x: number, z: number): boolean {
  return Math.sin(rumo) * x + Math.cos(rumo) * z > 0;
}

/** Espelha o tiro na pá e o desvia um pouco, para qualquer lado. */
function devolver(mundo: Mundo, tiro: Partial<Componentes>, rumo: number, sorteio: number): void {
  const frente = { x: Math.sin(rumo), z: Math.cos(rumo) };
  if (tiro.velocidade) {
    const { x, z } = tiro.velocidade;
    const contra = Math.min(0, x * frente.x + z * frente.z);
    const espelhoX = x - 2 * contra * frente.x;
    const espelhoZ = z - 2 * contra * frente.z;
    const desvio = (sorteio * 2 - 1) * ESCARAVELHO.desvio;
    tiro.velocidade.x = espelhoX * Math.cos(desvio) - espelhoZ * Math.sin(desvio);
    tiro.velocidade.z = espelhoX * Math.sin(desvio) + espelhoZ * Math.cos(desvio);
  }
  mundo.addComponent(tiro, "refletido", true);
  if (tiro.posicao) avisar(mundo, { tipo: "reflexo" }, tiro.posicao);
}

/** Cada tiro devolvido gasta a pá; quando ela quebra, o escaravelho fica lento. */
function gastarPa(mundo: Mundo, inimigo: Partial<Componentes>): void {
  if (!inimigo.pa) return;
  inimigo.pa.resta -= 1;
  if (inimigo.pa.resta > 0) return;
  mundo.removeComponent(inimigo, "pa");
  inimigo.persegue = ESCARAVELHO.ferido;
}

/** Só cai coração se falta vida ao jogador, não há outro no chão e já passou a espera desde o último. */
function podeCair(mundo: Mundo): boolean {
  const vida = mundo.with("jogador", "vida").first?.vida;
  if (vida?.maximo === undefined || vida.resta >= vida.maximo) return false;
  const relogio = mundo.with("relogio").first?.relogio;
  if (relogio?.ultimoCoracao !== undefined && relogio.segundos - relogio.ultimoCoracao < ESPERA_DO_CORACAO) return false;
  return mundo.with("coracao").size === 0;
}
