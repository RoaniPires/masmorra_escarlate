import { ADAGA } from "../calculo/adaga";
import { ESCARAVELHO } from "../calculo/inimigos";
import type { Components, Position } from "../componentes/components";
import { avisar } from "../entidades/evento";
import { ferirInimigo } from "../entidades/ferida";
import { criarTiro } from "../entidades/tiro";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** Do centro do tiro até a borda, em casas. */
const RAIO_DO_TIRO = 0.25;
/** Até quantas casas do inimigo acertado o tiro ricocheteia. */
const ALCANCE_DO_SALTO = 6;

/**
 * Gasta o tiro que encostou e fere o inimigo; a morte e o que ela deixa ficam em ferirInimigo.
 */
export function sistemaAcertarInimigos(world: GameWorld, { random }: Frame): void {
  for (const tiro of world.with("shot", "position")) {
    for (const inimigo of world.with("chase", "position", "radius")) {
      if (tiro.bounce?.wounded.includes(inimigo)) continue;
      const x = inimigo.position.x - tiro.position.x;
      const z = inimigo.position.z - tiro.position.z;
      if (Math.hypot(x, z) > RAIO_DO_TIRO + inimigo.radius) continue;
      // O tiro devolvido pela pá passa pelos escaravelhos; nos outros, acerta.
      if (tiro.reflected && inimigo.scarab) continue;
      if (inimigo.shovel && inimigo.scarab && pelaFrente(inimigo.scarab.heading, -x, -z)) {
        devolver(world, tiro, inimigo.scarab.heading, random());
        gastarPa(world, inimigo);
        break;
      }

      world.remove(tiro);
      // De onde ele salta: a morte pode tirar o inimigo do mundo.
      const { x: deX, z: deZ } = inimigo.position;
      if (ferirInimigo(world, inimigo, tiro.damage ?? 1, random) && tiro.dagger) paralisar(world, inimigo, random);
      ricochetear(world, tiro, inimigo, { x: deX, z: deZ });
      break;
    }
  }
}

/** Manda o tiro para o inimigo mais próximo de quem ele acertou, sem repetir ninguém. */
function ricochetear(world: GameWorld, tiro: Partial<Components>, acertado: Partial<Components>, de: Position): void {
  const { bounce, position, velocity, dagger, damage } = tiro;
  if (!bounce || bounce.remaining <= 0 || !position || !velocity || tiro.reflected) return;
  const feridos = [...bounce.wounded, acertado];
  let alvo: Partial<Components> | undefined;
  let destino = position;
  let perto = ALCANCE_DO_SALTO;
  for (const inimigo of world.with("chase", "position")) {
    const distancia = Math.hypot(inimigo.position.x - de.x, inimigo.position.z - de.z);
    if (distancia > perto || feridos.includes(inimigo)) continue;
    perto = distancia;
    alvo = inimigo;
    destino = inimigo.position;
  }
  if (!alvo) return;
  const rapidez = Math.hypot(velocity.x, velocity.z);
  const angulo = Math.atan2(destino.z - position.z, destino.x - position.x);
  criarTiro(
    world,
    { x: position.x, z: position.z },
    { x: Math.cos(angulo) * rapidez, z: Math.sin(angulo) * rapidez },
    { adaga: dagger, alvo, dano: damage, saltos: bounce.remaining - 1, feridos },
  );
}

/**
 * A adaga paralisa quem não está paralisado; a paralisia não se renova. No chefe, só num 20 no d20.
 * Paralisado, ele para na hora.
 */
function paralisar(world: GameWorld, inimigo: Partial<Components>, random: () => number): void {
  if (inimigo.paralyzed) return;
  if (inimigo.boss && random() < 1 - ADAGA.chanceNoChefe) return;
  world.addComponent(inimigo, "paralyzed", { remaining: ADAGA.paralisia });
  if (inimigo.velocity) {
    inimigo.velocity.x = 0;
    inimigo.velocity.z = 0;
  }
}

/** Diz se o ponto (relativo ao escaravelho) está do lado para onde ele está virado. */
function pelaFrente(rumo: number, x: number, z: number): boolean {
  return Math.sin(rumo) * x + Math.cos(rumo) * z > 0;
}

/** Espelha o tiro na pá e o desvia um pouco, para qualquer lado. */
function devolver(world: GameWorld, tiro: Partial<Components>, rumo: number, sorteio: number): void {
  const frente = { x: Math.sin(rumo), z: Math.cos(rumo) };
  if (tiro.velocity) {
    const { x, z } = tiro.velocity;
    const contra = Math.min(0, x * frente.x + z * frente.z);
    const espelhoX = x - 2 * contra * frente.x;
    const espelhoZ = z - 2 * contra * frente.z;
    const desvio = (sorteio * 2 - 1) * ESCARAVELHO.desvio;
    tiro.velocity.x = espelhoX * Math.cos(desvio) - espelhoZ * Math.sin(desvio);
    tiro.velocity.z = espelhoX * Math.sin(desvio) + espelhoZ * Math.cos(desvio);
  }
  world.addComponent(tiro, "reflected", true);
  if (tiro.position) avisar(world, { kind: "reflection" }, tiro.position);
}

/** Cada tiro devolvido gasta a pá; quando ela quebra, o escaravelho fica lento. */
function gastarPa(world: GameWorld, inimigo: Partial<Components>): void {
  if (!inimigo.shovel) return;
  inimigo.shovel.remaining -= 1;
  if (inimigo.shovel.remaining > 0) return;
  world.removeComponent(inimigo, "shovel");
  inimigo.chase = ESCARAVELHO.ferido;
}
