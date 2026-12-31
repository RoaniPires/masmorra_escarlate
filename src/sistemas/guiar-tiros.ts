import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** Quanto o tiro guiado vira logo que sai, em radianos por segundo. */
const VIRADA = 5;
/** Quanto a virada cresce a cada segundo de voo: a curva vai fechando e o tiro não fica rodando em volta do alvo. */
const FECHA = 25;

/**
 * Vira o tiro guiado aos poucos na direção do seu inimigo, sem mudar a rapidez. Se o inimigo some,
 * deixa de ser alvo ou o tiro é devolvido pela pá, o tiro segue reto.
 */
export function sistemaGuiarTiros(world: GameWorld, { dt }: Frame): void {
  for (const tiro of [...world.with("homing", "position", "velocity")]) {
    const { homing, position, velocity } = tiro;
    const { target } = homing;
    if (tiro.reflected || target.chase === undefined || !target.position || !world.has(target)) {
      world.removeComponent(tiro, "homing");
      continue;
    }
    homing.age += dt;
    const rapidez = Math.hypot(velocity.x, velocity.z);
    const rumo = Math.atan2(velocity.z, velocity.x);
    const falta = Math.atan2(target.position.z - position.z, target.position.x - position.x) - rumo;
    // A diferença de ângulo entre -π e π, para virar pelo lado mais curto.
    const curta = Math.atan2(Math.sin(falta), Math.cos(falta));
    const limite = (VIRADA + FECHA * homing.age) * dt;
    const novo = rumo + Math.max(-limite, Math.min(limite, curta));
    velocity.x = Math.cos(novo) * rapidez;
    velocity.z = Math.sin(novo) * rapidez;
  }
}
