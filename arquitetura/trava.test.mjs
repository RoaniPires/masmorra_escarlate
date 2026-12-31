// Prova que a trava funciona: cada caso quebra o ECS de um jeito e tem de ser recusado.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ESLint } from "eslint";
import { describe, expect, test } from "vitest";
import { conferirEstrutura } from "./estrutura.mjs";

const raiz = path.resolve(import.meta.dirname, "..");
const eslint = new ESLint({ cwd: raiz });

async function erros(arquivo, codigo) {
  const [r] = await eslint.lintText(codigo, { filePath: path.join(raiz, "src", arquivo) });
  return (r?.messages ?? []).map((m) => m.message).join("\n");
}

const SISTEMA = "export function moveSystem() {}\n";

describe("recusa", () => {
  test.each([
    ["sistema importando three", "sistemas/move.ts", `import "three";\n${SISTEMA}`, "pacote"],
    ["sistema importando subcaminho de three", "sistemas/move.ts", `import "three/addons/a.js";\n${SISTEMA}`, "pacote"],
    ["sistema importando three só como tipo", "sistemas/move.ts", `import type { Mesh } from "three";\n${SISTEMA}`, "pacote"],
    ["sistema importando three por import()", "sistemas/move.ts", `export function moveSystem() { void import("three"); }`, "pacote"],
    ["sistema importando three por tipo em linha", "sistemas/move.ts", `type M = import("three").Mesh;\n${SISTEMA}`, "pacote"],
    ["sistema importando outro sistema", "sistemas/move.ts", `import { shootSystem } from "./shoot";\n${SISTEMA}`, "não importa outro"],
    ["sistema importando render", "sistemas/move.ts", `import "../render/cena";\n${SISTEMA}`, "de render/"],
    ["sistema importando a agenda", "sistemas/move.ts", `import "../schedule";\n${SISTEMA}`, "de raiz/"],
    ["sistema com estado", "sistemas/move.ts", `let total = 0;\n${SISTEMA}`, "não guarda estado"],
    ["sistema com lista no topo", "sistemas/move.ts", `const vistos = [];\n${SISTEMA}`, "não guarda estado"],
    ["sistema com nome diferente do arquivo", "sistemas/walk.ts", SISTEMA, "walkSystem"],
    ["dois sistemas no mesmo arquivo", "sistemas/move.ts", `${SISTEMA}export function otherSystem() {}`, "deve exportar só"],
    ["sistema com Math.random", "sistemas/move.ts", "export function moveSystem() { return Math.random(); }", "frame.random"],
    ["sistema com o relógio", "sistemas/move.ts", "export function moveSystem() { return Date.now(); }", "sem navegador"],
    ["sistema com a tela", "sistemas/move.ts", "export function moveSystem() { return document.title; }", "sem navegador"],
    ["componente com método", "componentes/health.ts", "export interface Vida { ferir(): void }", "só dado"],
    ["componente com função", "componentes/health.ts", "export interface Vida { ferir: () => void }", "só dado"],
    ["componente com código", "componentes/health.ts", "export const vida = 1;", "só dado"],
    ["classe no lugar de entidade", "entidades/enemy.ts", "export class Inimigo { vida = 1 }", "sem classes"],
    ["classe no render", "render/cena.ts", "export const C = class { x = 1 };", "sem classes"],
    ["entidade importando sistema", "entidades/enemy.ts", `import "../sistemas/move";`, "de sistemas/"],
    ["entidade importando miniplex", "entidades/enemy.ts", `import { World } from "miniplex"; export const w = World;`, "pacote"],
    ["estado global fora do mundo", "entidades/enemy.ts", "export let total = 0;", "mora no mundo"],
    ["render com acesso de escrita", "render/cena.ts", `import type { GameWorld } from "../mundo/world"; export type M = GameWorld;`, "só lê"],
    ["render com o mundo inteiro", "render/cena.ts", `import * as m from "../mundo/world"; export const x = m;`, "só lê"],
    ["hud importando three", "hud/placar.ts", `import "three";`, "pacote"],
    ["entrada importando sistema", "entrada/teclado.ts", `import "../sistemas/move";`, "de sistemas/"],
    ["import para fora de src", "main.ts", `import "../scripts/checar.mjs";`, "fora de src"],
    ["componente apagado na mão", "calculo/a.ts", "export function f(e: { x?: number }) { delete e.x; }", "removeComponent"],
    ["trava desligada por comentário", "sistemas/move.ts", `/* eslint-disable */\nimport "three";\n${SISTEMA}`, "pacote"],
    ["tipo desligado por comentário", "calculo/a.ts", "// @ts-ignore\nexport const a = 1;", "ts-ignore"],
    ["uso de any", "calculo/a.ts", "export function f(x: any) { return x as number; }", "any"],
  ])("%s", async (_nome, arquivo, codigo, trecho) => {
    expect(await erros(arquivo, codigo)).toContain(trecho);
  });
});

describe("aceita", () => {
  test.each([
    ["sistema comum", "sistemas/move.ts", `import type { System } from "../mundo/frame";\nconst LIMITE = -20;\nexport function moveSystem(...[world, frame]: Parameters<System>): void {\n  for (const { position } of world.with("position")) position.x = Math.max(LIMITE, position.x + frame.dt);\n}`],
    ["sistema de nome composto", "sistemas/chase-player.ts", "export function chasePlayerSystem() {}"],
    ["render que só lê", "render/cena.ts", `import { Scene } from "three";\nimport type { ReadonlyWorld } from "../mundo/world";\nexport function desenhar(cena: Scene, world: ReadonlyWorld) { for (const e of world.with("position")) cena.position.x = e.position.x; }`],
    ["main montando o jogo", "main.ts", `import { schedule } from "./schedule"; import { Scene } from "three"; export const x = [schedule, Scene];`],
  ])("%s", async (_nome, arquivo, codigo) => {
    expect(await erros(arquivo, codigo)).toBe("");
  });
});

describe("estrutura", () => {
  function montar(arquivos) {
    const src = fs.mkdtempSync(path.join(os.tmpdir(), "masmorra-"));
    for (const [nome, texto] of Object.entries({ "schedule.ts": "export const schedule: readonly System[] = [];", ...arquivos })) {
      fs.mkdirSync(path.dirname(path.join(src, nome)), { recursive: true });
      fs.writeFileSync(path.join(src, nome), texto);
    }
    return src;
  }
  const problemas = (arquivos) => {
    const src = montar(arquivos);
    try {
      return conferirEstrutura(src).join("\n");
    } finally {
      fs.rmSync(src, { recursive: true });
    }
  };
  const completo = {
    "schedule.ts": "export const schedule: readonly System[] = [\n  moveSystem,\n];",
    "sistemas/move.ts": "",
    "sistemas/move.test.ts": "",
  };

  test("aceita sistema com teste e na agenda", () => expect(problemas(completo)).toBe(""));
  test("recusa pasta desconhecida", () => expect(problemas({ "utils/a.ts": "" })).toContain("não é uma camada"));
  test("recusa arquivo solto em src", () => expect(problemas({ "jogo.ts": "" })).toContain("raiz de src"));
  test("recusa JavaScript", () => expect(problemas({ "calculo/a.js": "" })).toContain("só em .ts"));
  test("recusa subpasta de sistemas", () => expect(problemas({ "sistemas/x/a.ts": "" })).toContain("direto em"));
  test("recusa sistema sem teste", () => expect(problemas({ ...completo, "sistemas/b.ts": "" })).toContain("não tem teste"));
  test("recusa sistema fora da agenda", () =>
    expect(problemas({ ...completo, "schedule.ts": "export const schedule: readonly System[] = [\n  // moveSystem,\n];" })).toContain("nunca rodaria"));
});
