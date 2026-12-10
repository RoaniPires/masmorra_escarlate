// Confere o que o lint não vê: pastas, arquivos, testes e a agenda dos sistemas.
import fs from "node:fs";
import path from "node:path";
import { CAMADAS, RAIZ } from "./camadas.mjs";

/** Devolve a lista de problemas da pasta src recebida. Lista vazia: tudo certo. */
export function conferirEstrutura(src) {
  const problemas = [];
  for (const item of fs.readdirSync(src, { withFileTypes: true })) {
    if (item.isDirectory() && !(item.name in CAMADAS)) problemas.push(`src/${item.name}/ não é uma camada do projeto.`);
    if (item.isFile() && !RAIZ.includes(item.name)) problemas.push(`src/${item.name} não pode ficar na raiz de src.`);
  }
  for (const arquivo of fs.readdirSync(src, { recursive: true })) {
    if (/\.(js|jsx|mjs|cjs|tsx|mts|cts)$/.test(arquivo)) problemas.push(`src/${arquivo}: o código do jogo é só em .ts.`);
  }

  const agenda = fs.readFileSync(path.join(src, "agenda.ts"), "utf8");
  const lista = /export const agenda\b[^=]*=\s*\[([^\]]*)\]/.exec(agenda)?.[1];
  if (lista === undefined) problemas.push("src/agenda.ts não exporta a lista agenda.");
  const agendados = (lista ?? "").replace(/\/\/.*$/gm, "").match(/\w+/g) ?? [];

  const pasta = path.join(src, "sistemas");
  if (!fs.existsSync(pasta)) return problemas;
  for (const item of fs.readdirSync(pasta, { withFileTypes: true })) {
    if (item.isDirectory()) {
      problemas.push(`src/sistemas/${item.name}/: os sistemas ficam direto em src/sistemas/.`);
      continue;
    }
    if (item.name.endsWith(".test.ts")) continue;
    const base = item.name.replace(/\.ts$/, "");
    const nome = "sistema" + base.split("-").map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join("");
    if (!fs.existsSync(path.join(pasta, `${base}.test.ts`))) problemas.push(`src/sistemas/${item.name} não tem teste (${base}.test.ts).`);
    if (!agendados.includes(nome)) problemas.push(`${nome} não está na lista de src/agenda.ts, então nunca rodaria.`);
  }
  return problemas;
}
