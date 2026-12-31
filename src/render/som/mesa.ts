import { GRUPOS, LACOS, type NomeDoGrupo, type NomeDoLaco, type NomeDoSom, type Receita, RECEITAS } from "./receitas";

const AMOSTRAS = 44_100;
/** Quantos sons tocam ao mesmo tempo; passando disso, os miúdos esperam a vez. */
const VOZES = 26;
/** Volume geral, antes do limitador. */
const GERAL = 0.85;
/** Quanto os sons miúdos baixam para um importante aparecer, e em quantos segundos voltam. */
const RECUO = 0.4;
const VOLTA = 0.5;

/** Na multidão, cada som repetido sai mais baixo: quanto por som recente, o mínimo, e em quantos segundos esquece. */
const CANSACO = 0.18;
const CANSADO = 0.45;
const DESCANSO = 1;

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
  /** Sobe ou desce um laço: caverna, vento, música. */
  laco: (nome: NomeDoLaco, volume: number, demora: number) => void;
  ligar: (ligado: boolean) => void;
}

const receitaDe = (nome: NomeDoSom): Receita => RECEITAS[nome];

/** Busca as gravações: primeiro os sons da luta, depois o ambiente e as músicas, que são maiores. */
export async function prepararSons(guardar: (nome: NomeDoSom | NomeDoLaco, versao: AudioBuffer) => void): Promise<void> {
  const ctx = new OfflineAudioContext(1, 1, AMOSTRAS);
  async function buscar(nome: NomeDoSom | NomeDoLaco, versao: number): Promise<void> {
    try {
      const resposta = await fetch(`${import.meta.env.BASE_URL}sons/${nome}-${versao}.mp3`);
      if (resposta.ok) guardar(nome, await ctx.decodeAudioData(await resposta.arrayBuffer()));
    } catch {
      /* sem esta gravação, o jogo segue com as outras */
    }
  }
  const nomes = Object.keys(RECEITAS) as NomeDoSom[];
  await Promise.all(nomes.flatMap((nome) => Array.from({ length: receitaDe(nome).versoes }, (_, i) => buscar(nome, i + 1))));
  for (const nome of LACOS) await buscar(nome, 1);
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

/** A vez de uma família de sons: quantos tocam agora, quando cabe outro e quanto ela já soou há pouco. */
interface Vez {
  tocando: number;
  livre: number;
  recentes: number;
  ultimo: number;
}

/** Liga tudo: sons miúdos e importantes, o eco, o volume geral e um limitador que impede de estourar. */
export function criarMesa(ctx: BaseAudioContext, sons: ReadonlyMap<NomeDoSom | NomeDoLaco, readonly AudioBuffer[]>): Mesa {
  const limite = new DynamicsCompressorNode(ctx, { threshold: -9, knee: 6, ratio: 12, attack: 0.002, release: 0.18 });
  const geral = new GainNode(ctx, { gain: GERAL });
  const miudos = new GainNode(ctx);
  const eco = new ConvolverNode(ctx, { buffer: criarEco(ctx) });
  miudos.connect(geral);
  eco.connect(geral);
  geral.connect(limite).connect(ctx.destination);

  const liberado = new Map<NomeDoSom, number>();
  const vezes = new Map<NomeDoGrupo, Vez>();
  let tocando = 0;

  /** Pede a vez na família: devolve o volume com que o som sai, ou zero se é melhor calar. */
  function pedirVez(grupo: NomeDoGrupo, agora: number): number {
    const { vozes, respiro } = GRUPOS[grupo];
    const vez = vezes.get(grupo) ?? { tocando: 0, livre: 0, recentes: 0, ultimo: agora };
    vezes.set(grupo, vez);
    if (vez.tocando >= vozes || agora < vez.livre) return 0;
    vez.recentes *= Math.exp((vez.ultimo - agora) / DESCANSO);
    const volume = Math.max(CANSADO, 1 / (1 + CANSACO * vez.recentes));
    vez.recentes += 1;
    vez.ultimo = agora;
    vez.livre = agora + respiro;
    vez.tocando += 1;
    return volume;
  }
  const lacos = new Map<NomeDoLaco, { no: GainNode; volume: number }>();

  return {
    tocar: ({ nome, atraso = 0, altura = 1, perto: distancia = 1, lado = 0 }) => {
      const { eco: quantoEco, respiro, varia = 0, abreEspaco = false, grupo } = receitaDe(nome);
      const agora = ctx.currentTime;
      const versoes = sons.get(nome);
      const buffer = versoes?.[Math.floor(Math.random() * versoes.length)];
      if (!buffer || agora < (liberado.get(nome) ?? 0) || (tocando >= VOZES && !abreEspaco)) return;
      const cabe = grupo ? pedirVez(grupo, agora) : 1;
      if (cabe === 0) return;
      const perto = abreEspaco ? 1 : distancia * cabe; // o que é importante se ouve de qualquer lugar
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
        const vez = grupo && vezes.get(grupo);
        if (vez) vez.tocando -= 1;
        for (const no of [fonte, volume, palco, envio]) no.disconnect();
      };
      fonte.start(agora + atraso);

      if (abreEspaco) {
        miudos.gain.cancelScheduledValues(agora);
        miudos.gain.setTargetAtTime(RECUO, agora + atraso, 0.015);
        miudos.gain.setTargetAtTime(1, agora + atraso + 0.25, VOLTA / 3);
      }
    },
    laco: (nome, volume, demora) => {
      const ja = lacos.get(nome);
      if ((ja?.volume ?? 0) === volume) return;
      const buffer = sons.get(nome)?.[0];
      if (!buffer) return;
      const no = ja?.no ?? new GainNode(ctx, { gain: 0 });
      if (!ja) {
        const fonte = new AudioBufferSourceNode(ctx, { buffer, loop: true });
        fonte.connect(no).connect(geral);
        fonte.start();
      }
      lacos.set(nome, { no, volume });
      no.gain.cancelScheduledValues(ctx.currentTime);
      no.gain.setTargetAtTime(volume, ctx.currentTime, demora);
    },
    ligar: (ligado) => {
      geral.gain.setTargetAtTime(ligado ? GERAL : 0, ctx.currentTime, 0.02);
    },
  };
}
