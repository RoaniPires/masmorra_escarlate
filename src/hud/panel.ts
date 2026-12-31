import type { ReadonlyWorld } from "../mundo/world";
import { findElement } from "./element";

/** Milliseconds the fallen boss notice stays on screen. */
const NOTICE_DURATION = 3600;

/** How the last heart looks at each stage of the jellyfish's poison. */
const POISON_CLASSES = ["", "blink", "half"];

/** Shows health, kills and level and, when the run ends, the end screen. */
export function createPanel(onRestart: () => void): (world: ReadonlyWorld) => void {
  const healthBar = findElement("health");
  const killCount = findElement("kills");
  const levelLabel = findElement("level");
  const experienceBar = findElement("experience-bar");
  const ending = findElement("ending");
  const endingTitle = findElement("ending-title");
  const result = findElement("result");
  const restartButton = findElement("restart");
  const notice = findElement("notice");
  restartButton.addEventListener("click", onRestart);

  let shown = "";
  /** When the last boss fell, in milliseconds. */
  let victoryAt = -Infinity;

  return (world) => {
    const [player] = world.with("player", "health");
    const [poisoned] = world.with("player", "poison");
    const poisonClass = POISON_CLASSES[poisoned?.poison.stage ?? 0] ?? "";
    const [counter] = world.with("score");
    const remaining = player?.health.remaining ?? 0;
    const max = Math.max(remaining, player?.health.max ?? remaining);
    const kills = counter?.score.kills ?? 0;

    const [leveling] = world.with("experience");
    const experience = leveling?.experience;

    const [timer] = world.with("clock");
    const defeated = timer?.clock.defeated ?? 0;
    if ([...world.with("event")].some(({ event }) => event.kind === "victory")) victoryAt = performance.now();
    const noticeVisible = player !== undefined && performance.now() - victoryAt < NOTICE_DURATION;

    // Only touches the page when something has changed.
    const now = `${remaining}/${max}/${kills}/${experience?.level}/${experience?.points}/${defeated}/${noticeVisible}/${poisonClass}`;
    if (now === shown) return;
    shown = now;

    healthBar.replaceChildren(...createHearts(remaining, max, poisonClass));
    healthBar.setAttribute("aria-label", `Vida: ${remaining} de ${max}`);
    killCount.textContent = `${kills}`;
    if (experience) {
      levelLabel.textContent = `Nível ${experience.level}`;
      experienceBar.style.width = `${Math.min(100, (experience.points / experience.goal) * 100)}%`;
    }
    notice.hidden = !noticeVisible;
    result.textContent = describeResult(kills, defeated);

    endingTitle.textContent = "Você morreu";
    const runOver = !player;
    if (runOver && ending.hidden) {
      ending.hidden = false;
      restartButton.focus(); // so Enter and space already restart
    } else if (!runOver) {
      ending.hidden = true;
      restartButton.blur();
    }
  };
}

/** The hearts left, the poisoned one and the lost ones, which stay in place, hollow. */
function createHearts(remaining: number, max: number, poisonClass: string): HTMLElement[] {
  const poisoned = poisonClass && remaining > 0 ? 1 : 0;
  return [
    createHeartGroup("", "♥".repeat(remaining - poisoned)),
    createHeartGroup(`poison ${poisonClass}`, "♥".repeat(poisoned)),
    createHeartGroup("lost", "♡".repeat(max - remaining)),
  ];
}

function createHeartGroup(className: string, hearts: string): HTMLElement {
  const group = document.createElement("span");
  group.className = className;
  group.textContent = hearts;
  return group;
}

function describeResult(kills: number, defeated: number): string {
  const enemies = kills === 1 ? "1 inimigo" : `${kills} inimigos`;
  const bosses = defeated === 1 ? "1 chefe" : `${defeated} chefes`;
  return defeated > 0 ? `Você matou ${enemies} e derrubou ${bosses}` : `Você matou ${enemies}`;
}
