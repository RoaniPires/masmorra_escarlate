/** Quantos sons da família tocam juntos, e os segundos entre o começo de um e o do outro. */
export const GRUPOS = {
  tiro: { vozes: 2, respiro: 0.16 },
  golpe: { vozes: 2, respiro: 0.18 },
  morte: { vozes: 3, respiro: 0.2 },
  gema: { vozes: 2, respiro: 0.16 },
  ataque: { vozes: 3, respiro: 0.12 },
};
export type NomeDoGrupo = keyof typeof GRUPOS;

/** Como cada gravação de public/sons entra na mistura. O volume já vem na própria gravação. */
export interface Receita {
  /** Quantas gravações do mesmo som há; a cada vez toca uma. */
  versoes: number;
  /** De 0 a 1: quanto do som vai para o eco do salão. */
  eco: number;
  /** Segundos até o mesmo som poder tocar de novo. */
  respiro: number;
  /** Quanto a altura muda, ao acaso, de uma vez para a outra. */
  varia?: number;
  /** A família com que divide a vez, para uma multidão não virar barulho. Os importantes não têm. */
  grupo?: NomeDoGrupo;
  /** Som importante: os miúdos baixam para ele aparecer. */
  abreEspaco?: boolean;
}

export const RECEITAS = {
  estrela: { versoes: 4, eco: 0.25, respiro: 0.1, varia: 0.05, grupo: "tiro" },
  adaga: { versoes: 3, eco: 0.2, respiro: 0.1, varia: 0.05, grupo: "tiro" },
  acerto: { versoes: 4, eco: 0.2, respiro: 0.07, varia: 0.08, grupo: "golpe" },
  cravar: { versoes: 2, eco: 0.2, respiro: 0.07, varia: 0.06, grupo: "golpe" },
  friagem: { versoes: 2, eco: 0.3, respiro: 0.3, varia: 0.08, grupo: "golpe" },
  congelar: { versoes: 1, eco: 0.35, respiro: 0.35, varia: 0.05, grupo: "golpe" },
  mortePenitente: { versoes: 5, eco: 0.35, respiro: 0.09, varia: 0.07, grupo: "morte" },
  morteQuerubim: { versoes: 3, eco: 0.4, respiro: 0.09, varia: 0.06, grupo: "morte" },
  morteSino: { versoes: 2, eco: 0.5, respiro: 0.15, varia: 0.04, grupo: "morte" },
  morteSemeador: { versoes: 2, eco: 0.35, respiro: 0.12, varia: 0.06, grupo: "morte" },
  morteViva: { versoes: 2, eco: 0.35, respiro: 0.12, varia: 0.06, grupo: "morte" },
  morteEscaravelho: { versoes: 2, eco: 0.35, respiro: 0.12, varia: 0.06, grupo: "morte" },
  morteGuardiao: { versoes: 1, eco: 0.6, respiro: 1, abreEspaco: true },
  morteLorde: { versoes: 1, eco: 0.6, respiro: 1, abreEspaco: true },
  morteCoracao: { versoes: 1, eco: 0.5, respiro: 0.5, abreEspaco: true },
  dor: { versoes: 2, eco: 0.3, respiro: 0.25, varia: 0.03, abreEspaco: true },
  fim: { versoes: 1, eco: 0.6, respiro: 1, abreEspaco: true },
  gema: { versoes: 3, eco: 0.3, respiro: 0.06, varia: 0.07, grupo: "gema" },
  nivel: { versoes: 1, eco: 0.35, respiro: 0.4, abreEspaco: true },
  carta: { versoes: 1, eco: 0.3, respiro: 0.2, abreEspaco: true },
  cura: { versoes: 1, eco: 0.35, respiro: 0.5, abreEspaco: true },
  chegaGuardiao: { versoes: 1, eco: 0.6, respiro: 2, abreEspaco: true },
  chegaLorde: { versoes: 1, eco: 0.6, respiro: 2, abreEspaco: true },
  roda: { versoes: 1, eco: 0.4, respiro: 0.3, varia: 0.04, grupo: "ataque" },
  redemoinho: { versoes: 1, eco: 0.4, respiro: 0.5, varia: 0.03, grupo: "ataque" },
  vitoria: { versoes: 1, eco: 0.5, respiro: 2, abreEspaco: true },
  repulsa: { versoes: 1, eco: 0.5, respiro: 0.4, abreEspaco: true },
  semear: { versoes: 1, eco: 0.3, respiro: 0.25, varia: 0.08, grupo: "ataque" },
  respingo: { versoes: 1, eco: 0.3, respiro: 0.2, varia: 0.08, grupo: "ataque" },
  mitose: { versoes: 2, eco: 0.35, respiro: 0.3, varia: 0.08, grupo: "morte" },
  reflexo: { versoes: 1, eco: 0.4, respiro: 0.15, varia: 0.05, grupo: "golpe" },
  corte: { versoes: 1, eco: 0.45, respiro: 0.3, varia: 0.04, grupo: "ataque" },
  renascer: { versoes: 1, eco: 0.6, respiro: 1, abreEspaco: true },
} satisfies Record<string, Receita>;

/** Sons que se repetem sem parar: o ambiente, o vento da nevasca e as músicas. */
export const LACOS = ["caverna", "gotas", "vento", "explorar", "chefao"] as const;

export type NomeDoSom = keyof typeof RECEITAS;
export type NomeDoLaco = (typeof LACOS)[number];
