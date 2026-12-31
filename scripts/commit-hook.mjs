// commit-msg hook: author, message and TDD cycle. Any unexpected error also blocks.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { AUTHOR } from "./author.mjs";
import { ROOT, run, STEPS } from "./steps.mjs";

function block(reason) {
  console.error(`Commit bloqueado: ${reason}`);
  process.exit(1);
}
const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();

const message = fs.readFileSync(process.argv[2], "utf8");
const identity = `${AUTHOR.name} <${AUTHOR.email}>`;
for (const who of ["GIT_AUTHOR_IDENT", "GIT_COMMITTER_IDENT"]) {
  if (!git("var", who).startsWith(`${identity} `)) block(`o commit tem de sair como ${identity}. Rode: npm run prepare`);
}
if (/co-authored-by|claude-session|generated with|claude\.ai/i.test(message)) block("a mensagem não pode ter assinatura nem link do Claude.");

const lines = message.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#"));
const type = /^(teste|cobertura|jogo|refatora|harness|docs): \S/.exec(lines[0] ?? "")?.[1];
if (lines.length !== 1 || !type) block('use uma linha só, "<prefixo>: <descrição>", com teste, cobertura, jogo, refatora, harness ou docs.');

if (type === "teste") {
  const base = run(["structure", "lint"]);
  if (!base.ok) block(`${base.step} falhou.\n${base.output}`);
  if (STEPS.tests.run().ok) block('"teste:" precisa de um teste falhando. Teste que já nasce verde vai em "cobertura:".');
  process.exit(0);
}
if (type === "cobertura") {
  const others = git("diff", "--cached", "--name-only").split("\n").filter((a) => !/\.test\.(ts|mjs)$/.test(a));
  if (others.length) block(`"cobertura:" só aceita arquivos de teste. Fora disso: ${others.join(", ")}`);
}
const r = run();
if (!r.ok) block(`${r.step} falhou.\n${r.output}`);
