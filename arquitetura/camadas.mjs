// A arquitetura do jogo em dados. O lint (regras.mjs) e a estrutura (estrutura.mjs) leem daqui.

/** Para cada pasta de src: de quais pastas e pacotes ela pode importar. */
export const CAMADAS = {
  componentes: { pastas: [], pacotes: [] },
  mundo: { pastas: ["componentes"], pacotes: ["miniplex"] },
  calculo: { pastas: ["componentes"], pacotes: [] },
  entidades: { pastas: ["componentes", "mundo", "calculo"], pacotes: [] },
  sistemas: { pastas: ["componentes", "mundo", "calculo", "entidades"], pacotes: [] },
  entrada: { pastas: ["mundo"], pacotes: [] },
  render: { pastas: ["componentes", "mundo", "calculo"], pacotes: ["three"] },
  hud: { pastas: ["componentes", "mundo"], pacotes: [] },
};

/** Camadas que rodam sem navegador. */
export const PURAS = ["componentes", "mundo", "calculo", "entidades", "sistemas"];

/** Camadas que só leem o mundo. */
export const SO_LEITURA = ["render", "hud"];

/** A função que um arquivo de sistemas/ exporta: chase-player.ts exporta chasePlayerSystem. */
export const nomeDoSistema = (base) => `${base.replace(/-(.)/g, (_, letra) => letra.toUpperCase())}System`;

/** Arquivos permitidos direto em src. */
export const RAIZ = ["main.ts", "schedule.ts"];
