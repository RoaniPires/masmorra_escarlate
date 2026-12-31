import type { ReadonlyWorld } from "../../mundo/world";
import { createListener } from "./listener";
import { createMixer, loadSounds, type Mixer } from "./mixer";
import type { LoopName, SoundName } from "./recipes";

export interface Sound {
  play: (world: ReadonlyWorld) => void;
  setEnabled: (enabled: boolean) => void;
  setMusicEnabled: (enabled: boolean) => void;
}

export function createSound(): Sound {
  let context: AudioContext | null = null;
  let mixer: Mixer | null = null;
  let enabled = true;
  let musicEnabled = true;
  const listen = createListener();

  // Fetching the sounds needs no permission: it starts right away, and whatever arrives can already play.
  const sounds = new Map<SoundName | LoopName, AudioBuffer[]>();
  void loadSounds((name, version) => {
    sounds.set(name, [...(sounds.get(name) ?? []), version]);
  });

  // The browser only allows sound after a tap or a key press.
  function wake(): void {
    context ??= new AudioContext();
    if (!mixer) {
      mixer = createMixer(context, sounds);
      mixer.setEnabled(enabled);
    }
    if (context.state !== "running") void context.resume();
  }
  for (const gesture of ["pointerdown", "pointerup", "keydown"]) addEventListener(gesture, wake);
  // With the tab hidden the game stops, and the sound stops with it.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) void context?.suspend();
    else void context?.resume();
  });

  return {
    setEnabled: (value) => {
      enabled = value;
      mixer?.setEnabled(value);
    },
    setMusicEnabled: (value) => {
      musicEnabled = value;
    },
    play: (world) => {
      if (context?.state !== "running" || !mixer) return;
      const { cues, windy, boss } = listen(world);
      mixer.loop("cave", 1, 1.5);
      mixer.loop("drips", 1, 1.5);
      mixer.loop("wind", windy ? 1 : 0, 0.35);
      mixer.loop("explore", musicEnabled && !boss ? 1 : 0, 1);
      mixer.loop("bossFight", musicEnabled && boss ? 1 : 0, 0.8);
      if (enabled) for (const cue of cues) mixer.play(cue);
    },
  };
}
