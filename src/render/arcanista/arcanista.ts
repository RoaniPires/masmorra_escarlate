import { MathUtils, type Scene, type Texture, type WebGLRenderer } from "three";
import type { MundoLeitura } from "../../mundo/mundo";
import { montarBoneco } from "./boneco";

/** O boneco foi desenhado com uns 1,4 de altura; no jogo ele fica um pouco maior, para ser achado no meio da horda. */
const ESCALA = 1.5;
/** Quanto tempo depois do último tiro ele ainda segura o cajado erguido. */
const MIRA = 0.6;
/** Rapidez com que ele vira para onde vai ou para onde atira. */
const VIRADA = 14;
/** Daqui para cima (duas cartas de Pés ligeiros) os passos ficam curtos e corridos demais: em vez de andar, ela voa. */
export const VOO = 7.4;

/** Desenha o jogador como o arcanista. Devolve a função que o atualiza a cada quadro. */
export function criarArcanista(cena: Scene, tela: WebGLRenderer, ambiente: Texture): (mundo: MundoLeitura, dt: number) => void {
  const boneco = montarBoneco(ambiente);
  // As caras que ele ainda não mostrou (piscando, dor, tonto) sobem para a placa de vídeo já agora,
  // e não no meio da partida, na primeira piscada.
  for (const rosto of boneco.rostos) tela.initTexture(rosto);
  const { raiz, estado, luz } = boneco;
  raiz.scale.setScalar(ESCALA);
  raiz.visible = false;
  // A lanterna fica sempre na cena, mesmo com o boneco escondido; só apaga.
  // Se ela sumisse junto quando ele pisca, o número de luzes mudaria e o three.js recompilaria tudo.
  luz.intensity = 0;
  cena.add(raiz, luz);

  let quem: object | undefined;
  let vida = 0;
  let giro = 0;
  let alvo = 0;
  let semAtirar = MIRA;

  return (mundo, dt) => {
    const [jogador] = mundo.with("jogador", "posicao", "velocidade", "vida");
    if (!jogador) {
      raiz.visible = false;
      luz.intensity = 0;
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

    estado.rapidez = Math.hypot(velocidade.x, velocidade.z) / (ESCALA / 1.6);
    const andando = estado.rapidez > 0.1;
    estado.andando = andando;
    estado.voando = andando && jogador.jogador.rapidez >= VOO;
    if (andando) alvo = Math.atan2(velocidade.x, velocidade.z);

    semAtirar += dt;
    const atirou = [...mundo.with("evento")].some(({ evento }) => evento.tipo === "tiro");
    if (atirou && estado.queda < 0) {
      semAtirar = 0;
      estado.conjura = 0;
      // Parado, ele se vira para onde o tiro foi.
      if (!andando) {
        for (const tiro of mundo.with("aparencia", "posicao", "velocidade")) {
          if ((tiro.aparencia !== "tiro" && tiro.aparencia !== "adaga") || Math.hypot(tiro.posicao.x - posicao.x, tiro.posicao.z - posicao.z) > 1) continue;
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
    raiz.updateMatrixWorld(true);
    // A lanterna do herói: a mesma luz de sempre, agora acesa, erguida acima dele e um pouco à frente.
    luz.position.set(posicao.x, 5.2, posicao.z + 1.6);
    luz.intensity = 34;
  };
}
