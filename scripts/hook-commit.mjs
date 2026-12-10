// Hook commit-msg: autor, mensagem e ciclo TDD. Qualquer erro inesperado também bloqueia.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { AUTOR } from "./autor.mjs";
import { PASSOS, RAIZ, rodar } from "./passos.mjs";

function bloquear(motivo) {
  console.error(`Commit bloqueado: ${motivo}`);
  process.exit(1);
}
const git = (...args) => execFileSync("git", args, { cwd: RAIZ, encoding: "utf8" }).trim();

const mensagem = fs.readFileSync(process.argv[2], "utf8");
const identidade = `${AUTOR.nome} <${AUTOR.email}>`;
for (const quem of ["GIT_AUTHOR_IDENT", "GIT_COMMITTER_IDENT"]) {
  if (!git("var", quem).startsWith(`${identidade} `)) bloquear(`o commit tem de sair como ${identidade}. Rode: npm run prepare`);
}
if (/co-authored-by|claude-session|generated with|claude\.ai/i.test(mensagem)) bloquear("a mensagem não pode ter assinatura nem link do Claude.");

const linhas = mensagem.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#"));
const tipo = /^(teste|cobertura|jogo|refatora|harness|docs): \S/.exec(linhas[0] ?? "")?.[1];
if (linhas.length !== 1 || !tipo) bloquear('use uma linha só, "<prefixo>: <descrição>", com teste, cobertura, jogo, refatora, harness ou docs.');

if (tipo === "teste") {
  const base = rodar(["estrutura", "lint"]);
  if (!base.ok) bloquear(`${base.passo} falhou.\n${base.saida}`);
  if (PASSOS.testes().ok) bloquear('"teste:" precisa de um teste falhando. Teste que já nasce verde vai em "cobertura:".');
  process.exit(0);
}
if (tipo === "cobertura") {
  const fora = git("diff", "--cached", "--name-only").split("\n").filter((a) => !/\.test\.(ts|mjs)$/.test(a));
  if (fora.length) bloquear(`"cobertura:" só aceita arquivos de teste. Fora disso: ${fora.join(", ")}`);
}
const r = rodar(Object.keys(PASSOS));
if (!r.ok) bloquear(`${r.passo} falhou.\n${r.saida}`);
