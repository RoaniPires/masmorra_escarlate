import type { Sistema } from "./mundo/quadro";
import { sistemaAcertarInimigos } from "./sistemas/acertar-inimigos";
import { sistemaAtirar } from "./sistemas/atirar";
import { sistemaChamarChefe } from "./sistemas/chamar-chefe";
import { sistemaCairBolotas } from "./sistemas/cair-bolotas";
import { sistemaColetarCoracoes } from "./sistemas/coletar-coracoes";
import { sistemaColetarGemas } from "./sistemas/coletar-gemas";
import { sistemaControlarJogador } from "./sistemas/controlar-jogador";
import { sistemaDividir } from "./sistemas/dividir";
import { sistemaEnvenenar } from "./sistemas/envenenar";
import { sistemaInvestir } from "./sistemas/investir";
import { sistemaBater } from "./sistemas/bater";
import { sistemaCortar } from "./sistemas/cortar";
import { sistemaGolpear } from "./sistemas/golpear";
import { sistemaCuspirBalas } from "./sistemas/cuspir-balas";
import { sistemaEscolherMelhoria } from "./sistemas/escolher-melhoria";
import { sistemaFerirJogador } from "./sistemas/ferir-jogador";
import { sistemaFrearLentos } from "./sistemas/frear-lentos";
import { sistemaGirarBalas } from "./sistemas/girar-balas";
import { sistemaGuiarTiros } from "./sistemas/guiar-tiros";
import { sistemaLimparEventos } from "./sistemas/limpar-eventos";
import { sistemaMover } from "./sistemas/mover";
import { sistemaNascerInimigos } from "./sistemas/nascer-inimigos";
import { sistemaPausar } from "./sistemas/pausar";
import { sistemaPulsar } from "./sistemas/pulsar";
import { sistemaPerseguirJogador } from "./sistemas/perseguir-jogador";
import { sistemaSegurarNasParedes } from "./sistemas/segurar-nas-paredes";
import { sistemaSemear } from "./sistemas/semear";
import { sistemaSepararInimigos } from "./sistemas/separar-inimigos";
import { sistemaSoltarParalisados } from "./sistemas/soltar-paralisados";
import { sistemaSubirNivel } from "./sistemas/subir-nivel";
import { sistemaSumirTiros } from "./sistemas/sumir-tiros";
import { sistemaTerminarChegada } from "./sistemas/terminar-chegada";
import { sistemaVencer } from "./sistemas/vencer";

/** Os sistemas, na ordem em que rodam a cada quadro. */
export const agenda: readonly Sistema[] = [
  sistemaPausar,
  sistemaLimparEventos,
  sistemaEscolherMelhoria,
  sistemaTerminarChegada,
  sistemaChamarChefe,
  sistemaNascerInimigos,
  sistemaControlarJogador,
  sistemaSoltarParalisados,
  sistemaPerseguirJogador,
  sistemaInvestir,
  sistemaAtirar,
  sistemaPulsar,
  sistemaCuspirBalas,
  sistemaGolpear,
  sistemaGirarBalas,
  sistemaGuiarTiros,
  sistemaSemear,
  sistemaColetarGemas,
  sistemaColetarCoracoes,
  sistemaFrearLentos,
  sistemaMover,
  sistemaAcertarInimigos,
  sistemaDividir,
  sistemaSumirTiros,
  sistemaCairBolotas,
  sistemaSepararInimigos,
  sistemaSegurarNasParedes,
  sistemaFerirJogador,
  sistemaCortar,
  sistemaBater,
  sistemaEnvenenar,
  sistemaVencer,
  sistemaSubirNivel,
];

/** O que ainda roda com o jogo parado: na pausa, na escolha de melhoria, na chegada do chefe e depois do fim. */
export const agendaDaPausa: readonly Sistema[] = [
  sistemaPausar,
  sistemaLimparEventos,
  sistemaEscolherMelhoria,
  sistemaTerminarChegada,
];
