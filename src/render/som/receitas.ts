import { CHEGADA } from "../../calculo/chefe";
import { BATIDAS, ESTOURO, PANCADAS, PUXOES, ROMPE, URRO } from "../guardiao/chegada";
import { baque, type Bancada, bolhas, pedacos, ressoar, sino, sopro, tom, vento, voz } from "./sintese";

/*
 * Os sons do jogo, montados na hora: nenhum arquivo. A paleta segue o tema: a arcanista é cristal e
 * ar; a Tormenta é carne, osso e metal rachado. Tudo o que tem nota está em ré, para as gemas, o
 * nível, a cura e a vitória combinarem entre si quando tocam juntos.
 */

export interface Receita {
  /** Quantos segundos o som tem. */
  segundos: number;
  /** O pico, de 0 a 1: é aqui que se acerta o equilíbrio entre os sons. */
  volume: number;
  /** Quanto vai para o eco da masmorra, de 0 a 1. */
  eco: number;
  /** Quantas versões ficam prontas: o que se repete muito precisa de mais, para não virar metralhadora. */
  versoes?: number;
  /** Segundos em que ele não toca de novo. */
  respiro?: number;
  /** Quanto a altura varia de uma vez para outra. */
  varia?: number;
  /** Baixa os sons miúdos por um instante, para este aparecer. */
  abreEspaco?: boolean;
  montar: (b: Bancada) => void;
}

/** O vento da nevasca: segundos até recomeçar, e quanto do fim se mistura com o começo para esconder a emenda. */
const VOLTA_DO_VENTO = 6;
export const EMENDA = 0.6;

/** Notas em hertz. */
const RE = 293.66;
const FA_S = 369.99;
const LA = 440;
/** As proporções de um sino de verdade, e as de um sino rachado. */
const BRONZE = [0.5, 1, 1.19, 1.5, 2, 2.74, 3.76] as const;
const RACHADO = [0.5, 1, 1.07, 1.41, 1.93, 2.63, 3.31] as const;
const VIDRO = [1, 2.32, 4.25, 6.63] as const;

export const RECEITAS = {
  /** Estrela Arcana: um sopro e um cristal que cai de leve. Toca o tempo todo, então é curta e macia. */
  estrela: {
    segundos: 0.3, volume: 0.13, eco: 0.12, versoes: 4, respiro: 0.05, varia: 0.05,
    montar: (b) => {
      sopro(b, { por: [2600, 5200, 1800], q: 0.8, ataque: 0.008, dura: 0.09, volume: 0.35 });
      sino(b, { nota: RE * 3, razao: 2, brilho: 1.2, dura: 0.16, volume: 0.4 });
      tom(b, { de: 760, ate: 300, dura: 0.09, volume: 0.45 });
    },
  },
  /** Adaga Mental: a lâmina corta o ar e fica um fio de metal. */
  adaga: {
    segundos: 0.4, volume: 0.15, eco: 0.15, versoes: 4, respiro: 0.05, varia: 0.06,
    montar: (b) => {
      sopro(b, { por: [900, 5200, 1500], q: 1.6, ataque: 0.03, dura: 0.14, volume: 0.9 });
      sino(b, { em: 0.02, nota: 1870, razao: 1.41, brilho: 0.8, dura: 0.22, volume: 0.14 });
      tom(b, { de: 340, ate: 180, dura: 0.12, volume: 0.25 });
    },
  },
  /** A estrela bate: um toque seco e um caquinho de luz. */
  acerto: {
    segundos: 0.2, volume: 0.17, eco: 0.05, versoes: 4, respiro: 0.045, varia: 0.08,
    montar: (b) => {
      tom(b, { de: 260, ate: 95, escorrega: 0.04, dura: 0.09, volume: 0.8 });
      sopro(b, { por: [2400, 900], q: 0.9, dura: 0.05, volume: 0.7 });
      sino(b, { nota: RE * 4, razao: 1.5, brilho: 1, dura: 0.08, volume: 0.13 });
    },
  },
  /** A adaga crava: carne, lâmina e o zunido na cabeça de quem ficou paralisado. */
  cravar: {
    segundos: 0.5, volume: 0.2, eco: 0.15, versoes: 4, respiro: 0.05, varia: 0.06,
    montar: (b) => {
      tom(b, { de: 300, ate: 80, escorrega: 0.04, dura: 0.12, volume: 0.8 });
      sopro(b, { por: [3800, 1200], q: 0.8, dura: 0.05, volume: 0.9 });
      ressoar(b, 1240, [1, 1.48, 2.37], { dura: 0.24, volume: 0.13 });
      tom(b, { em: 0.03, ataque: 0.03, de: 587, ate: 554, dura: 0.3, volume: 0.13 });
      tom(b, { em: 0.03, ataque: 0.03, de: 598, ate: 540, dura: 0.3, volume: 0.13 });
    },
  },
  /** O frio da nevasca mordendo: quase só um chiado de neve. */
  friagem: {
    segundos: 0.25, volume: 0.09, eco: 0.1, versoes: 4, respiro: 0.12, varia: 0.1,
    montar: (b) => {
      sopro(b, { por: [5200, 3400], q: 1.2, ataque: 0.01, dura: 0.12, volume: 0.6 });
      pedacos(b, 0, 5, 0.1, [3500, 8000], 0.7);
    },
  },
  /** Congelou: o gelo fecha estalando, com um brilho no fim. */
  congelar: {
    segundos: 0.7, volume: 0.2, eco: 0.3, versoes: 3, respiro: 0.09, varia: 0.08,
    montar: (b) => {
      pedacos(b, 0, 14, 0.16, [2200, 7500], 0.8);
      sopro(b, { por: [1500, 6500], q: 1, ataque: 0.08, dura: 0.1, volume: 0.4 });
      ressoar(b, 1760, VIDRO, { em: 0.12, dura: 0.4, volume: 0.16 });
      sino(b, { em: 0.12, nota: RE * 6, razao: 2.7, brilho: 0.7, dura: 0.3, volume: 0.12 });
    },
  },
  /** Penitente: osso e pedra se partindo, e o gemido que se solta. */
  mortePenitente: {
    segundos: 0.5, volume: 0.24, eco: 0.2, versoes: 4, respiro: 0.05, varia: 0.1,
    montar: (b) => {
      baque(b, 0, 0.7, 58, 0.16);
      pedacos(b, 0, 9, 0.16, [500, 2600], 0.9);
      voz(b, { em: 0.01, ataque: 0.03, dura: 0.3, por: [170, 135, 78], boca: [480, 900, 2300], rouca: 0.35, volume: 0.75 });
    },
  },
  /** Querubim: porcelana estilhaçada. */
  morteQuerubim: {
    segundos: 0.5, volume: 0.2, eco: 0.25, versoes: 4, respiro: 0.05, varia: 0.12,
    montar: (b) => {
      sopro(b, { por: [5200, 2400], q: 0.7, dura: 0.05, volume: 0.8 });
      ressoar(b, 1050 + Math.random() * 300, VIDRO, { dura: 0.22, volume: 0.3 });
      pedacos(b, 0.02, 10, 0.24, [2200, 6500], 0.8);
      voz(b, { ataque: 0.01, dura: 0.16, por: [620, 700, 330], boca: [900, 2300], rouca: 0.15, volume: 0.35 });
    },
  },
  /** Sino: o bronze racha e badala torto uma última vez. */
  morteSino: {
    segundos: 1.7, volume: 0.34, eco: 0.35, versoes: 2, respiro: 0.12, varia: 0.05,
    montar: (b) => {
      baque(b, 0, 0.8, 46, 0.3);
      ressoar(b, 196, RACHADO, { dura: 1.35, volume: 0.36 });
      sopro(b, { por: [3000, 700], q: 0.8, dura: 0.08, volume: 0.6 });
      pedacos(b, 0.05, 12, 0.4, [400, 2200], 0.4);
    },
  },
  /** Semeador: a bolsa estoura, molhada. */
  morteSemeador: {
    segundos: 0.8, volume: 0.3, eco: 0.15, versoes: 2, respiro: 0.08, varia: 0.08,
    montar: (b) => {
      baque(b, 0, 0.8, 50, 0.22);
      sopro(b, { por: [500, 1900, 350], q: 1.4, ataque: 0.012, dura: 0.28, volume: 1 });
      bolhas(b, 0.06, 9, 0.35, 260, 0.4);
      voz(b, { ataque: 0.02, dura: 0.35, por: [210, 150, 60], boca: [420, 1100], rouca: 0.8, volume: 0.5 });
    },
  },
  /** Água-viva: um "blup" fundo e uma aura que se desfaz. */
  morteViva: {
    segundos: 0.9, volume: 0.25, eco: 0.35, versoes: 3, respiro: 0.07, varia: 0.12,
    montar: (b) => {
      tom(b, { ataque: 0.01, de: 130, ate: 420, dura: 0.14, volume: 0.8 });
      sopro(b, { por: [900, 300], q: 1.5, ataque: 0.01, dura: 0.2, volume: 0.7 });
      bolhas(b, 0.08, 7, 0.3, 480, 0.3);
      sino(b, { em: 0.05, ataque: 0.03, nota: RE * 2, razao: 1.01, brilho: 0.6, dura: 0.6, volume: 0.2 });
    },
  },
  /** Escaravelho: a casca racha, ele range, e o peso tomba de costas. */
  morteEscaravelho: {
    segundos: 2.1, volume: 0.38, eco: 0.3, varia: 0.04,
    montar: (b) => {
      baque(b, 0, 0.6, 60, 0.2);
      pedacos(b, 0, 16, 0.2, [600, 3200], 0.9);
      voz(b, { em: 0.08, ataque: 0.05, dura: 0.7, por: [95, 140, 48], boca: [700, 1500, 2900], rouca: 1, volume: 0.5 });
      baque(b, 0.95, 1, 38, 0.5);
      pedacos(b, 0.97, 16, 0.6, [250, 1600], 0.5);
      sopro(b, { em: 1, por: [2600, 5200], q: 0.7, ataque: 0.2, dura: 0.7, volume: 0.14 });
    },
  },
  /** Guardião: urra, incha e estoura no instante em que o corpo estoura na tela. */
  morteGuardiao: {
    segundos: 4, volume: 0.62, eco: 0.35, abreEspaco: true,
    montar: (b) => {
      voz(b, { ataque: 0.05, dura: 1.3, por: [120, 165, 70], boca: [520, 1050, 2500], rouca: 0.9, volume: 0.7 });
      voz(b, { em: 1, ataque: ESTOURO - 1.05, dura: 0.05, por: [60, 90, 210], boca: [380, 900, 1900], rouca: 1, volume: 0.6 });
      sopro(b, { em: 0.9, por: [200, 1800], q: 1.2, ataque: ESTOURO - 0.95, dura: 0.05, volume: 0.4 });
      baque(b, ESTOURO, 1.3, 34, 1.2);
      sopro(b, { em: ESTOURO, tipo: "lowpass", por: [5000, 300, 90], ataque: 0.004, dura: 1.1, volume: 0.9 });
      pedacos(b, ESTOURO + 0.08, 34, 1.4, [250, 1900], 0.45);
      bolhas(b, ESTOURO + 0.1, 14, 0.9, 210, 0.22);
    },
  },
  /** Lorde: o relógio perde o passo, as engrenagens gritam e tudo desaba. */
  morteLorde: {
    segundos: 3.2, volume: 0.55, eco: 0.45, abreEspaco: true,
    montar: (b) => {
      ressoar(b, 311, RACHADO, { dura: 1.8, volume: 0.35 });
      voz(b, { ataque: 0.04, dura: 1.2, por: [260, 310, 90], boca: [800, 1700, 3100], rouca: 0.7, volume: 0.4 });
      for (const [i, em] of [0.1, 0.28, 0.52, 0.84, 1.26, 1.8].entries()) tique(b, em, 0.7 - i * 0.06, 1 - i * 0.07);
      baque(b, 2.05, 1.1, 36, 0.8);
      pedacos(b, 2.05, 26, 0.8, [500, 3800], 0.45);
    },
  },
  /** O Coração da Tormenta se rompe: dá a última batida e murcha. */
  morteCoracao: {
    segundos: 2, volume: 0.58, eco: 0.4, abreEspaco: true,
    montar: (b) => {
      baque(b, 0, 1.2, 40, 0.6);
      sopro(b, { por: [600, 2200, 250], q: 1.1, ataque: 0.01, dura: 0.5, volume: 0.9 });
      voz(b, { em: 0.05, ataque: 0.1, dura: 1, por: [150, 95, 42], boca: [450, 950], rouca: 0.6, volume: 0.6 });
      bolhas(b, 0.1, 16, 0.8, 240, 0.25);
    },
  },
  /** A arcanista se fere: pancada no peito, e um cristal que trinca. Precisa furar qualquer barulho. */
  dor: {
    segundos: 0.7, volume: 0.5, eco: 0.2, versoes: 3, respiro: 0.2, varia: 0.04, abreEspaco: true,
    montar: (b) => {
      baque(b, 0, 1, 52, 0.3);
      sopro(b, { por: [1800, 500], q: 0.7, dura: 0.14, volume: 1.4 });
      ressoar(b, 932, [1, 1.06, 2.4, 3.1], { em: 0.01, dura: 0.4, volume: 0.36 });
    },
  },
  /** Fim da partida: tudo cai, e um sino fúnebre dobra duas vezes. */
  fim: {
    segundos: 5, volume: 0.6, eco: 0.55, abreEspaco: true,
    montar: (b) => {
      baque(b, 0, 1.1, 38, 0.9);
      sopro(b, { por: [2500, 250], q: 0.8, dura: 0.9, volume: 0.4 });
      tom(b, { onda: "sawtooth", de: RE, ate: RE / 4, dura: 1.6, abafa: 700, volume: 0.35 });
      for (const [em, volume] of [[0.7, 0.42], [2.3, 0.26]] as const) ressoar(b, RE / 2, BRONZE, { em, dura: 2.4, volume });
      for (const nota of [RE / 2, 174.61, 220]) tom(b, { em: 0.7, ataque: 0.7, onda: "triangle", de: nota, dura: 3.2, abafa: 900, volume: 0.13 });
    },
  },
  /** Gema: uma gotinha de cristal. Quem toca sobe a nota quando elas vêm em sequência. */
  gema: {
    segundos: 0.4, volume: 0.14, eco: 0.2, respiro: 0.045,
    montar: (b) => {
      sino(b, { nota: RE * 2, razao: 3, brilho: 1.1, dura: 0.3, volume: 0.6 });
      tom(b, { de: RE * 4, dura: 0.12, volume: 0.25 });
    },
  },
  /** Nível: um arpejo de harpa que se abre num acorde. */
  nivel: {
    segundos: 2.2, volume: 0.42, eco: 0.5, abreEspaco: true,
    montar: (b) => {
      for (const [i, nota] of [RE, FA_S, LA, RE * 2, FA_S * 2, LA * 2].entries()) {
        sino(b, { em: i * 0.065, nota, razao: 2, brilho: 1.3, dura: 1.3 - i * 0.1, volume: 0.34 });
      }
      for (const nota of [RE / 2, LA / 2, RE, FA_S]) tom(b, { em: 0.1, ataque: 0.25, onda: "triangle", de: nota, dura: 1.5, abafa: 1400, volume: 0.13 });
      sopro(b, { em: 0.1, tipo: "highpass", por: [5000, 9000], ataque: 0.3, dura: 0.8, volume: 0.05 });
    },
  },
  /** A carta escolhida: o papel vira e o feitiço assenta. */
  carta: {
    segundos: 1.1, volume: 0.32, eco: 0.35,
    montar: (b) => {
      sopro(b, { por: [1200, 4800, 2200], q: 0.9, ataque: 0.04, dura: 0.12, volume: 0.7 });
      baque(b, 0.12, 0.45, 73.4, 0.3);
      for (const nota of [RE, LA, RE * 2]) sino(b, { em: 0.12, nota, razao: 2, brilho: 1, dura: 0.8, volume: 0.3 });
    },
  },
  /** Coração pego: tum-tum, e duas notas quentes que sobem. */
  cura: {
    segundos: 1.3, volume: 0.38, eco: 0.35,
    montar: (b) => {
      baque(b, 0, 0.7, 55, 0.14);
      baque(b, 0.16, 0.5, 50, 0.16);
      for (const [em, nota] of [[0.06, LA], [0.2, RE * 2]] as const) {
        sino(b, { em, ataque: 0.012, nota, razao: 1, brilho: 0.8, dura: 0.9, volume: 0.42 });
        tom(b, { em, ataque: 0.03, onda: "triangle", de: nota / 2, dura: 0.6, abafa: 1200, volume: 0.2 });
      }
    },
  },
  /** A chegada do Guardião. Os instantes vêm da animação, para o som cair junto com a imagem. */
  chegaGuardiao: {
    segundos: 7.2, volume: 0.75, eco: 0.35, abreEspaco: true,
    montar: (b) => {
      sopro(b, { tipo: "lowpass", por: [70, 160, 220], ataque: ROMPE, dura: 1.4, volume: 0.9 });
      for (const [i, em] of PANCADAS.entries()) {
        baque(b, em, 0.75 + i * 0.12, 40, 0.4);
        pedacos(b, em, 10, 0.3, [300, 1800], 0.35);
      }
      baque(b, ROMPE, 1.3, 32, 1.1);
      sopro(b, { em: ROMPE, tipo: "lowpass", por: [4200, 500, 100], dura: 1.3, volume: 0.8 });
      pedacos(b, ROMPE + 0.05, 34, 1.3, [220, 2000], 0.4);
      for (const em of BATIDAS) {
        tom(b, { em, de: 150, ate: 48, escorrega: 0.06, dura: 0.2, volume: 0.4 });
        sopro(b, { em, por: [900, 380], q: 1, dura: 0.12, volume: 0.45 });
      }
      for (const em of PUXOES) {
        voz(b, { em, ataque: 0.16, dura: 0.4, por: [52, 74, 46], boca: [300, 720, 1300], rouca: 0.9, volume: 0.5 });
        sopro(b, { em, por: [260, 620, 300], q: 1.4, ataque: 0.2, dura: 0.3, volume: 0.5 });
        baque(b, em + 0.36, 0.55, 38, 0.3);
      }
      urrar(b, URRO);
    },
  },
  /** A chegada do Lorde: ele desce com os anéis disparados, freia tique a tique, e a hora bate. */
  chegaLorde: {
    segundos: 8, volume: 0.62, eco: 0.5, abreEspaco: true,
    montar: (b) => {
      sopro(b, { por: [2600, 900, 320], q: 2.5, ataque: 0.5, dura: 4.2, volume: 0.55 });
      for (const nota of [RE / 4, 103.83, RE / 2 + 1.5]) tom(b, { onda: "sawtooth", ataque: 1.8, de: nota * 1.5, ate: nota, escorrega: 4, dura: 4.4, abafa: 420, volume: 0.22 });
      // Os tiques vão ficando mais espaçados e mais fortes até a parada.
      for (let em = 0.25, passo = 0.075, i = 0; em < CHEGADA - 0.75; em += passo, passo *= 1.115, i++) {
        tique(b, em, 0.3 + (em / CHEGADA) * 0.5, i % 2 === 0 ? 1 : 0.8);
      }
      const hora = CHEGADA - 0.45;
      baque(b, hora, 1, 36, 0.8);
      ressoar(b, RE / 2, BRONZE, { em: hora, dura: 2.2, volume: 0.6 });
      sopro(b, { em: hora - 0.4, por: [900, 5200], q: 1.2, ataque: 0.38, dura: 0.08, volume: 0.4 });
    },
  },
  /** A roda de balas: o Guardião se contrai e cospe tudo de uma vez. */
  roda: {
    segundos: 0.7, volume: 0.4, eco: 0.2, versoes: 2, varia: 0.05,
    montar: (b) => {
      baque(b, 0, 0.9, 44, 0.3);
      sopro(b, { por: [350, 1700, 420], q: 1.3, ataque: 0.015, dura: 0.26, volume: 0.9 });
      voz(b, { ataque: 0.02, dura: 0.3, por: [110, 150, 58], boca: [420, 980], rouca: 0.9, volume: 0.55 });
    },
  },
  /** O redemoinho: uma tosse só, e as levas saindo em roda, uma depois da outra. */
  redemoinho: {
    segundos: 1.7, volume: 0.4, eco: 0.25,
    montar: (b) => {
      baque(b, 0, 0.8, 40, 0.35);
      sopro(b, { por: [300, 1500, 500], q: 1.6, ataque: 0.2, dura: 1.2, volume: 0.35 });
      for (let i = 0; i < 12; i++) {
        const em = i * 0.1;
        tom(b, { em, de: 230 + i * 9, ate: 80, escorrega: 0.06, dura: 0.1, volume: 0.45 });
        sopro(b, { em, por: [700 + i * 90, 400], q: 1.6, dura: 0.08, volume: 0.6 });
      }
    },
  },
  /** O Semeador cospe a bolota: um arroto curto e molhado. */
  semear: {
    segundos: 0.4, volume: 0.17, eco: 0.1, versoes: 3, respiro: 0.08, varia: 0.12,
    montar: (b) => {
      voz(b, { ataque: 0.015, dura: 0.16, por: [90, 160, 110], boca: [380, 850], rouca: 0.7, volume: 0.8 });
      sopro(b, { em: 0.05, por: [600, 1600], q: 1.6, ataque: 0.01, dura: 0.08, volume: 0.6 });
      bolhas(b, 0.04, 3, 0.1, 320, 0.3);
    },
  },
  /** A bolota cai: um tapa encharcado. */
  respingo: {
    segundos: 0.55, volume: 0.22, eco: 0.12, versoes: 3, respiro: 0.08, varia: 0.1,
    montar: (b) => {
      baque(b, 0, 0.6, 60, 0.12);
      sopro(b, { por: [1500, 450], q: 0.8, dura: 0.18, volume: 0.9 });
      bolhas(b, 0.05, 6, 0.25, 420, 0.28);
    },
  },
  /** A água-viva se parte: a pele estica e solta em duas bolhas, uma para cada lado da escala. */
  mitose: {
    segundos: 0.7, volume: 0.24, eco: 0.3, versoes: 2, respiro: 0.08, varia: 0.08,
    montar: (b) => {
      sopro(b, { por: [350, 1300], q: 2.2, ataque: 0.12, dura: 0.05, volume: 0.6 });
      tom(b, { em: 0.13, ataque: 0.006, de: 240, ate: 560, dura: 0.13, volume: 0.6 });
      tom(b, { em: 0.22, ataque: 0.006, de: 320, ate: 760, dura: 0.13, volume: 0.5 });
      bolhas(b, 0.16, 5, 0.25, 520, 0.2);
    },
  },
  /** A pá devolve o tiro: metal grosso, e o assobio de quem voltou. */
  reflexo: {
    segundos: 0.8, volume: 0.24, eco: 0.3, versoes: 3, respiro: 0.06, varia: 0.07,
    montar: (b) => {
      sopro(b, { por: [5000, 2500], q: 0.7, dura: 0.025, volume: 0.8 });
      ressoar(b, 620, [1, 1.59, 2.41, 3.37, 4.66], { dura: 0.45, volume: 0.35 });
      tom(b, { em: 0.02, de: 2300, ate: 1200, dura: 0.2, volume: 0.1 });
    },
  },
  /** As foices descem: o ar rasga, o fio canta e a ponta risca o chão. */
  corte: {
    segundos: 0.9, volume: 0.42, eco: 0.35, versoes: 2, varia: 0.06,
    montar: (b) => {
      sopro(b, { por: [700, 6000, 900], q: 1.1, ataque: 0.05, dura: 0.24, volume: 1 });
      ressoar(b, 1480, [1, 1.34, 2.09, 2.87], { em: 0.05, dura: 0.5, volume: 0.16 });
      baque(b, 0.07, 0.6, 50, 0.2);
      pedacos(b, 0.08, 9, 0.2, [1500, 5500], 0.35);
    },
  },
  /** O Lorde volta: o tempo é puxado para trás e a hora bate de novo. */
  renascer: {
    segundos: 3, volume: 0.55, eco: 0.5, abreEspaco: true,
    montar: (b) => {
      sopro(b, { por: [250, 4500], q: 1.3, ataque: 0.75, dura: 0.05, volume: 0.6 });
      tom(b, { onda: "sawtooth", ataque: 0.75, de: 45, ate: 180, dura: 0.05, abafa: 900, volume: 0.6 });
      for (let i = 0; i < 9; i++) tique(b, 0.75 - 0.72 * 0.7 ** i, 0.35, 1 + i * 0.05);
      baque(b, 0.8, 1.1, 38, 0.7);
      ressoar(b, RE / 2, RACHADO, { em: 0.8, dura: 1.7, volume: 0.4 });
    },
  },
  /** O chefe joga a arcanista longe: um tambor de carne. */
  repulsa: {
    segundos: 0.7, volume: 0.45, eco: 0.25, versoes: 2, respiro: 0.15, varia: 0.05,
    montar: (b) => {
      baque(b, 0, 1.2, 40, 0.4);
      tom(b, { onda: "triangle", de: 85, ate: 240, dura: 0.16, volume: 0.4 });
      sopro(b, { em: 0.03, por: [500, 2400], q: 0.9, ataque: 0.06, dura: 0.2, volume: 0.6 });
    },
  },
  /** O chefe caiu de vez: a Tormenta recua num acorde que abre como céu. */
  vitoria: {
    segundos: 5, volume: 0.55, eco: 0.55, abreEspaco: true,
    montar: (b) => {
      baque(b, 0, 0.6, 36.7, 0.7);
      for (const nota of [RE / 2, LA / 2, RE, FA_S, LA]) {
        tom(b, { ataque: 0.5, onda: "sawtooth", de: nota, dura: 3.6, abafa: 1100, volume: 0.09 });
        tom(b, { ataque: 0.5, onda: "sawtooth", de: nota * 1.004, dura: 3.6, abafa: 1100, volume: 0.09 });
      }
      for (const [i, nota] of [RE, LA, RE * 2, FA_S * 2, LA * 2, RE * 4].entries()) {
        sino(b, { em: 0.1 + i * 0.14, nota, razao: 2, brilho: 1.4, dura: 1.9, volume: 0.27 });
      }
      ressoar(b, RE, BRONZE, { em: 0.94, dura: 2.6, volume: 0.16 });
    },
  },
  /** O vento da nevasca, em volta da arcanista. Toca emendado, enquanto ela tiver o Pulso Glacial. */
  vento: {
    segundos: VOLTA_DO_VENTO + EMENDA, volume: 0.1, eco: 0,
    montar: (b) => {
      vento(b, VOLTA_DO_VENTO, [420, 700, 380, 620], 1.6, 1);
      vento(b, VOLTA_DO_VENTO, [1500, 2300, 1300, 2600, 1700], 3, 0.35);
      vento(b, VOLTA_DO_VENTO, [5200, 6800, 5600], 1, 0.1);
    },
  },
} satisfies Record<string, Receita>;

export type NomeDoSom = keyof typeof RECEITAS;

/** Um tique de relógio: madeira, metal e nada depois. */
function tique(b: Bancada, em: number, volume: number, altura: number): void {
  sopro(b, { em, por: [3600 * altura, 2400 * altura], q: 4, dura: 0.025, volume });
  ressoar(b, 1150 * altura, [1, 2.76], { em, dura: 0.06, volume: volume * 0.4 });
}

/** O urro do Guardião: a boca se abre no meio dele. */
function urrar(b: Bancada, em: number): void {
  voz(b, { em, ataque: 0.07, dura: 1.5, por: [95, 138, 120, 52], boca: [560, 1080, 2500], rouca: 1, volume: 1.1 });
  voz(b, { em: em + 0.03, ataque: 0.1, dura: 1.3, por: [190, 262, 210, 90], boca: [820, 1500, 3000], rouca: 0.9, volume: 0.4 });
  sopro(b, { em, por: [700, 1900, 500], q: 0.8, ataque: 0.08, dura: 1.2, volume: 0.35 });
  tom(b, { em, ataque: 0.05, de: 62, ate: 36, dura: 1.2, volume: 0.6 });
}
