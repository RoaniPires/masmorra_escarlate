// pre-push hook: only sends with a green check and everything committed.
import { execFileSync } from "node:child_process";
import { ROOT, run } from "./steps.mjs";

if (execFileSync("git", ["status", "--porcelain"], { cwd: ROOT, encoding: "utf8" }).trim()) {
  console.error("Push bloqueado: há mudanças sem commit, então a checagem não valeria para o que vai subir.");
  process.exit(1);
}
const r = run();
if (!r.ok) {
  console.error(`Push bloqueado: ${r.step} falhou.\n${r.output}`);
  process.exit(1);
}
