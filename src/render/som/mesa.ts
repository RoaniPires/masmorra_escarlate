import { EMENDA, type NomeDoSom, type Receita, RECEITAS } from "./receitas";
import { type Bancada, criarChiado } from "./sintese";

const AMOSTRAS = 44_100;
/** Quantos sons tocam ao mesmo tempo; passando disso, os miúdos esperam a vez. */
const VOZES = 26;
/** Volume geral, antes do limitador. */
const GERAL = 0.85;
/** Quanto os sons miúdos baixam para um importante aparecer, e em quantos segundos voltam. */
const RECUO = 0.4;
const VOLTA = 0.5;

export interface Toque {
  nome: NomeDoSom;
  /** Segundos de espera. */
  atraso?: number;
  /** Multiplica a altura: 2 é uma oitava acima. */
  altura?: number;
  /** De 0 a 1: quanto se ouve, pela distância. */
  perto?: number;
  /** De -1 (esquerda) a 1 (direita). */
  lado?: number;
}

export interface Mesa {
  tocar: (toque: Toque) => void;
  /** Sobe ou desce o vento da nevasca. */
  ventar: (soprando: boolean) => void;
  ligar: (ligado: boolean) => void;
}

const receitaDe = (nome: NomeDoSom): Receita => RECEITAS[nome];

/** Deixa todos os sons montados de antemão, fora do quadro do jogo: na hora, é só apertar o play. */
export async function prepararSons(guardar: (nome: NomeDoSom, versao: AudioBuffer) => void): Promise<void> {
  const chiado = criarChiado(new OfflineAudioContext(1, 1, AMOSTRAS));
  for (const nome of Object.keys(RECEITAS) as NomeDoSom[]) {
    const { versoes = 1 } = receitaDe(nome);
    for (let i = 0; i < versoes; i++) guardar(nome, await assar(nome, chiado));
  }
}

async function assar(nome: NomeDoSom, chiado: AudioBuffer): Promise<AudioBuffer> {
  const { segundos, volume, montar } = receitaDe(nome);
  const ctx = new OfflineAudioContext(1, Math.ceil(segundos * AMOSTRAS), AMOSTRAS);
  const b: Bancada = { ctx, saida: ctx.destination, chiado };
  montar(b);
  const pronto = await ctx.startRendering();
  const dados = pronto.getChannelData(0);
  let pico = 0;
  for (const amostra of dados) pico = Math.max(pico, Math.abs(amostra));
  const ganho = volume / (pico || 1);
  // Os últimos instantes descem até zero, para nenhum som acabar num estalo.
  const saida = nome === "vento" ? 0 : AMOSTRAS * 0.03;
  for (let i = 0; i < dados.length; i++) dados[i] = (dados[i] ?? 0) * ganho * Math.min(1, (dados.length - 1 - i) / (saida || 1));
  return nome === "vento" ? emendar(pronto) : pronto;
}

/** Mistura o fim com o começo, para o som poder se repetir sem emenda. */
function emendar(som: AudioBuffer): AudioBuffer {
  const mistura = Math.round(EMENDA * som.sampleRate);
  const dados = som.getChannelData(0);
  const inteiro = dados.slice(0, dados.length - mistura);
  for (let i = 0; i < mistura; i++) {
    const parte = (i / mistura) * (Math.PI / 2);
    inteiro[i] = (dados[i] ?? 0) * Math.sin(parte) + (dados[inteiro.length + i] ?? 0) * Math.cos(parte);
  }
  const volta = new AudioBuffer({ length: inteiro.length, sampleRate: som.sampleRate });
  volta.copyToChannel(inteiro, 0);
  return volta;
}

/** O eco de um salão de pedra: chiado que se apaga, os agudos primeiro. */
function criarEco(ctx: BaseAudioContext): AudioBuffer {
  const eco = ctx.createBuffer(2, Math.round(ctx.sampleRate * 1.9), ctx.sampleRate);
  for (const canal of [0, 1]) {
    const dados = eco.getChannelData(canal);
    let abafado = 0;
    for (let i = 0; i < dados.length; i++) {
      const t = i / dados.length;
      abafado += (Math.random() * 2 - 1 - abafado) * (0.55 - 0.45 * t);
      dados[i] = abafado * (1 - t) ** 3.5;
    }
  }
  return eco;
}

/** Liga tudo: sons miúdos e importantes, o eco, o volume geral e um limitador que impede de estourar. */
export function criarMesa(ctx: BaseAudioContext, sons: ReadonlyMap<NomeDoSom, readonly AudioBuffer[]>): Mesa {
  const limite = new DynamicsCompressorNode(ctx, { threshold: -9, knee: 6, ratio: 12, attack: 0.002, release: 0.18 });
  const geral = new GainNode(ctx, { gain: GERAL });
  const miudos = new GainNode(ctx);
  const eco = new ConvolverNode(ctx, { buffer: criarEco(ctx) });
  const sopro = new GainNode(ctx, { gain: 0 });
  miudos.connect(geral);
  eco.connect(geral);
  sopro.connect(miudos);
  geral.connect(limite).connect(ctx.destination);

  const liberado = new Map<NomeDoSom, number>();
  let tocando = 0;
  let ventando = false;
  let vento: AudioBufferSourceNode | undefined;

  return {
    tocar: ({ nome, atraso = 0, altura = 1, perto: distancia = 1, lado = 0 }) => {
      const { eco: quantoEco, respiro = 0, varia = 0, abreEspaco = false } = receitaDe(nome);
      const perto = abreEspaco ? 1 : distancia; // o que é importante se ouve de qualquer lugar
      const agora = ctx.currentTime;
      const versoes = sons.get(nome);
      const buffer = versoes?.[Math.floor(Math.random() * versoes.length)];
      if (!buffer || agora < (liberado.get(nome) ?? 0) || (tocando >= VOZES && !abreEspaco)) return;
      liberado.set(nome, agora + respiro);

      const fonte = new AudioBufferSourceNode(ctx, { buffer, playbackRate: altura * (1 + (Math.random() * 2 - 1) * varia) });
      const volume = new GainNode(ctx, { gain: perto });
      const palco = new StereoPannerNode(ctx, { pan: lado });
      fonte.connect(volume).connect(palco).connect(abreEspaco ? geral : miudos);
      // O eco não escuta a distância: o que está longe chega mais pelo salão do que direto.
      const envio = new GainNode(ctx, { gain: quantoEco * Math.sqrt(perto) });
      fonte.connect(envio).connect(eco);
      tocando += 1;
      fonte.onended = () => {
        tocando -= 1;
        for (const no of [fonte, volume, palco, envio]) no.disconnect();
      };
      fonte.start(agora + atraso);

      if (abreEspaco) {
        miudos.gain.cancelScheduledValues(agora);
        miudos.gain.setTargetAtTime(RECUO, agora + atraso, 0.015);
        miudos.gain.setTargetAtTime(1, agora + atraso + 0.25, VOLTA / 3);
      }
    },
    ventar: (soprando) => {
      if (soprando === ventando) return;
      const buffer = sons.get("vento")?.[0];
      if (!buffer) return;
      ventando = soprando;
      if (!vento) {
        vento = new AudioBufferSourceNode(ctx, { buffer, loop: true });
        vento.connect(sopro);
        vento.start();
      }
      sopro.gain.cancelScheduledValues(ctx.currentTime);
      sopro.gain.setTargetAtTime(soprando ? 1 : 0, ctx.currentTime, soprando ? 0.35 : 0.15);
    },
    ligar: (ligado) => {
      geral.gain.setTargetAtTime(ligado ? GERAL : 0, ctx.currentTime, 0.02);
    },
  };
}
