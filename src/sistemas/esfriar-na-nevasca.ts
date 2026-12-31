import { PULSO } from "../calculo/pulso";
import type { Components, Position } from "../componentes/components";
import { ferirInimigo } from "../entidades/ferida";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/**
 * A nevasca do Pulso Glacial: quem fica dentro esfria, cada vez mais lento, até congelar, e perde
 * vida aos poucos. Fora dela, descongela devagar. O chefe só fica lento. Roda antes de mover.
 */
export function sistemaEsfriarNaNevasca(world: GameWorld, { dt, random }: Frame): void {
  const [arcanista] = world.with("player", "weapon", "position");
  const nevasca = arcanista?.weapon.pulse ? arcanista : undefined;
  const raioDaNevasca = nevasca?.weapon.pulseRadius ?? PULSO.raio;
  const ateCongelar = nevasca?.weapon.timeToFreeze ?? PULSO.ateCongelar;

  for (const inimigo of [...world.with("chase", "position", "radius")]) {
    const dentro = nevasca !== undefined && naNevasca(nevasca.position, inimigo.position, inimigo.radius, raioDaNevasca);
    const antes = inimigo.cold?.level ?? 0;
    const nivel = dentro ? Math.min(1, antes + dt / ateCongelar + 1e-9) : Math.max(0, antes - dt / PULSO.degelo);
    // Ao começar a descongelar, solta na hora; a lentidão é que passa devagar.
    if (antes >= 1 && nivel < 1 && inimigo.paralyzed) world.removeComponent(inimigo, "paralyzed");
    if (nivel <= 0) {
      if (inimigo.cold) world.removeComponent(inimigo, "cold");
      continue;
    }
    if (inimigo.cold) inimigo.cold.level = nivel;
    else world.addComponent(inimigo, "cold", { level: nivel });
    esfriar(world, inimigo, nivel);
  }

  if (!nevasca) return;
  // O dano vem em pedaços, para não piscar o acerto a cada quadro.
  nevasca.weapon.timeLeft -= dt;
  if (nevasca.weapon.timeLeft > 1e-9) return;
  nevasca.weapon.timeLeft += PULSO.tique;
  for (const inimigo of [...world.with("chase", "position", "radius")]) {
    if (naNevasca(nevasca.position, inimigo.position, inimigo.radius, raioDaNevasca)) ferirInimigo(world, inimigo, PULSO.dano * (nevasca.weapon.damage ?? 1) * PULSO.tique, random);
  }
}

function naNevasca(centro: Position, posicao: Position, raio: number, raioDaNevasca: number): boolean {
  return Math.hypot(posicao.x - centro.x, posicao.z - centro.z) - raio <= raioDaNevasca;
}

/** Tira rapidez conforme o frio. Todo esfriado, congela; o chefe só chega à metade da rapidez. */
function esfriar(world: GameWorld, inimigo: Partial<Components>, nivel: number): void {
  const congelado = nivel >= 1 && !inimigo.boss;
  const resta = inimigo.boss ? 1 - nivel * PULSO.lentidaoDoChefe : 1 - nivel;
  if (inimigo.velocity) {
    inimigo.velocity.x = congelado ? 0 : inimigo.velocity.x * resta;
    inimigo.velocity.z = congelado ? 0 : inimigo.velocity.z * resta;
  }
  if (!congelado) return;
  // A paralisia se renova enquanto ele estiver congelado.
  if (inimigo.paralyzed) inimigo.paralyzed.remaining = Math.max(inimigo.paralyzed.remaining, 0.1);
  else world.addComponent(inimigo, "paralyzed", { remaining: 0.1 });
}
