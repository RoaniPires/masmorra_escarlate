// Checks what the lint cannot see: folders, files, tests and the schedule of systems.
import fs from "node:fs";
import path from "node:path";
import { LAYERS, ROOT_FILES, systemName } from "./layers.mjs";

/** Returns the list of problems in the given src folder. Empty list: all good. */
export function checkStructure(src) {
  const problems = [];
  for (const item of fs.readdirSync(src, { withFileTypes: true })) {
    if (item.isDirectory() && !(item.name in LAYERS)) problems.push(`src/${item.name}/ não é uma camada do projeto.`);
    if (item.isFile() && !ROOT_FILES.includes(item.name)) problems.push(`src/${item.name} não pode ficar na raiz de src.`);
  }
  for (const file of fs.readdirSync(src, { recursive: true })) {
    if (/\.(js|jsx|mjs|cjs|tsx|mts|cts)$/.test(file)) problems.push(`src/${file}: o código do jogo é só em .ts.`);
  }

  const schedule = fs.readFileSync(path.join(src, "schedule.ts"), "utf8");
  const list = /export const schedule\b[^=]*=\s*\[([^\]]*)\]/.exec(schedule)?.[1];
  if (list === undefined) problems.push("src/schedule.ts não exporta a lista schedule.");
  const scheduled = (list ?? "").replace(/\/\/.*$/gm, "").match(/\w+/g) ?? [];

  const folder = path.join(src, "systems");
  if (!fs.existsSync(folder)) return problems;
  for (const item of fs.readdirSync(folder, { withFileTypes: true })) {
    if (item.isDirectory()) {
      problems.push(`src/systems/${item.name}/: os sistemas ficam direto em src/systems/.`);
      continue;
    }
    if (item.name.endsWith(".test.ts")) continue;
    const base = item.name.replace(/\.ts$/, "");
    const name = systemName(base);
    if (!fs.existsSync(path.join(folder, `${base}.test.ts`))) problems.push(`src/systems/${item.name} não tem teste (${base}.test.ts).`);
    if (!scheduled.includes(name)) problems.push(`${name} não está na lista de src/schedule.ts, então nunca rodaria.`);
  }
  return problems;
}
