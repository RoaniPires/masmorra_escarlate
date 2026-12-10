// Os passos da checagem, chamados pelo checar.mjs e pelos hooks. Sem shell: igual no Windows e no Linux.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { conferirEstrutura } from "../arquitetura/estrutura.mjs";

export const RAIZ = path.resolve(import.meta.dirname, "..");
const modulo = (...p) => path.join(RAIZ, "node_modules", ...p);

function node(script, ...args) {
  const r = spawnSync(process.execPath, [script, ...args], { cwd: RAIZ, encoding: "utf8" });
  return { ok: r.status === 0, saida: `${r.stdout ?? ""}${r.stderr ?? ""}` };
}

export const instalado = () => fs.existsSync(modulo("vitest", "vitest.mjs"));

export const PASSOS = {
  estrutura() {
    const problemas = conferirEstrutura(path.join(RAIZ, "src"));
    return { ok: problemas.length === 0, saida: problemas.join("\n") };
  },
  lint: () => node(modulo("eslint", "bin", "eslint.js"), "src", "--max-warnings=0"),
  tipos: () => node(modulo("typescript", "bin", "tsc")),
  testes: () => node(modulo("vitest", "vitest.mjs"), "run"),
  // O build só existe depois que a primeira tarefa criar a página.
  build: () =>
    fs.existsSync(path.join(RAIZ, "index.html"))
      ? node(modulo("vite", "bin", "vite.js"), "build")
      : { ok: true, saida: "" },
};

/** Roda os passos na ordem e para no primeiro que falhar. */
export function rodar(nomes) {
  if (!instalado()) return { ok: false, passo: "instalação", saida: "Faltam as dependências. Rode: npm install" };
  for (const nome of nomes) {
    const r = PASSOS[nome]();
    if (!r.ok) return { ok: false, passo: nome, saida: r.saida };
  }
  return { ok: true };
}
