// Proves that the guard works: each case breaks the ECS in one way and has to be refused.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ESLint } from "eslint";
import { describe, expect, test } from "vitest";
import { checkStructure } from "./structure.mjs";

const root = path.resolve(import.meta.dirname, "..");
const eslint = new ESLint({ cwd: root });

async function errorsIn(file, code) {
  const [r] = await eslint.lintText(code, { filePath: path.join(root, "src", file) });
  return (r?.messages ?? []).map((m) => m.message).join("\n");
}

const SYSTEM = "export function moveSystem() {}\n";

describe("refuses", () => {
  test.each([
    ["system importing three", "systems/move.ts", `import "three";\n${SYSTEM}`, "pacote"],
    ["system importing a subpath of three", "systems/move.ts", `import "three/addons/a.js";\n${SYSTEM}`, "pacote"],
    ["system importing three only as a type", "systems/move.ts", `import type { Mesh } from "three";\n${SYSTEM}`, "pacote"],
    ["system importing three through import()", "systems/move.ts", `export function moveSystem() { void import("three"); }`, "pacote"],
    ["system importing three through an inline type", "systems/move.ts", `type M = import("three").Mesh;\n${SYSTEM}`, "pacote"],
    ["system importing another system", "systems/move.ts", `import { shootSystem } from "./shoot";\n${SYSTEM}`, "não importa outro"],
    ["system importing render", "systems/move.ts", `import "../render/scene";\n${SYSTEM}`, "de render/"],
    ["system importing the schedule", "systems/move.ts", `import "../schedule";\n${SYSTEM}`, "de src/"],
    ["system with state", "systems/move.ts", `let total = 0;\n${SYSTEM}`, "não guarda estado"],
    ["system with a list at the top", "systems/move.ts", `const seen = [];\n${SYSTEM}`, "não guarda estado"],
    ["system named differently from its file", "systems/walk.ts", SYSTEM, "walkSystem"],
    ["two systems in the same file", "systems/move.ts", `${SYSTEM}export function otherSystem() {}`, "deve exportar só"],
    ["system with Math.random", "systems/move.ts", "export function moveSystem() { return Math.random(); }", "frame.random"],
    ["system with the clock", "systems/move.ts", "export function moveSystem() { return Date.now(); }", "sem navegador"],
    ["system with the screen", "systems/move.ts", "export function moveSystem() { return document.title; }", "sem navegador"],
    ["component with a method", "components/health.ts", "export interface Health { hurt(): void }", "só dado"],
    ["component with a function", "components/health.ts", "export interface Health { hurt: () => void }", "só dado"],
    ["component with code", "components/health.ts", "export const health = 1;", "só dado"],
    ["class in place of an entity", "entities/enemy.ts", "export class Enemy { health = 1 }", "sem classes"],
    ["class in render", "render/scene.ts", "export const C = class { x = 1 };", "sem classes"],
    ["entity importing a system", "entities/enemy.ts", `import "../systems/move";`, "de systems/"],
    ["entity importing miniplex", "entities/enemy.ts", `import { World } from "miniplex"; export const w = World;`, "pacote"],
    ["global state outside the world", "entities/enemy.ts", "export let total = 0;", "mora no mundo"],
    ["render with write access", "render/scene.ts", `import type { GameWorld } from "../world/world"; export type M = GameWorld;`, "só lê"],
    ["render with the whole world", "render/scene.ts", `import * as m from "../world/world"; export const x = m;`, "só lê"],
    ["hud importing three", "hud/score.ts", `import "three";`, "pacote"],
    ["input importing a system", "input/keyboard.ts", `import "../systems/move";`, "de systems/"],
    ["import from outside src", "main.ts", `import "../scripts/check.mjs";`, "fora de src"],
    ["component deleted by hand", "formulas/a.ts", "export function f(e: { x?: number }) { delete e.x; }", "removeComponent"],
    ["guard turned off by a comment", "systems/move.ts", `/* eslint-disable */\nimport "three";\n${SYSTEM}`, "pacote"],
    ["type check turned off by a comment", "formulas/a.ts", "// @ts-ignore\nexport const a = 1;", "ts-ignore"],
    ["use of any", "formulas/a.ts", "export function f(x: any) { return x as number; }", "any"],
  ])("%s", async (_name, file, code, excerpt) => {
    expect(await errorsIn(file, code)).toContain(excerpt);
  });
});

describe("accepts", () => {
  test.each([
    ["ordinary system", "systems/move.ts", `import type { System } from "../world/frame";\nconst LIMIT = -20;\nexport function moveSystem(...[world, frame]: Parameters<System>): void {\n  for (const { position } of world.with("position")) position.x = Math.max(LIMIT, position.x + frame.dt);\n}`],
    ["system with a compound name", "systems/chase-player.ts", "export function chasePlayerSystem() {}"],
    ["render that only reads", "render/scene.ts", `import { Scene } from "three";\nimport type { ReadonlyWorld } from "../world/world";\nexport function draw(scene: Scene, world: ReadonlyWorld) { for (const e of world.with("position")) scene.position.x = e.position.x; }`],
    ["main assembling the game", "main.ts", `import { schedule } from "./schedule"; import { Scene } from "three"; export const x = [schedule, Scene];`],
  ])("%s", async (_name, file, code) => {
    expect(await errorsIn(file, code)).toBe("");
  });
});

describe("structure", () => {
  function build(files) {
    const src = fs.mkdtempSync(path.join(os.tmpdir(), "masmorra-"));
    for (const [name, text] of Object.entries({ "schedule.ts": "export const schedule: readonly System[] = [];", ...files })) {
      fs.mkdirSync(path.dirname(path.join(src, name)), { recursive: true });
      fs.writeFileSync(path.join(src, name), text);
    }
    return src;
  }
  const problemsIn = (files) => {
    const src = build(files);
    try {
      return checkStructure(src).join("\n");
    } finally {
      fs.rmSync(src, { recursive: true });
    }
  };
  const complete = {
    "schedule.ts": "export const schedule: readonly System[] = [\n  moveSystem,\n];",
    "systems/move.ts": "",
    "systems/move.test.ts": "",
  };

  test("accepts a system with a test and in the schedule", () => expect(problemsIn(complete)).toBe(""));
  test("refuses an unknown folder", () => expect(problemsIn({ "utils/a.ts": "" })).toContain("não é uma camada"));
  test("refuses a loose file in src", () => expect(problemsIn({ "game.ts": "" })).toContain("raiz de src"));
  test("refuses JavaScript", () => expect(problemsIn({ "formulas/a.js": "" })).toContain("só em .ts"));
  test("refuses a subfolder of systems", () => expect(problemsIn({ "systems/x/a.ts": "" })).toContain("direto em"));
  test("refuses a system without a test", () => expect(problemsIn({ ...complete, "systems/b.ts": "" })).toContain("não tem teste"));
  test("refuses a system missing from the schedule", () =>
    expect(problemsIn({ ...complete, "schedule.ts": "export const schedule: readonly System[] = [\n  // moveSystem,\n];" })).toContain("nunca rodaria"));
});
