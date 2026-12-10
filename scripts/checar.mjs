import { PASSOS, rodar } from "./passos.mjs";

const inicio = Date.now();
const r = rodar(Object.keys(PASSOS));
if (!r.ok) {
  console.error(`${r.saida}\nchecagem FALHOU em: ${r.passo}`);
  process.exit(1);
}
console.log(`checagem OK (${((Date.now() - inicio) / 1000).toFixed(1)} s)`);
