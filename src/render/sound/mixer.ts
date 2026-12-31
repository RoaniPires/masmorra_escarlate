import { GROUPS, LOOPS, type GroupName, type LoopName, type SoundName, type Recipe, RECIPES } from "./recipes";

const SAMPLE_RATE = 44_100;
/** How many sounds play at once; beyond that, the minor ones wait their turn. */
const MAX_VOICES = 26;
/** Master volume, before the limiter. */
const MASTER_VOLUME = 0.85;
/** How far minor sounds drop so an important one stands out, and in how many seconds they return. */
const DUCKED_VOLUME = 0.4;
const DUCK_RECOVERY = 0.5;
/** In seconds: how fast they drop, and how long they stay down. */
const DUCK_ATTACK = 0.015;
const DUCK_HOLD = 0.25;

/**
 * In a crowd, each repeated sound comes out quieter: how much per recent sound, the minimum, and in how
 * many seconds it is forgotten.
 */
const FATIGUE_PER_SOUND = 0.18;
const FATIGUE_FLOOR = 0.45;
const FATIGUE_DECAY = 1;

export interface SoundCue {
  name: SoundName;
  /** Seconds to wait. */
  delay?: number;
  /** Multiplies the pitch: 2 is one octave up. */
  pitch?: number;
  /** From 0 to 1: how much is heard, given the distance. */
  loudness?: number;
  /** From -1 (left) to 1 (right). */
  pan?: number;
}

export interface Mixer {
  play: (cue: SoundCue) => void;
  /** Raises or lowers a loop: cave, wind, music. */
  loop: (name: LoopName, volume: number, fade: number) => void;
  setEnabled: (enabled: boolean) => void;
}

const recipeOf = (name: SoundName): Recipe => RECIPES[name];

/** Fetches the recordings: first the fight sounds, then the ambience and the music, which are larger. */
export async function loadSounds(store: (name: SoundName | LoopName, version: AudioBuffer) => void): Promise<void> {
  const ctx = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  async function fetchSound(name: SoundName | LoopName, version: number): Promise<void> {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}sounds/${name}-${version}.mp3`);
      if (response.ok) store(name, await ctx.decodeAudioData(await response.arrayBuffer()));
    } catch {
      /* without this recording, the game goes on with the others */
    }
  }
  const names = Object.keys(RECIPES) as SoundName[];
  await Promise.all(names.flatMap((name) => Array.from({ length: recipeOf(name).versions }, (_, i) => fetchSound(name, i + 1))));
  for (const name of LOOPS) await fetchSound(name, 1);
}

/** The echo of a stone hall: a hiss that dies out, treble first. */
function createEcho(ctx: BaseAudioContext): AudioBuffer {
  const echo = ctx.createBuffer(2, Math.round(ctx.sampleRate * 1.9), ctx.sampleRate);
  for (const channel of [0, 1]) {
    const data = echo.getChannelData(channel);
    let muffled = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / data.length;
      muffled += (Math.random() * 2 - 1 - muffled) * (0.55 - 0.45 * t);
      data[i] = muffled * (1 - t) ** 3.5;
    }
  }
  return echo;
}

/** The turn of a sound family: how many play now, when another one fits and how much it has sounded lately. */
interface Turn {
  playing: number;
  freeAt: number;
  recent: number;
  last: number;
}

/** How one sound comes out. */
interface Voice {
  /** Playback speed. */
  pitch: number;
  loudness: number;
  pan: number;
  echoAmount: number;
  output: AudioNode;
  /** When it starts, on the context's clock. */
  at: number;
}

/**
 * Wires everything: minor and important sounds, the echo, the master volume and a limiter that prevents
 * clipping.
 */
export function createMixer(ctx: BaseAudioContext, sounds: ReadonlyMap<SoundName | LoopName, readonly AudioBuffer[]>): Mixer {
  const limiter = new DynamicsCompressorNode(ctx, { threshold: -9, knee: 6, ratio: 12, attack: 0.002, release: 0.18 });
  const master = new GainNode(ctx, { gain: MASTER_VOLUME });
  const minor = new GainNode(ctx);
  const echo = new ConvolverNode(ctx, { buffer: createEcho(ctx) });
  minor.connect(master);
  echo.connect(master);
  master.connect(limiter).connect(ctx.destination);

  const availableAt = new Map<SoundName, number>();
  const turns = new Map<GroupName, Turn>();
  const loops = new Map<LoopName, { node: GainNode; volume: number }>();
  let playing = 0;

  /**
   * Asks for a turn in the family: returns the volume the sound comes out with, or zero if it should stay
   * silent.
   */
  function requestTurn(group: GroupName, now: number): number {
    const { voices, gap } = GROUPS[group];
    const turn = turns.get(group) ?? { playing: 0, freeAt: 0, recent: 0, last: now };
    turns.set(group, turn);
    if (turn.playing >= voices || now < turn.freeAt) return 0;
    turn.recent *= Math.exp((turn.last - now) / FATIGUE_DECAY);
    const volume = Math.max(FATIGUE_FLOOR, 1 / (1 + FATIGUE_PER_SOUND * turn.recent));
    turn.recent += 1;
    turn.last = now;
    turn.freeAt = now + gap;
    turn.playing += 1;
    return volume;
  }

  /** Plays the buffer through its volume, its side and the echo, and takes everything apart at the end. */
  function start(buffer: AudioBuffer, { pitch, loudness, pan, echoAmount, output, at }: Voice, onEnd: () => void): void {
    const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: pitch });
    const volume = new GainNode(ctx, { gain: loudness });
    const panner = new StereoPannerNode(ctx, { pan });
    source.connect(volume).connect(panner).connect(output);
    // The echo ignores distance: what is far away arrives more through the hall than directly.
    const echoSend = new GainNode(ctx, { gain: echoAmount * Math.sqrt(loudness) });
    source.connect(echoSend).connect(echo);
    source.onended = () => {
      for (const node of [source, volume, panner, echoSend]) node.disconnect();
      onEnd();
    };
    source.start(at);
  }

  /** Lowers the minor sounds while an important one starts. */
  function duck(now: number, delay: number): void {
    minor.gain.cancelScheduledValues(now);
    minor.gain.setTargetAtTime(DUCKED_VOLUME, now + delay, DUCK_ATTACK);
    minor.gain.setTargetAtTime(1, now + delay + DUCK_HOLD, DUCK_RECOVERY / 3);
  }

  return {
    play: ({ name, delay = 0, pitch = 1, loudness: heard = 1, pan = 0 }) => {
      const { echo: echoAmount, gap, variation = 0, important = false, group } = recipeOf(name);
      const now = ctx.currentTime;
      const versions = sounds.get(name);
      const buffer = versions?.[Math.floor(Math.random() * versions.length)];
      if (!buffer || now < (availableAt.get(name) ?? 0) || (playing >= MAX_VOICES && !important)) return;
      const turnVolume = group ? requestTurn(group, now) : 1;
      if (turnVolume === 0) return;
      availableAt.set(name, now + gap);

      playing += 1;
      const voice = {
        pitch: pitch * (1 + (Math.random() * 2 - 1) * variation),
        loudness: important ? 1 : heard * turnVolume, // what matters is heard from anywhere
        pan,
        echoAmount,
        output: important ? master : minor,
        at: now + delay,
      };
      start(buffer, voice, () => {
        playing -= 1;
        const turn = group && turns.get(group);
        if (turn) turn.playing -= 1;
      });
      if (important) duck(now, delay);
    },
    loop: (name, volume, fade) => {
      const existing = loops.get(name);
      if ((existing?.volume ?? 0) === volume) return;
      const buffer = sounds.get(name)?.[0];
      if (!buffer) return;
      const node = existing?.node ?? new GainNode(ctx, { gain: 0 });
      if (!existing) {
        const source = new AudioBufferSourceNode(ctx, { buffer, loop: true });
        source.connect(node).connect(master);
        source.start();
      }
      loops.set(name, { node, volume });
      node.gain.cancelScheduledValues(ctx.currentTime);
      node.gain.setTargetAtTime(volume, ctx.currentTime, fade);
    },
    setEnabled: (enabled) => {
      master.gain.setTargetAtTime(enabled ? MASTER_VOLUME : 0, ctx.currentTime, 0.02);
    },
  };
}
