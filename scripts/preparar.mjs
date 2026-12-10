// Roda sozinho no npm install: liga os hooks e põe o autor certo nos commits deste clone.
import { spawnSync } from "node:child_process";
import { AUTOR } from "./autor.mjs";

const git = (...args) => spawnSync("git", args, { stdio: "ignore" }).status === 0;
if (git("rev-parse", "--git-dir")) {
  git("config", "core.hooksPath", ".githooks");
  git("config", "user.name", AUTOR.nome);
  git("config", "user.email", AUTOR.email);
}
