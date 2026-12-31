import type { Scene, Texture } from "three";
import type { ReadonlyWorld } from "../../mundo/world";
import { VOO } from "../arcanista/arcanista";
import { criarAdagas } from "./adagas";
import { criarCirculo } from "./circulo";
import { criarCoroa, pedeCoroa } from "./coroa";
import { criarEstrelas } from "./estrelas";
import { criarOlhos } from "./olhos";
import { NIVEIS_DE_FORCA, type Disparo, type Particulas } from "./particulas";

/** O dano do tiro em cartas de Golpe forte: cada uma soma metade do dano inicial. */
function nivelDeForca(dano = 1): number {
  return Math.min(NIVEIS_DE_FORCA, Math.max(0, Math.round((dano - 1) * 2)));
}

/**
 * Desenha os tiros do arcanista como a Estrela Arcana (ou a Adaga Mental, com o card) e as balas do
 * Guardião como o Olho Arrancado.
 * Devolve a função que os atualiza a cada quadro.
 */
export function criarDisparos(cena: Scene, ambiente: Texture, brilho: Particulas, fumaca: Particulas): (world: ReadonlyWorld, dt: number) => void {
  const desenharEstrelas = criarEstrelas(cena, brilho);
  const desenharAdagas = criarAdagas(cena, brilho);
  const desenharOlhos = criarOlhos(cena, ambiente, brilho, fumaca);
  const coroa = criarCoroa(cena, brilho);
  const circulo = criarCirculo(cena, brilho);
  let quem: object | undefined;
  let tinha = "";

  return (world, dt) => {
    const [player] = world.with("player", "position");
    const estrelas: Disparo[] = [];
    const adagas: Disparo[] = [];
    const olhos: Disparo[] = [];
    // Partida nova: os disparos da anterior somem sem estourar.
    const recomecou = player !== quem;
    quem = player;
    if (!recomecou) {
      for (const entidade of world.with("appearance", "position", "velocity")) {
        const { appearance, position, velocity } = entidade;
        const disparo = { id: entidade, x: position.x, z: position.z, vx: velocity.x, vz: velocity.z, forca: nivelDeForca(entidade.damage) };
        if (appearance === "shot") estrelas.push(disparo);
        else if (appearance === "dagger") adagas.push(disparo);
        else if (appearance === "bullet") olhos.push(disparo);
      }
    }
    // A repulsa do chefe: uma onda vermelha que sai do jogador.
    for (const { event, position } of world.with("event", "position")) {
      if (event.kind !== "knockback") continue;
      brilho.soltar({ x: position.x, y: 0.6, z: position.z, vida: 0.35, tam: [0.4, 3.2], cor: ["#ff6a3a", "#7a0010"], alfa: [0.9, 0], forma: 2 });
      brilho.soltar({ x: position.x, y: 0.6, z: position.z, vida: 0.15, tam: [1.6, 0.6], cor: ["#ffd0a0", "#ff2a2a"], alfa: [0.8, 0] });
    }
    // Com tiros demais no ar, eles viram riscos, e um círculo de runas gira em volta da arcanista.
    const arma = player?.weapon;
    const comCoroa = arma !== undefined && !arma.pulse && pedeCoroa(arma);
    // Ao trocar de ataque, o que some do desenho some sem estourar.
    const ataque = comCoroa ? (arma.dagger ? "coroa de adagas" : "coroa de estrelas") : "";
    const trocou = recomecou || ataque !== tinha;
    tinha = ataque;
    if (player && comCoroa) {
      const { position, velocity } = player;
      const voando = player.player.speed >= VOO && velocity !== undefined && Math.hypot(velocity.x, velocity.z) > 0.1;
      coroa.sairDe(position, circulo.girar(position, nivelDeForca(arma.damage), arma.dagger === true, voando, dt));
      coroa.riscar([...estrelas, ...adagas], arma.dagger === true, dt, trocou);
      desenharEstrelas([], dt, trocou);
      desenharAdagas([], dt, trocou);
    } else {
      circulo.apagar();
      coroa.riscar([], false, dt, trocou);
      desenharEstrelas(estrelas, dt, trocou);
      desenharAdagas(adagas, dt, trocou);
    }
    desenharOlhos(olhos, player?.position ?? null, dt, recomecou);
  };
}
