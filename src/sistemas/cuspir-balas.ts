import { REDEMOINHO } from "../calculo/chefe";
import { criarBala, criarBalaEmEspiral } from "../entidades/chefe";
import { avisar } from "../entidades/evento";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

const BALAS = 10;

/** Faz o chefe atacar de tempos em tempos, revezando os ataques que ele tem. */
export function sistemaCuspirBalas(world: GameWorld, { dt, random }: Frame): void {
  for (const atirador of world.with("spit", "position").without("paralyzed")) {
    const { spit, position } = atirador;

    spit.timeLeft -= dt;
    // Quando o redemoinho começa neste quadro, a primeira leva sai já, sem descontar o tempo dele.
    let comecou = false;
    if (spit.timeLeft <= 0) {
      spit.timeLeft = spit.interval;
      const ataques = spit.attacks ?? ["wheel"];
      const vez = spit.turn ?? 0;
      spit.turn = vez + 1;
      avisar(world, { kind: "spit" }, position);
      // Cada ataque sai girado um pouco diferente, para não haver um lugar sempre seguro.
      const giro = random() * Math.PI * 2;

      if ((ataques[vez % ataques.length] ?? "wheel") === "wheel") {
        for (let i = 0; i < BALAS; i++) criarBala(world, position, giro + (i / BALAS) * Math.PI * 2);
      } else if (atirador.burst) {
        comecou = true;
        atirador.burst.remaining = REDEMOINHO.levas;
        atirador.burst.timeLeft = 0;
        atirador.burst.angle = giro;
      } else {
        comecou = true;
        world.addComponent(atirador, "burst", { remaining: REDEMOINHO.levas, timeLeft: 0, angle: giro });
      }
    }

    // O redemoinho em andamento solta mais uma leva de braços, girando a boca.
    const { burst } = atirador;
    if (!burst || burst.remaining <= 0) continue;
    if (!comecou) burst.timeLeft -= dt;
    while (burst.timeLeft <= 0 && burst.remaining > 0) {
      for (let b = 0; b < REDEMOINHO.bracos; b++) {
        criarBalaEmEspiral(world, position, burst.angle + (b / REDEMOINHO.bracos) * Math.PI * 2);
      }
      burst.angle += REDEMOINHO.passo;
      burst.remaining -= 1;
      burst.timeLeft += REDEMOINHO.intervalo;
    }
  }
}
