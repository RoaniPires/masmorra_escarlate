import type { Weapon, Upgrade } from "../componentes/components";
import { MELHORIAS, metaDoNivel } from "../calculo/niveis";
import { avisar } from "../entidades/evento";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

const OPCOES = 3;

/** Sobe de nível quem juntou gemas suficientes e oferece as melhorias. */
export function sistemaSubirNivel(world: GameWorld, { random }: Frame): void {
  for (const entidade of world.with("experience").without("choice")) {
    const { experience } = entidade;
    if (experience.points < experience.goal) continue;

    experience.points -= experience.goal;
    experience.level += 1;
    experience.goal = metaDoNivel(experience.level);
    avisar(world, { kind: "levelUp" }, entidade.position ?? { x: 0, z: 0 });
    const ofertas = MELHORIAS.filter((m) => cabe(m, entidade.weapon));
    world.addComponent(entidade, "choice", { options: sortearMelhorias(ofertas, random) });
  }
}

/**
 * A Adaga Mental e o Pulso Glacial trocam a estrela: valem uma vez, e um exclui o outro. Com o
 * Pulso, que não atira, tiros, cadência e ricochete não servem para nada; sem ele, as cartas da nevasca também não.
 */
function cabe(melhoria: Upgrade, arma: Weapon | undefined): boolean {
  const trocou = arma?.dagger === true || arma?.pulse === true;
  if (melhoria === "dagger" || melhoria === "pulse") return !trocou;
  if (melhoria === "shots" || melhoria === "fireRate" || melhoria === "bounce") return arma?.pulse !== true;
  if (melhoria === "area" || melhoria === "cold") return arma?.pulse === true;
  return true;
}

function sortearMelhorias(ofertas: readonly Upgrade[], random: () => number): Upgrade[] {
  const restantes = [...ofertas];
  const opcoes: Upgrade[] = [];
  while (opcoes.length < OPCOES) {
    opcoes.push(...restantes.splice(Math.floor(random() * restantes.length), 1));
  }
  return opcoes;
}
