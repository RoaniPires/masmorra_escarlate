import { AGUA_VIVA, tamanhoDaViva } from "../calculo/inimigos";
import { criarAguaViva } from "../entidades/inimigo";
import { avisar } from "../entidades/evento";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** A água-viva que morreu se divide em duas menores, quando a mitose termina: uma de cada lado, olhando o jogador. */
export function sistemaDividir(world: GameWorld, { dt }: Frame): void {
  const player = world.with("player", "position").first?.position;
  for (const mae of [...world.with("mitosis", "jellyfish", "position")]) {
    mae.mitosis.remaining -= dt;
    if (mae.mitosis.remaining > 0) continue;
    const { position, jellyfish } = mae;
    const x = (player?.x ?? position.x) - position.x;
    const z = (player?.z ?? position.z + 1) - position.z;
    const distancia = Math.hypot(x, z) || 1;
    const afasta = AGUA_VIVA.afasta * tamanhoDaViva(jellyfish.size).escala;
    for (const lado of [-1, 1]) {
      const filha = { x: position.x - (z / distancia) * afasta * lado, z: position.z + (x / distancia) * afasta * lado };
      criarAguaViva(world, filha, jellyfish.size + 1, jellyfish.strength);
    }
    avisar(world, { kind: "mitosis" }, position);
    world.remove(mae);
  }
}
