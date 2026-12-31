import { findElement } from "./element";

interface Toggle {
  /** The button's element, and the key under which the browser remembers the setting. */
  id: string;
  storageKey: string;
  on: string;
  off: string;
  key: string;
}

/** Button that turns all sound on and off. The M key does the same. */
export function createSoundButton(onChange: (on: boolean) => void): void {
  createToggleButton({ id: "sound", storageKey: "masmorra-som", on: "Som: ligado", off: "Som: desligado", key: "KeyM" }, onChange);
}

/** Button that turns only the music on and off. The N key does the same. */
export function createMusicButton(onChange: (on: boolean) => void): void {
  createToggleButton({ id: "music", storageKey: "masmorra-musica", on: "Música: ligada", off: "Música: desligada", key: "KeyN" }, onChange);
}

function createToggleButton(toggle: Toggle, onChange: (on: boolean) => void): void {
  const button = findElement(toggle.id);
  let on = recall(toggle.storageKey);

  function apply(): void {
    button.textContent = on ? toggle.on : toggle.off;
    onChange(on);
  }
  function flip(): void {
    on = !on;
    remember(toggle.storageKey, on);
    apply();
  }

  button.addEventListener("click", () => {
    flip();
    button.blur(); // otherwise the space bar would turn the sound off in the middle of the game
  });
  addEventListener("keydown", (e) => {
    if (e.code === toggle.key && !e.repeat) flip();
  });
  apply();
}

// The browser may refuse local storage; in that case, the sound just comes back on next time.
function recall(storageKey: string): boolean {
  try {
    return localStorage.getItem(storageKey) !== "desligado";
  } catch {
    return true;
  }
}

function remember(storageKey: string, on: boolean): void {
  try {
    localStorage.setItem(storageKey, on ? "ligado" : "desligado");
  } catch {
    /* no storage, no problem */
  }
}
