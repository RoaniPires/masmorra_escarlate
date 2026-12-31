/*
 * As peças com que os sons são montados. Cada uma soma uma camada à saída, a partir do segundo "em".
 * Um som bom é a soma de poucas camadas com papéis diferentes: o estalo do começo, o corpo e a cauda.
 */

/** Onde o som é montado: o contexto, a saída e um chiado pronto, dividido por todos. */
export interface Bancada {
  ctx: BaseAudioContext;
  saida: AudioNode;
  chiado: AudioBuffer;
}

/** O desenho do volume no tempo: sobe em "ataque" segundos e morre ao longo de "dura". */
interface Volume {
  em?: number;
  ataque?: number;
  dura: number;
  volume: number;
}

/** Segundos de chiado prontos: cada camada começa num ponto sorteado dele. */
const CHIADO = 3;

export function criarChiado(ctx: BaseAudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * CHIADO, ctx.sampleRate);
  const dados = buffer.getChannelData(0);
  for (let i = 0; i < dados.length; i++) dados[i] = Math.random() * 2 - 1;
  return buffer;
}

function envelope({ ctx }: Bancada, { em = 0, ataque = 0.002, dura, volume }: Volume): GainNode {
  const ganho = ctx.createGain();
  ganho.gain.setValueAtTime(0, 0);
  ganho.gain.setValueAtTime(0, em);
  ganho.gain.linearRampToValueAtTime(volume, em + ataque);
  ganho.gain.exponentialRampToValueAtTime(volume * 0.001, em + ataque + dura);
  ganho.gain.linearRampToValueAtTime(0, em + ataque + dura + 0.005);
  return ganho;
}

function filtro({ ctx }: Bancada, tipo: BiquadFilterType, hertz: number, q: number): BiquadFilterNode {
  const no = ctx.createBiquadFilter();
  no.type = tipo;
  no.frequency.value = hertz;
  no.Q.value = q;
  return no;
}

interface Tom extends Volume {
  onda?: OscillatorType;
  de: number;
  ate?: number;
  /** Em quanto tempo a altura escorrega de "de" até "ate". Sem isso, a duração inteira. */
  escorrega?: number;
  /** Corta os agudos acima disto, em hertz: tira o som de campainha das ondas ricas. */
  abafa?: number;
}

/** Uma nota, parada ou escorregando. */
export function tom(b: Bancada, t: Tom): void {
  const { em = 0, ataque = 0.002, dura, onda = "sine", de, ate = de, escorrega = ataque + dura, abafa } = t;
  const oscilador = b.ctx.createOscillator();
  oscilador.type = onda;
  oscilador.frequency.setValueAtTime(de, em);
  oscilador.frequency.exponentialRampToValueAtTime(ate, em + escorrega);
  const volume = envelope(b, t);
  if (abafa === undefined) oscilador.connect(volume);
  else oscilador.connect(filtro(b, "lowpass", abafa, 0.7)).connect(volume);
  volume.connect(b.saida);
  oscilador.start(em);
  oscilador.stop(em + ataque + dura + 0.01);
}

interface Sopro extends Volume {
  tipo?: BiquadFilterType;
  /** O filtro caminha por estes hertz ao longo do som: é o que dá o "fuuu" e o "tchá". */
  por: readonly number[];
  q?: number;
}

/** Chiado filtrado: vento, pano, pedra, água e carne são todos isto, com filtros diferentes. */
export function sopro(b: Bancada, s: Sopro): void {
  const { em = 0, ataque = 0.002, dura, tipo = "bandpass", por, q = 1 } = s;
  const fonte = b.ctx.createBufferSource();
  fonte.buffer = b.chiado;
  fonte.loop = true;
  const passa = filtro(b, tipo, por[0] ?? 1000, q);
  passa.frequency.setValueAtTime(por[0] ?? 1000, em);
  for (const [i, hertz] of por.entries()) {
    if (i > 0) passa.frequency.exponentialRampToValueAtTime(hertz, em + ((ataque + dura) * i) / (por.length - 1));
  }
  fonte.connect(passa).connect(envelope(b, s)).connect(b.saida);
  fonte.start(em, Math.random() * CHIADO);
  fonte.stop(em + ataque + dura + 0.01);
}

/** Um vento sem começo nem fim: chiado de volume parado, com o filtro indo e voltando ao mesmo lugar. */
export function vento(b: Bancada, segundos: number, por: readonly number[], q: number, volume: number): void {
  const fonte = b.ctx.createBufferSource();
  fonte.buffer = b.chiado;
  fonte.loop = true;
  const passa = filtro(b, "bandpass", por[0] ?? 1000, q);
  passa.frequency.setValueAtTime(por[0] ?? 1000, 0);
  for (const [i, hertz] of [...por.slice(1), por[0] ?? 1000].entries()) {
    passa.frequency.exponentialRampToValueAtTime(hertz, (segundos * (i + 1)) / por.length);
  }
  const ganho = b.ctx.createGain();
  ganho.gain.value = volume;
  fonte.connect(passa).connect(ganho).connect(b.saida);
  fonte.start(0, Math.random() * CHIADO);
}

interface Sino extends Volume {
  nota: number;
  /** Proporção entre os dois osciladores. Inteira soa cristal ou harpa; quebrada, metal. */
  razao?: number;
  /** Quanto brilho tem no começo; ele se apaga antes da nota. */
  brilho?: number;
}

/** Cristal, harpa ou sino: um oscilador treme o outro, e o brilho morre antes do corpo. */
export function sino(b: Bancada, s: Sino): void {
  const { em = 0, ataque = 0.002, dura, nota, razao = 2, brilho = 2 } = s;
  const corpo = b.ctx.createOscillator();
  corpo.frequency.value = nota;
  const treme = b.ctx.createOscillator();
  treme.frequency.value = nota * razao;
  const quanto = b.ctx.createGain();
  quanto.gain.setValueAtTime(nota * brilho, em);
  quanto.gain.exponentialRampToValueAtTime(nota * 0.01, em + ataque + dura * 0.5);
  treme.connect(quanto).connect(corpo.frequency);
  corpo.connect(envelope(b, s)).connect(b.saida);
  for (const no of [corpo, treme]) {
    no.start(em);
    no.stop(em + ataque + dura + 0.01);
  }
}

/** Um corpo que ressoa em várias alturas ao mesmo tempo, as agudas morrendo primeiro: metal, vidro, casco. */
export function ressoar(b: Bancada, nota: number, razoes: readonly number[], v: Volume): void {
  for (const [i, razao] of razoes.entries()) {
    tom(b, { ...v, de: nota * razao, dura: v.dura / (1 + i * 0.45), volume: v.volume / (1 + i * 0.6) });
  }
}

/**
 * Uma pancada: a altura despenca nos primeiros instantes e sobra o grave. A segunda camada repete o
 * grave mais acima, porque a caixinha do celular não toca o de baixo.
 */
export function baque(b: Bancada, em: number, volume: number, grave = 42, dura = 0.35): void {
  tom(b, { em, de: grave * 4, ate: grave, escorrega: 0.07, dura, volume });
  tom(b, { em, onda: "triangle", de: grave * 9, ate: grave * 3.2, escorrega: 0.08, dura: dura * 0.6, volume: volume * 0.35 });
  sopro(b, { em, tipo: "lowpass", por: [900, 120], dura: dura * 0.4, volume: volume * 0.7 });
}

/** Pedaços caindo: muitos estalos curtos, cada vez mais raros. */
export function pedacos(b: Bancada, em: number, quantos: number, espalha: number, por: readonly [number, number], volume: number): void {
  for (let i = 0; i < quantos; i++) {
    const quando = em + espalha * Math.random() ** 1.6;
    const hertz = por[0] * (por[1] / por[0]) ** Math.random();
    sopro(b, { em: quando, por: [hertz, hertz * 0.7], q: 5, dura: 0.025 + Math.random() * 0.05, volume: volume * (0.4 + Math.random() * 0.6) });
  }
}

/** Bolhas: notas curtinhas que sobem, como água subindo num gargalo. */
export function bolhas(b: Bancada, em: number, quantas: number, espalha: number, nota: number, volume: number): void {
  for (let i = 0; i < quantas; i++) {
    const de = nota * (0.7 + Math.random() * 0.8);
    tom(b, { em: em + Math.random() * espalha, ataque: 0.006, de, ate: de * 1.9, dura: 0.05 + Math.random() * 0.05, volume: volume * (0.5 + Math.random() * 0.5) });
  }
}

interface Voz extends Volume {
  /** A altura da garganta ao longo do som. */
  por: readonly number[];
  /** As ressonâncias da boca, em hertz: é o que faz soar "ô", "á" ou "é". */
  boca: readonly number[];
  /** Quanto ela rasga: 0 é limpa. */
  rouca?: number;
}

/** Uma garganta: ondas ricas passando pela forma da boca, tremidas e rasgadas. */
export function voz(b: Bancada, v: Voz): void {
  const { ctx } = b;
  const { em = 0, ataque = 0.002, dura, por, boca, rouca = 0.5 } = v;
  const fim = em + ataque + dura;
  const rasga = ctx.createWaveShaper();
  const curva = new Float32Array(257);
  for (let i = 0; i < curva.length; i++) curva[i] = Math.tanh((i / 128 - 1) * (1 + rouca * 8));
  rasga.curve = curva;
  const volume = envelope(b, v);
  for (const [i, hertz] of boca.entries()) {
    const forma = filtro(b, "bandpass", hertz, 4);
    const quanto = ctx.createGain();
    quanto.gain.value = 1 / (1 + i * 0.5);
    rasga.connect(forma).connect(quanto).connect(volume);
  }
  volume.connect(b.saida);

  // A garganta treme sem ritmo certo: chiado bem grave mexendo na altura.
  const tremor = ctx.createBufferSource();
  tremor.buffer = b.chiado;
  tremor.loop = true;
  const quantoTreme = ctx.createGain();
  quantoTreme.gain.value = (por[0] ?? 100) * rouca * 2.5;
  tremor.connect(filtro(b, "lowpass", 38, 0.7)).connect(quantoTreme);
  tremor.start(em, Math.random() * CHIADO);
  tremor.stop(fim + 0.01);

  for (const desafina of [1, 1.013, 0.5]) {
    const corda = ctx.createOscillator();
    corda.type = "sawtooth";
    corda.frequency.setValueAtTime((por[0] ?? 100) * desafina, em);
    for (const [i, hertz] of por.entries()) {
      if (i > 0) corda.frequency.exponentialRampToValueAtTime(hertz * desafina, em + ((ataque + dura) * i) / (por.length - 1));
    }
    quantoTreme.connect(corda.frequency);
    corda.connect(rasga);
    corda.start(em);
    corda.stop(fim + 0.01);
  }
}
