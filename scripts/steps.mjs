// The steps of the check, called by check.mjs and by the hooks. No shell: the same on Windows and Linux.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { checkStructure } from "../architecture/structure.mjs";

export const ROOT = path.resolve(import.meta.dirname, "..");
const modulePath = (...p) => path.join(ROOT, "node_modules", ...p);

function node(script, ...args) {
  const r = spawnSync(process.execPath, [script, ...args], { cwd: ROOT, encoding: "utf8" });
  return { ok: r.status === 0, output: `${r.stdout ?? ""}${r.stderr ?? ""}` };
}

const isInstalled = () => fs.existsSync(modulePath("vitest", "vitest.mjs"));

/** Each step has the label shown in the messages and the function that runs it. */
export const STEPS = {
  structure: {
    label: "estrutura",
    run() {
      const problems = checkStructure(path.join(ROOT, "src"));
      return { ok: problems.length === 0, output: problems.join("\n") };
    },
  },
  lint: { label: "lint", run: () => node(modulePath("eslint", "bin", "eslint.js"), "src", "--max-warnings=0") },
  types: { label: "tipos", run: () => node(modulePath("typescript", "bin", "tsc")) },
  tests: { label: "testes", run: () => node(modulePath("vitest", "vitest.mjs"), "run") },
  build: { label: "build", run: () => node(modulePath("vite", "bin", "vite.js"), "build") },
};

/** Runs the steps in order and stops at the first one that fails. */
export function run(names = Object.keys(STEPS)) {
  if (!isInstalled()) return { ok: false, step: "instalação", output: "Faltam as dependências. Rode: npm install" };
  for (const name of names) {
    const { label, run: runStep } = STEPS[name];
    const r = runStep();
    if (!r.ok) return { ok: false, step: label, output: r.output };
  }
  return { ok: true };
}
