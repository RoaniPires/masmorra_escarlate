import type { ReadonlyWorld } from "../mundo/world";
import { achar } from "./elemento";

/** Milissegundos que o aviso de chefe derrubado fica na tela. */
const DURACAO_DO_AVISO = 3600;

/** Mostra vida, pontos e nível e, quando a partida acaba, a tela de fim. */
export function criarPainel(aoReiniciar: () => void): (world: ReadonlyWorld) => void {
  const vida = achar("vida");
  const pontos = achar("pontos");
  const nivel = achar("nivel");
  const barra = achar("barra");
  const fim = achar("fim");
  const titulo = achar("titulo-fim");
  const resultado = achar("resultado");
  const reiniciar = achar("reiniciar");
  const aviso = achar("aviso");
  reiniciar.addEventListener("click", aoReiniciar);

  let mostrado = "";
  /** Quando o último chefe caiu, em milissegundos. */
  let vitoria = -Infinity;

  return (world) => {
    const [player] = world.with("player", "health");
    // O veneno da água-viva: o último coração pisca e depois fica pela metade (só no desenho).
    const [comVeneno] = world.with("player", "poison");
    const estagio = comVeneno?.poison.stage ?? 0;
    const veneno = estagio === 2 ? "meio" : estagio === 1 ? "pisca" : "";
    const [contagem] = world.with("score");
    const resta = player?.health.remaining ?? 0;
    const maximo = Math.max(resta, player?.health.max ?? resta);
    const mortos = contagem?.score.kills ?? 0;

    const [aprendiz] = world.with("experience");
    const experiencia = aprendiz?.experience;

    const [cronometro] = world.with("clock");
    const derrotados = cronometro?.clock.defeated ?? 0;
    if ([...world.with("event")].some(({ event }) => event.kind === "victory")) vitoria = performance.now();
    const avisando = player !== undefined && performance.now() - vitoria < DURACAO_DO_AVISO;

    // Só mexe na página quando algo mudou.
    const agora = `${resta}/${maximo}/${mortos}/${experiencia?.level}/${experiencia?.points}/${derrotados}/${avisando}/${veneno}`;
    if (agora === mostrado) return;
    mostrado = agora;

    // Os corações perdidos ficam no lugar, ocos.
    const cheios = document.createElement("span");
    cheios.textContent = "♥".repeat(veneno && resta > 0 ? resta - 1 : resta);
    const envenenado = document.createElement("span");
    envenenado.className = `veneno ${veneno}`;
    envenenado.textContent = veneno && resta > 0 ? "♥" : "";
    const ocos = document.createElement("span");
    ocos.className = "oco";
    ocos.textContent = "♡".repeat(maximo - resta);
    vida.replaceChildren(cheios, envenenado, ocos);
    vida.setAttribute("aria-label", `Vida: ${resta} de ${maximo}`);
    pontos.textContent = `${mortos}`;
    if (experiencia) {
      nivel.textContent = `Nível ${experiencia.level}`;
      barra.style.width = `${Math.min(100, (experiencia.points / experiencia.goal) * 100)}%`;
    }
    aviso.hidden = !avisando;
    const inimigos = mortos === 1 ? "1 inimigo" : `${mortos} inimigos`;
    const chefes = derrotados === 1 ? "1 chefe" : `${derrotados} chefes`;
    resultado.textContent = derrotados > 0 ? `Você matou ${inimigos} e derrubou ${chefes}` : `Você matou ${inimigos}`;

    titulo.textContent = "Você morreu";
    const acabou = !player;
    if (acabou && fim.hidden) {
      fim.hidden = false;
      reiniciar.focus(); // assim Enter e espaço já reiniciam
    } else if (!acabou) {
      fim.hidden = true;
      reiniciar.blur();
    }
  };
}
