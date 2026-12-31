import type { Scene, Texture } from "three";
import type { MundoLeitura } from "../../mundo/mundo";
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
export function criarDisparos(cena: Scene, ambiente: Texture, brilho: Particulas, fumaca: Particulas): (mundo: MundoLeitura, dt: number) => void {
  const desenharEstrelas = criarEstrelas(cena, brilho);
  const desenharAdagas = criarAdagas(cena, brilho);
  const desenharOlhos = criarOlhos(cena, ambiente, brilho, fumaca);
  const coroa = criarCoroa(cena, brilho);
  const circulo = criarCirculo(cena, brilho);
  let quem: object | undefined;
  let tinha = "";

  return (mundo, dt) => {
    const [jogador] = mundo.with("jogador", "posicao");
    const estrelas: Disparo[] = [];
    const adagas: Disparo[] = [];
    const olhos: Disparo[] = [];
    // Partida nova: os disparos da anterior somem sem estourar.
    const recomecou = jogador !== quem;
    quem = jogador;
    if (!recomecou) {
      for (const entidade of mundo.with("aparencia", "posicao", "velocidade")) {
        const { aparencia, posicao, velocidade } = entidade;
        const disparo = { id: entidade, x: posicao.x, z: posicao.z, vx: velocidade.x, vz: velocidade.z, forca: nivelDeForca(entidade.dano) };
        if (aparencia === "tiro") estrelas.push(disparo);
        else if (aparencia === "adaga") adagas.push(disparo);
        else if (aparencia === "bala") olhos.push(disparo);
      }
    }
    // A repulsa do chefe: uma onda vermelha que sai do jogador.
    for (const { evento, posicao } of mundo.with("evento", "posicao")) {
      if (evento.tipo !== "repulsa") continue;
      brilho.soltar({ x: posicao.x, y: 0.6, z: posicao.z, vida: 0.35, tam: [0.4, 3.2], cor: ["#ff6a3a", "#7a0010"], alfa: [0.9, 0], forma: 2 });
      brilho.soltar({ x: posicao.x, y: 0.6, z: posicao.z, vida: 0.15, tam: [1.6, 0.6], cor: ["#ffd0a0", "#ff2a2a"], alfa: [0.8, 0] });
    }
    // Com tiros demais no ar, eles viram riscos, e um círculo de runas gira em volta da arcanista.
    const arma = jogador?.arma;
    const comCoroa = arma !== undefined && !arma.pulso && pedeCoroa(arma);
    // Ao trocar de ataque, o que some do desenho some sem estourar.
    const ataque = comCoroa ? (arma.adaga ? "coroa de adagas" : "coroa de estrelas") : "";
    const trocou = recomecou || ataque !== tinha;
    tinha = ataque;
    if (jogador && comCoroa) {
      const { posicao, velocidade } = jogador;
      const voando = jogador.jogador.rapidez >= VOO && velocidade !== undefined && Math.hypot(velocidade.x, velocidade.z) > 0.1;
      coroa.sairDe(posicao, circulo.girar(posicao, nivelDeForca(arma.dano), arma.adaga === true, voando, dt));
      coroa.riscar([...estrelas, ...adagas], arma.adaga === true, dt, trocou);
      desenharEstrelas([], dt, trocou);
      desenharAdagas([], dt, trocou);
    } else {
      circulo.apagar();
      coroa.riscar([], false, dt, trocou);
      desenharEstrelas(estrelas, dt, trocou);
      desenharAdagas(adagas, dt, trocou);
    }
    desenharOlhos(olhos, jogador?.posicao ?? null, dt, recomecou);
  };
}
