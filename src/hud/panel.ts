import type { ReadonlyWorld } from "../mundo/world";
import { findElement } from "./element";

/** Milliseconds the fallen boss notice stays on screen. */
const NOTICE_DURATION = 3600;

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
    // The jellyfish's poison: the last heart blinks and then is half empty (only in the drawing).
    const [poisoned] = world.with("player", "poison");
    const stage = poisoned?.poison.stage ?? 0;
    const poisonClass = stage === 2 ? "half" : stage === 1 ? "blink" : "";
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

    // Lost hearts stay in place, hollow.
    const full = document.createElement("span");
    full.textContent = "♥".repeat(poisonClass && remaining > 0 ? remaining - 1 : remaining);
    const poisonedHeart = document.createElement("span");
    poisonedHeart.className = `poison ${poisonClass}`;
    poisonedHeart.textContent = poisonClass && remaining > 0 ? "♥" : "";
    const lost = document.createElement("span");
    lost.className = "lost";
    lost.textContent = "♡".repeat(max - remaining);
    healthBar.replaceChildren(full, poisonedHeart, lost);
    healthBar.setAttribute("aria-label", `Vida: ${remaining} de ${max}`);
    killCount.textContent = `${kills}`;
    if (experience) {
      levelLabel.textContent = `Nível ${experience.level}`;
      experienceBar.style.width = `${Math.min(100, (experience.points / experience.goal) * 100)}%`;
    }
    notice.hidden = !noticeVisible;
    const enemies = kills === 1 ? "1 inimigo" : `${kills} inimigos`;
    const bosses = defeated === 1 ? "1 chefe" : `${defeated} chefes`;
    result.textContent = defeated > 0 ? `Você matou ${enemies} e derrubou ${bosses}` : `Você matou ${enemies}`;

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
