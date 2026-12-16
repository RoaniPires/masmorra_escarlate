import type { Evento } from "../componentes/componentes";
import type { MundoLeitura } from "../mundo/mundo";
import { BATIDAS, ESTOURO, PANCADAS, PUXOES, ROMPE, URRO } from "./guardiao/chegada";

interface Nota {
  onda: OscillatorType;
  /** Frequência no começo e no fim, em hertz. Cair soa como pancada; subir, como prêmio. */
  de: number;
  ate: number;
  segundos: number;
  volume: number;
  /** Segundos de espera antes de tocar. */
  atraso?: number;
}

/** Pancada grave. */
function baque(atraso: number, volume: number): Nota {
  return { onda: "sine", de: 95, ate: 32, segundos: 0.28, volume, atraso };
}

const SONS: Record<Evento["tipo"], Nota[]> = {
  // Um sopro frio e baixo: a rajada da nevasca.
  pulso: [{ onda: "sine", de: 260, ate: 120, segundos: 0.35, volume: 0.035 }],
  tiro: [{ onda: "square", de: 520, ate: 180, segundos: 0.07, volume: 0.025 }],
  acerto: [{ onda: "triangle", de: 240, ate: 120, segundos: 0.07, volume: 0.1 }],
  morte: [{ onda: "sawtooth", de: 220, ate: 50, segundos: 0.16, volume: 0.07 }],
  dor: [{ onda: "square", de: 150, ate: 45, segundos: 0.3, volume: 0.14 }],
  gema: [{ onda: "sine", de: 880, ate: 1320, segundos: 0.09, volume: 0.06 }],
  nivel: [
    { onda: "triangle", de: 523, ate: 523, segundos: 0.14, volume: 0.13 },
    { onda: "triangle", de: 659, ate: 659, segundos: 0.14, volume: 0.13, atraso: 0.1 },
    { onda: "triangle", de: 784, ate: 784, segundos: 0.3, volume: 0.13, atraso: 0.2 },
  ],
  // Os instantes vêm da animação, para o som cair junto com a imagem.
  chefe: [
    { onda: "sawtooth", de: 38, ate: 52, segundos: 1.1, volume: 0.1 },
    ...PANCADAS.map((atraso) => baque(atraso, 0.4)),
    baque(ROMPE, 0.6),
    { onda: "sawtooth", de: 180, ate: 30, segundos: 0.7, volume: 0.2, atraso: ROMPE },
    ...BATIDAS.map((atraso) => baque(atraso, 0.22)),
    ...PUXOES.map((atraso): Nota => ({ onda: "sawtooth", de: 48, ate: 85, segundos: 0.4, volume: 0.13, atraso })),
    { onda: "sawtooth", de: 150, ate: 48, segundos: 0.9, volume: 0.2, atraso: URRO },
    { onda: "square", de: 97, ate: 36, segundos: 1, volume: 0.13, atraso: URRO },
  ],
  cuspe: [
    { onda: "square", de: 320, ate: 70, segundos: 0.22, volume: 0.1 },
    { onda: "sine", de: 90, ate: 40, segundos: 0.25, volume: 0.25 },
  ],
  vitoria: [
    { onda: "sawtooth", de: 70, ate: 160, segundos: ESTOURO, volume: 0.12 },
    { onda: "sawtooth", de: 220, ate: 25, segundos: 0.9, volume: 0.22, atraso: ESTOURO },
    baque(ESTOURO, 0.6),
    ...[523, 659, 784, 1047].map((hertz, i): Nota => ({
      onda: "triangle", de: hertz, ate: hertz, segundos: i === 3 ? 0.8 : 0.2, volume: 0.15, atraso: ESTOURO + 0.9 + i * 0.15,
    })),
  ],
  fim: [{ onda: "sawtooth", de: 300, ate: 40, segundos: 0.9, volume: 0.14 }],
  // Um arroto molhado e grave: a bolsa cuspindo.
  semear: [{ onda: "sawtooth", de: 140, ate: 60, segundos: 0.16, volume: 0.07 }],
  // Um tapa no chão, encharcado.
  respingo: [baque(0, 0.18), { onda: "triangle", de: 420, ate: 90, segundos: 0.2, volume: 0.06 }],
  // Um estalo molhado que se parte em dois: a água-viva se divide.
  mitose: [
    { onda: "sine", de: 300, ate: 520, segundos: 0.25, volume: 0.07 },
    { onda: "sine", de: 300, ate: 180, segundos: 0.25, volume: 0.07 },
  ],
  // Um tinido seco: o tiro bate na pá e volta.
  reflexo: [{ onda: "square", de: 1400, ate: 900, segundos: 0.08, volume: 0.05 }],
  // O assobio das foices cortando o ar.
  corte: [{ onda: "sawtooth", de: 900, ate: 120, segundos: 0.22, volume: 0.06 }],
  // Um grave que sobe: o Lorde voltou.
  renascer: [{ onda: "sawtooth", de: 60, ate: 220, segundos: 0.8, volume: 0.09 }],
  // Duas notas que sobem, doces: vida de volta.
  cura: [
    { onda: "sine", de: 660, ate: 660, segundos: 0.12, volume: 0.1 },
    { onda: "sine", de: 990, ate: 1320, segundos: 0.25, volume: 0.1, atraso: 0.09 },
  ],
  // Um baque fundo e um estalo que sobe: a carne do chefe cuspindo o jogador para longe.
  repulsa: [
    baque(0, 0.35),
    { onda: "sawtooth", de: 90, ate: 340, segundos: 0.18, volume: 0.09 },
  ],
};

export interface Som {
  tocar: (mundo: MundoLeitura) => void;
  ligar: (ligado: boolean) => void;
}

export function criarSom(): Som {
  let contexto: AudioContext | null = null;
  let ligado = true;

  // O navegador só deixa tocar som depois de um toque ou de uma tecla.
  function acordar(): void {
    contexto ??= new AudioContext();
    if (contexto.state !== "running") void contexto.resume();
  }
  for (const gesto of ["pointerdown", "pointerup", "keydown"]) addEventListener(gesto, acordar);

  return {
    ligar: (valor) => {
      ligado = valor;
    },
    tocar: (mundo) => {
      if (!ligado || contexto?.state !== "running") return;
      // Dez mortes no mesmo quadro tocam um som só.
      const tipos = new Set([...mundo.with("evento")].map(({ evento }) => evento.tipo));
      for (const tipo of tipos) for (const nota of SONS[tipo]) tocarNota(contexto, nota);
    },
  };
}

function tocarNota(contexto: AudioContext, { onda, de, ate, segundos, volume, atraso = 0 }: Nota): void {
  const inicio = contexto.currentTime + atraso;
  const fim = inicio + segundos;
  const oscilador = contexto.createOscillator();
  oscilador.type = onda;
  oscilador.frequency.setValueAtTime(de, inicio);
  oscilador.frequency.exponentialRampToValueAtTime(ate, fim);
  const ganho = contexto.createGain();
  ganho.gain.setValueAtTime(volume, inicio);
  ganho.gain.exponentialRampToValueAtTime(0.0001, fim);
  oscilador.connect(ganho).connect(contexto.destination);
  oscilador.start(inicio);
  oscilador.stop(fim);
}
