import { run } from "./steps.mjs";

const start = Date.now();
const r = run();
if (!r.ok) {
  console.error(`${r.output}\nchecagem FALHOU em: ${r.step}`);
  process.exit(1);
}
console.log(`checagem OK (${((Date.now() - start) / 1000).toFixed(1)} s)`);
