import { PULSO } from "../calculo/pulso";
import type { Componentes, Posicao } from "../componentes/componentes";
import { ferirInimigo } from "../entidades/ferida";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/**
 * A nevasca do Pulso Glacial: quem fica dentro esfria, cada vez mais lento, até congelar, e perde
 * vida aos poucos. Fora dela, descongela devagar. O chefe só fica lento. Roda antes de mover.
 */
export function sistemaEsfriarNaNevasca(mundo: Mundo, { dt, sortear }: Quadro): void {
  const [arcanista] = mundo.with("jogador", "arma", "posicao");
  const nevasca = arcanista?.arma.pulso ? arcanista : undefined;
  const raioDaNevasca = nevasca?.arma.raioDoPulso ?? PULSO.raio;
  const ateCongelar = nevasca?.arma.ateCongelar ?? PULSO.ateCongelar;

  for (const inimigo of [...mundo.with("persegue", "posicao", "raio")]) {
    const dentro = nevasca !== undefined && naNevasca(nevasca.posicao, inimigo.posicao, inimigo.raio, raioDaNevasca);
    const antes = inimigo.frio?.nivel ?? 0;
    const nivel = dentro ? Math.min(1, antes + dt / ateCongelar + 1e-9) : Math.max(0, antes - dt / PULSO.degelo);
    // Ao começar a descongelar, solta na hora; a lentidão é que passa devagar.
    if (antes >= 1 && nivel < 1 && inimigo.paralisado) mundo.removeComponent(inimigo, "paralisado");
    if (nivel <= 0) {
      if (inimigo.frio) mundo.removeComponent(inimigo, "frio");
      continue;
    }
    if (inimigo.frio) inimigo.frio.nivel = nivel;
    else mundo.addComponent(inimigo, "frio", { nivel });
    esfriar(mundo, inimigo, nivel);
  }

  if (!nevasca) return;
  // O dano vem em pedaços, para não piscar o acerto a cada quadro.
  nevasca.arma.falta -= dt;
  if (nevasca.arma.falta > 1e-9) return;
  nevasca.arma.falta += PULSO.tique;
  for (const inimigo of [...mundo.with("persegue", "posicao", "raio")]) {
    if (naNevasca(nevasca.posicao, inimigo.posicao, inimigo.raio, raioDaNevasca)) ferirInimigo(mundo, inimigo, PULSO.dano * (nevasca.arma.dano ?? 1) * PULSO.tique, sortear);
  }
}

function naNevasca(centro: Posicao, posicao: Posicao, raio: number, raioDaNevasca: number): boolean {
  return Math.hypot(posicao.x - centro.x, posicao.z - centro.z) - raio <= raioDaNevasca;
}

/** Tira rapidez conforme o frio. Todo esfriado, congela; o chefe só chega à metade da rapidez. */
function esfriar(mundo: Mundo, inimigo: Partial<Componentes>, nivel: number): void {
  const congelado = nivel >= 1 && !inimigo.chefe;
  const resta = inimigo.chefe ? 1 - nivel * PULSO.lentidaoDoChefe : 1 - nivel;
  if (inimigo.velocidade) {
    inimigo.velocidade.x = congelado ? 0 : inimigo.velocidade.x * resta;
    inimigo.velocidade.z = congelado ? 0 : inimigo.velocidade.z * resta;
  }
  if (!congelado) return;
  // A paralisia se renova enquanto ele estiver congelado.
  if (inimigo.paralisado) inimigo.paralisado.resta = Math.max(inimigo.paralisado.resta, 0.1);
  else mundo.addComponent(inimigo, "paralisado", { resta: 0.1 });
}
