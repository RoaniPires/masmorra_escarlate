import { schedule, pausedSchedule } from "./schedule";
import { createRun } from "./entidades/run";
import { listenToControls } from "./entrada/controls";
import type { Upgrade } from "./componentes/components";
import { createMusicButton, createSoundButton } from "./hud/sound-buttons";
import { createBossBar } from "./hud/boss-bar";
import { createChoiceScreen } from "./hud/choice-screen";
import { createPanel } from "./hud/panel";
import { asReadonly } from "./mundo/world";
import { createCardArts } from "./render/cartas/card-arts";
import { createScene } from "./render/cena";
import { createSound } from "./render/som/sound";

const target = document.querySelector<HTMLElement>("#game");
if (!target) throw new Error("The page has no #game element.");

let world = createRun();

const readInput = listenToControls(target);
const drawScene = createScene(target);
const drawPanel = createPanel(() => {
  world = createRun();
});

const sound = createSound();
createSoundButton(sound.setEnabled);
createMusicButton(sound.setMusicEnabled);

const drawBossBar = createBossBar();
let choice: Upgrade | undefined;
const drawChoice = createChoiceScreen((upgrade) => {
  choice = upgrade;
}, createCardArts());

let previous = performance.now();

// This repeats about 60 times per second.
function frame(now: number): void {
  // Seconds since the last frame. The ceiling avoids a jump when the tab comes back from the background.
  const dt = Math.min(0.05, Math.max(0, (now - previous) / 1000));
  previous = now;

  // 1. Read
  const input = readInput();

  // 2. Compute (with the player dead, on pause, choosing an upgrade and during the boss's arrival, the
  // game stands still)
  const stopped =
    world.with("player").size === 0 ||
    world.with("paused").size > 0 ||
    world.with("choice").size > 0 ||
    world.with("arriving").size > 0;
  for (const system of stopped ? pausedSchedule : schedule) {
    system(world, { dt, input, choice, random: Math.random });
  }
  choice = undefined;

  // 3. Draw
  drawScene(asReadonly(world), dt);
  sound.play(asReadonly(world));
  drawPanel(asReadonly(world));
  drawChoice(asReadonly(world));
  drawBossBar(asReadonly(world));

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
