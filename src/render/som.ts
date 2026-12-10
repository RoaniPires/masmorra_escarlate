import type { Evento } from "../componentes/componentes";
import type { MundoLeitura } from "../mundo/mundo";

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

const SONS: Record<Evento["tipo"], Nota[]> = {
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
  chefe: [
    { onda: "sawtooth", de: 90, ate: 40, segundos: 1.2, volume: 0.2 },
    { onda: "square", de: 60, ate: 30, segundos: 1, volume: 0.12, atraso: 0.4 },
  ],
  vitoria: [523, 659, 784, 1047].map((hertz, i) => ({
    onda: "triangle", de: hertz, ate: hertz, segundos: i === 3 ? 0.8 : 0.2, volume: 0.15, atraso: i * 0.15,
  })),
  fim: [{ onda: "sawtooth", de: 300, ate: 40, segundos: 0.9, volume: 0.14 }],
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
