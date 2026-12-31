import { EMPURRAO } from "../calculo/chefe";
import { ESCARAVELHO } from "../calculo/inimigos";
import type { Position } from "../componentes/components";
import { avisar } from "../entidades/evento";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** A que distância da borda do inimigo o jogador é ferido, em casas. */
const FOLGA = 0.6;
/** Distância, em casas, em que a bala do chefe atinge o jogador. */
const ALCANCE_DA_BALA = 0.6;
const SEGUNDOS_DE_PROTECAO = 1;

/**
 * Tira vida do jogador tocado por um inimigo, por uma bala ou por uma poça e, sem vida, tira o jogador do jogo.
 * Quem encosta no chefe é jogado para trás, mesmo protegido.
 */
export function sistemaFerirJogador(world: GameWorld, { dt }: Frame): void {
  for (const player of world.with("player", "position", "health")) {
    const { health, position } = player;
    health.immunity = Math.max(0, health.immunity - dt);
    if (player.knockback) repelir(world, position, player.knockback);
    const levouBala = gastarBalas(world, position);
    if (health.immunity > 0 || !(levouBala || pisouNumaPoca(world, position) || temInimigoEncostado(world, position))) continue;

    health.remaining -= 1;
    health.immunity = SEGUNDOS_DE_PROTECAO;
    avisar(world, { kind: "hurt" }, position);
    if (health.remaining <= 0) {
      avisar(world, { kind: "gameOver" }, position);
      world.remove(player);
    }
  }
}

/** Se o jogador encostou no chefe ou na pá de um escaravelho, joga-o para longe do centro dele. */
function repelir(world: GameWorld, lugar: Position, empurrao: { x: number; z: number }): void {
  for (const { position, radius, boss, shovel } of world.with("position", "radius")) {
    const forca = boss ? EMPURRAO : shovel ? ESCARAVELHO.empurrao : 0;
    if (forca === 0) continue;
    const x = lugar.x - position.x;
    const z = lugar.z - position.z;
    const distancia = Math.hypot(x, z);
    if (distancia > FOLGA + radius) continue;
    // Bem no centro não há "para longe": joga para baixo na tela.
    empurrao.x = distancia > 0 ? (x / distancia) * forca : 0;
    empurrao.z = distancia > 0 ? (z / distancia) * forca : forca;
    avisar(world, { kind: "knockback" }, lugar);
  }
}

/** Tira do jogo as balas que atingiram o jogador e diz se houve alguma. */
function gastarBalas(world: GameWorld, lugar: Position): boolean {
  let atingiu = false;
  for (const bala of world.with("bullet", "position")) {
    if (Math.hypot(bala.position.x - lugar.x, bala.position.z - lugar.z) > ALCANCE_DA_BALA) continue;
    world.remove(bala);
    atingiu = true;
  }
  return atingiu;
}

/** Diz se o jogador está dentro de alguma poça de matéria vermelha. */
function pisouNumaPoca(world: GameWorld, lugar: Position): boolean {
  for (const { puddle, position } of world.with("puddle", "position")) {
    if (Math.hypot(position.x - lugar.x, position.z - lugar.z) <= puddle.radius) return true;
  }
  return false;
}

function temInimigoEncostado(world: GameWorld, lugar: Position): boolean {
  for (const { position, radius, jellyfish, shovel, paralyzed, boss } of world.with("chase", "position", "radius")) {
    // A água-viva não fere no toque: o perigo dela é o veneno. O escaravelho com a pá só empurra.
    if (jellyfish || shovel) continue;
    // Paralisado ou congelado, o monstro não ataca. O chefe é perigoso sempre.
    if (paralyzed && !boss) continue;
    if (Math.hypot(position.x - lugar.x, position.z - lugar.z) <= FOLGA + radius) return true;
  }
  return false;
}
