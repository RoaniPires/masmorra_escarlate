// Hook pre-push: só envia com a checagem verde e com tudo em commit.
import { execFileSync } from "node:child_process";
import { PASSOS, RAIZ, rodar } from "./passos.mjs";

if (execFileSync("git", ["status", "--porcelain"], { cwd: RAIZ, encoding: "utf8" }).trim()) {
  console.error("Push bloqueado: há mudanças sem commit, então a checagem não valeria para o que vai subir.");
  process.exit(1);
}
const r = rodar(Object.keys(PASSOS));
if (!r.ok) {
  console.error(`Push bloqueado: ${r.passo} falhou.\n${r.saida}`);
  process.exit(1);
}
