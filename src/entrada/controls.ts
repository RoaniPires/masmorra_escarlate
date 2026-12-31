import type { PlayerInput } from "../mundo/frame";
import { pull, type Point } from "./joystick";

const KEYS: Record<string, PlayerInput> = {
  KeyW: { x: 0, z: -1 },
  KeyS: { x: 0, z: 1 },
  KeyA: { x: -1, z: 0 },
  KeyD: { x: 1, z: 0 },
  ArrowUp: { x: 0, z: -1 },
  ArrowDown: { x: 0, z: 1 },
  ArrowLeft: { x: -1, z: 0 },
  ArrowRight: { x: 1, z: 0 },
};

const clampAxis = (value: number) => Math.min(1, Math.max(-1, value));

/** Listens to keyboard and touch. Returns the function that tells where the player wants to go now. */
export function listenToControls(target: HTMLElement): () => PlayerInput {
  const pressed = new Set<string>();
  let finger: { id: number; center: Point } | null = null;
  let drag: PlayerInput = { x: 0, z: 0 };
  let pause: PlayerInput["pause"];

  addEventListener("keydown", (e) => {
    if (e.code === "Escape" && !e.repeat) pause = "toggle";
    if (!(e.code in KEYS)) return;
    e.preventDefault();
    pressed.add(e.code);
  });
  addEventListener("keyup", (e) => pressed.delete(e.code));
  addEventListener("blur", () => {
    pressed.clear();
    release();
    pause = "pause";
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause = "pause";
  });

  function release(): void {
    finger = null;
    drag = { x: 0, z: 0 };
  }
  target.addEventListener("pointerdown", (e) => {
    pause = "resume";
    if (finger) return;
    finger = { id: e.pointerId, center: { x: e.clientX, y: e.clientY } };
    target.setPointerCapture(e.pointerId);
  });
  target.addEventListener("pointermove", (e) => {
    if (!finger || e.pointerId !== finger.id) return;
    const { center, direction } = pull(finger.center, { x: e.clientX, y: e.clientY });
    finger.center = center;
    drag = direction;
  });
  for (const endEvent of ["pointerup", "pointercancel"] as const) {
    target.addEventListener(endEvent, (e) => {
      if (e.pointerId === finger?.id) release();
    });
  }

  return () => {
    const sum = { ...drag };
    for (const code of pressed) {
      sum.x += KEYS[code]?.x ?? 0;
      sum.z += KEYS[code]?.z ?? 0;
    }
    const pauseRequest = pause;
    pause = undefined;
    return { x: clampAxis(sum.x), z: clampAxis(sum.z), pause: pauseRequest };
  };
}
