// Runs by itself on npm install: turns the hooks on and sets the right author for this clone's commits.
import { spawnSync } from "node:child_process";
import { AUTHOR } from "./author.mjs";

const git = (...args) => spawnSync("git", args, { stdio: "ignore" }).status === 0;
if (git("rev-parse", "--git-dir")) {
  git("config", "core.hooksPath", ".githooks");
  git("config", "user.name", AUTHOR.name);
  git("config", "user.email", AUTHOR.email);
}
