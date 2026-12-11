import { MathUtils, type Scene } from "three";
import type { MundoLeitura } from "../../mundo/mundo";
import { montarBoneco } from "./boneco";

/** O boneco foi desenhado com uns 1,4 de altura; no jogo ele fica um pouco maior, para ser achado no meio da horda. */
const ESCALA = 1.25;
/** Quanto tempo depois do último tiro ele ainda segura o cajado erguido. */
const MIRA = 0.6;
/** Rapidez com que ele vira para onde vai ou para onde atira. */
const VIRADA = 14;

/** Desenha o jogador como o arcanista. Devolve a função que o atualiza a cada quadro. */
export function criarArcanista(cena: Scene): (mundo: MundoLeitura, dt: number) => void {
  const boneco = montarBoneco();
  const { raiz, estado } = boneco;
  raiz.scale.setScalar(ESCALA);
  raiz.visible = false;
  cena.add(raiz);

  let quem: object | undefined;
  let vida = 0;
  let giro = 0;
  let alvo = 0;
  let semAtirar = MIRA;

  return (mundo, dt) => {
    const [jogador] = mundo.with("jogador", "posicao", "velocidade", "vida");
    if (!jogador) {
      raiz.visible = false;
      return;
    }
    // Partida nova: começa de pé.
    if (jogador !== quem) {
      quem = jogador;
      vida = jogador.vida.resta;
      estado.conjura = -1;
      estado.dano = -1;
      estado.queda = -1;
    }
    const { posicao, velocidade } = jogador;
    raiz.position.set(posicao.x, 0, posicao.z);

    const andando = Math.hypot(velocidade.x, velocidade.z) > 0.1;
    estado.andando = andando;
    if (andando) alvo = Math.atan2(velocidade.x, velocidade.z);

    semAtirar += dt;
    const atirou = [...mundo.with("evento")].some(({ evento }) => evento.tipo === "tiro");
    if (atirou && estado.queda < 0) {
      semAtirar = 0;
      estado.conjura = 0;
      // Parado, ele se vira para onde o tiro foi.
      if (!andando) {
        for (const tiro of mundo.with("aparencia", "posicao", "velocidade")) {
          if (tiro.aparencia !== "tiro" || Math.hypot(tiro.posicao.x - posicao.x, tiro.posicao.z - posicao.z) > 1) continue;
          alvo = Math.atan2(tiro.velocidade.x, tiro.velocidade.z);
        }
      }
    }
    estado.mirando = semAtirar < MIRA;
    giro += Math.atan2(Math.sin(alvo - giro), Math.cos(alvo - giro)) * MathUtils.clamp(dt * VIRADA, 0, 1);
    raiz.rotation.y = giro;

    if (jogador.vida.resta < vida && jogador.vida.resta > 0) estado.dano = 0;
    if (jogador.vida.resta <= 0 && estado.queda < 0) estado.queda = 0;
    vida = jogador.vida.resta;

    // Pisca dez vezes por segundo enquanto está protegido, como antes.
    raiz.visible = vida <= 0 || Math.floor(jogador.vida.protecao * 20) % 2 === 0;
    boneco.animar(dt);
  };
}
