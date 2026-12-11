import type { Scene, Texture } from "three";
import type { MundoLeitura } from "../../mundo/mundo";
import { criarEstrelas } from "./estrelas";
import { criarOlhos } from "./olhos";
import { criarParticulas, type Disparo } from "./particulas";

/**
 * Desenha os tiros do arcanista como a Estrela Arcana e as balas do Guardião como o Olho Arrancado.
 * Devolve a função que os atualiza a cada quadro.
 */
export function criarDisparos(cena: Scene, ambiente: Texture): (mundo: MundoLeitura, dt: number) => void {
  const brilho = criarParticulas(cena, 1500, true);
  const fumaca = criarParticulas(cena, 1200, false);
  const desenharEstrelas = criarEstrelas(cena, brilho);
  const desenharOlhos = criarOlhos(cena, ambiente, brilho, fumaca);
  let quem: object | undefined;

  return (mundo, dt) => {
    const [jogador] = mundo.with("jogador", "posicao");
    const estrelas: Disparo[] = [];
    const olhos: Disparo[] = [];
    // Partida nova: os disparos da anterior somem sem estourar.
    const recomecou = jogador !== quem;
    quem = jogador;
    if (!recomecou) {
      for (const entidade of mundo.with("aparencia", "posicao", "velocidade")) {
        const { aparencia, posicao, velocidade } = entidade;
        const disparo = { id: entidade, x: posicao.x, z: posicao.z, vx: velocidade.x, vz: velocidade.z };
        if (aparencia === "tiro") estrelas.push(disparo);
        else if (aparencia === "bala") olhos.push(disparo);
      }
    }
    desenharEstrelas(estrelas, dt, recomecou);
    desenharOlhos(olhos, jogador?.posicao ?? null, dt, recomecou);
    brilho.desenhar(dt);
    fumaca.desenhar(dt);
  };
}
