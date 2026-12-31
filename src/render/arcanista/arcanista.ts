import { MathUtils, type Scene, type Texture, type WebGLRenderer } from "three";
import type { ReadonlyWorld } from "../../mundo/world";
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
export function criarArcanista(cena: Scene, tela: WebGLRenderer, ambiente: Texture): (world: ReadonlyWorld, dt: number) => void {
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

  return (world, dt) => {
    const [player] = world.with("player", "position", "velocity", "health");
    if (!player) {
      raiz.visible = false;
      luz.intensity = 0;
      return;
    }
    // Partida nova: começa de pé.
    if (player !== quem) {
      quem = player;
      vida = player.health.remaining;
      estado.conjura = -1;
      estado.dano = -1;
      estado.queda = -1;
    }
    const { position, velocity } = player;
    raiz.position.set(position.x, 0, position.z);

    estado.rapidez = Math.hypot(velocity.x, velocity.z) / (ESCALA / 1.6);
    const andando = estado.rapidez > 0.1;
    estado.andando = andando;
    estado.voando = andando && player.player.speed >= VOO;
    if (andando) alvo = Math.atan2(velocity.x, velocity.z);

    semAtirar += dt;
    const atirou = [...world.with("event")].some(({ event }) => event.kind === "shot");
    if (atirou && estado.queda < 0) {
      semAtirar = 0;
      estado.conjura = 0;
      // Parado, ele se vira para onde o tiro foi.
      if (!andando) {
        for (const tiro of world.with("appearance", "position", "velocity")) {
          if ((tiro.appearance !== "shot" && tiro.appearance !== "dagger") || Math.hypot(tiro.position.x - position.x, tiro.position.z - position.z) > 1) continue;
          alvo = Math.atan2(tiro.velocity.x, tiro.velocity.z);
        }
      }
    }
    estado.mirando = semAtirar < MIRA;
    giro += Math.atan2(Math.sin(alvo - giro), Math.cos(alvo - giro)) * MathUtils.clamp(dt * VIRADA, 0, 1);
    raiz.rotation.y = giro;

    if (player.health.remaining < vida && player.health.remaining > 0) estado.dano = 0;
    if (player.health.remaining <= 0 && estado.queda < 0) estado.queda = 0;
    vida = player.health.remaining;

    // Pisca dez vezes por segundo enquanto está protegido, como antes.
    raiz.visible = vida <= 0 || Math.floor(player.health.immunity * 20) % 2 === 0;
    boneco.animar(dt);
    raiz.updateMatrixWorld(true);
    // A lanterna do herói: a mesma luz de sempre, agora acesa, erguida acima dele e um pouco à frente.
    luz.position.set(position.x, 5.2, position.z + 1.6);
    luz.intensity = 34;
  };
}
