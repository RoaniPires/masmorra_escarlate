import type { Position } from "../componentes/components";
import { intervaloDaHorda } from "../calculo/forca";
import { CHANCE_DE_LONGE, LIMITE, NASCE_LONGE, NASCE_PERTO } from "../calculo/arena";
import { AGUA_VIVA, CORREDOR_NO_DUELO, ESCARAVELHO, SEMEADOR, sortearTipo, type TipoInimigo } from "../calculo/inimigos";
import { criarInimigo } from "../entidades/inimigo";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

const MAXIMO = 120;
const INTERVALO_MINIMO = 0.15;
/** A cada inimigo, a espera fica 1,5% menor. */
const ACELERACAO = 0.985;

/** Faz os inimigos nascerem em volta do jogador, cada vez mais rápido e mais fortes. */
export function sistemaNascerInimigos(world: GameWorld, { dt, random }: Frame): void {
  // No duelo com o chefe ficam os que já estavam e nascem só corredores, num ritmo fixo.
  // Enquanto o Coração da Tormenta bate, vem uma horda, sem quem atira e sem o escaravelho.
  const horda = world.with("stormHeart").size > 0;
  const duelo = world.with("boss").size > 0;
  const player = world.with("player", "position").first?.position ?? { x: 0, z: 0 };

  for (const { spawner } of world.with("spawner")) {
    spawner.timeLeft -= dt;
    if (spawner.timeLeft > 0) continue;

    if (horda) {
      const intervalo = intervaloDaHorda(world.with("player", "weapon").first?.weapon);
      // Num quadro lento cabe mais de um.
      while (spawner.timeLeft <= 0) {
        spawner.timeLeft += intervalo;
        if (world.with("chase").size < MAXIMO) criarInimigo(world, sortearLugar(random, player), tipoDaHorda(world, spawner.spawned, random()), spawner.spawned);
      }
      continue;
    }
    if (duelo) {
      // A dificuldade fica congelada até o chefe cair.
      spawner.timeLeft = CORREDOR_NO_DUELO;
      if (world.with("chase").size < MAXIMO) criarInimigo(world, sortearLugar(random, player), "runner", spawner.spawned);
      continue;
    }

    spawner.interval = Math.max(INTERVALO_MINIMO, spawner.interval * ACELERACAO);
    spawner.timeLeft = spawner.interval;

    if (world.with("chase").size < MAXIMO) {
      const lugar = sortearLugar(random, player);
      criarInimigo(world, lugar, escolherTipo(world, spawner.spawned, random()), spawner.spawned);
    }
    // Conta mesmo com a arena cheia, senão bastaria fugir para o jogo parar de ficar difícil.
    spawner.spawned += 1;
  }
}

/**
 * Sorteia onde o inimigo nasce: quase sempre perto, logo fora da visão, às vezes longe.
 * Se o lugar cair fora da arena, tenta do outro lado do jogador; se ainda cair, encosta na parede.
 */
function sortearLugar(random: () => number, player: Position): Position {
  const faixa = random() < CHANCE_DE_LONGE ? NASCE_LONGE : NASCE_PERTO;
  const angulo = random() * Math.PI * 2;
  const distancia = faixa.de + random() * (faixa.ate - faixa.de);
  const em = (sentido: number): Position => ({
    x: player.x + Math.cos(angulo) * distancia * sentido,
    z: player.z + Math.sin(angulo) * distancia * sentido,
  });
  const dentro = ({ x, z }: Position) => Math.max(Math.abs(x), Math.abs(z)) <= LIMITE;
  const lugar = [em(1), em(-1)].find(dentro) ?? em(-1);
  return { x: Math.min(LIMITE, Math.max(-LIMITE, lugar.x)), z: Math.min(LIMITE, Math.max(-LIMITE, lugar.z)) };
}

/** Na horda, quem seria semeador ou escaravelho vem como comum. */
function tipoDaHorda(world: GameWorld, chamados: number, sorteio: number): TipoInimigo {
  const tipo = escolherTipo(world, chamados, sorteio);
  return tipo === "sower" || tipo === "scarab" ? "common" : tipo;
}

/** Sorteia o tipo; o semeador, a água-viva e o escaravelho só vêm depois da primeira queda do chefe, e nunca passam do máximo. */
function escolherTipo(world: GameWorld, chamados: number, sorteio: number): TipoInimigo {
  const derrotados = world.with("clock").first?.clock.defeated ?? 0;
  const tipo = sortearTipo(chamados, sorteio, derrotados);
  if (tipo === "jellyfish") {
    const grandes = [...world.with("jellyfish")].filter(({ jellyfish }) => jellyfish.size === 0).length;
    return grandes < AGUA_VIVA.maximo ? tipo : "common";
  }
  if (tipo === "scarab") return world.with("scarab").size < ESCARAVELHO.maximo ? tipo : "common";
  if (tipo !== "sower") return tipo;
  const vivos = [...world.with("appearance", "chase")].filter((i) => i.appearance === "sower").length;
  return vivos < SEMEADOR.maximo ? tipo : "common";
}
