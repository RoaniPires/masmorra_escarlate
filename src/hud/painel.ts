import type { MundoLeitura } from "../mundo/mundo";
import { achar } from "./elemento";

/** Milissegundos que o aviso de chefe derrubado fica na tela. */
const DURACAO_DO_AVISO = 3600;

/** Mostra vida, pontos e nível e, quando a partida acaba, a tela de fim. */
export function criarPainel(aoReiniciar: () => void): (mundo: MundoLeitura) => void {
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

  return (mundo) => {
    const [jogador] = mundo.with("jogador", "vida");
    // O veneno da água-viva: o último coração pisca e depois fica pela metade (só no desenho).
    const [comVeneno] = mundo.with("jogador", "veneno");
    const estagio = comVeneno?.veneno.estagio ?? 0;
    const veneno = estagio === 2 ? "meio" : estagio === 1 ? "pisca" : "";
    const [contagem] = mundo.with("placar");
    const resta = jogador?.vida.resta ?? 0;
    const maximo = Math.max(resta, jogador?.vida.maximo ?? resta);
    const mortos = contagem?.placar.mortos ?? 0;

    const [aprendiz] = mundo.with("experiencia");
    const experiencia = aprendiz?.experiencia;

    const [cronometro] = mundo.with("relogio");
    const derrotados = cronometro?.relogio.derrotados ?? 0;
    if ([...mundo.with("evento")].some(({ evento }) => evento.tipo === "vitoria")) vitoria = performance.now();
    const avisando = jogador !== undefined && performance.now() - vitoria < DURACAO_DO_AVISO;

    // Só mexe na página quando algo mudou.
    const agora = `${resta}/${maximo}/${mortos}/${experiencia?.nivel}/${experiencia?.pontos}/${derrotados}/${avisando}/${veneno}`;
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
      nivel.textContent = `Nível ${experiencia.nivel}`;
      barra.style.width = `${Math.min(100, (experiencia.pontos / experiencia.meta) * 100)}%`;
    }
    aviso.hidden = !avisando;
    const inimigos = mortos === 1 ? "1 inimigo" : `${mortos} inimigos`;
    const chefes = derrotados === 1 ? "1 chefe" : `${derrotados} chefes`;
    resultado.textContent = derrotados > 0 ? `Você matou ${inimigos} e derrubou ${chefes}` : `Você matou ${inimigos}`;

    titulo.textContent = "Você morreu";
    const acabou = !jogador;
    if (acabou && fim.hidden) {
      fim.hidden = false;
      reiniciar.focus(); // assim Enter e espaço já reiniciam
    } else if (!acabou) {
      fim.hidden = true;
      reiniciar.blur();
    }
  };
}
