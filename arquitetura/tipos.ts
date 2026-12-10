// Prova, na checagem de tipos, o que o compilador já impede. Se uma dessas linhas passar a
// compilar, o tsc acusa o @ts-expect-error sobrando. Este arquivo nunca roda.
import { criarMundo, soLeitura } from "../src/mundo/mundo";

export function provas(): void {
  const mundo = criarMundo();
  const leitura = soLeitura(mundo);

  for (const e of mundo.with("posicao")) {
    e.posicao.x = 1; // mudar o valor de um componente pode
    // @ts-expect-error trocar o componente inteiro na mão não pode
    e.posicao = { x: 0, z: 0 };
  }
  for (const e of leitura.with("posicao")) {
    // @ts-expect-error render e hud não mudam valor
    e.posicao.x = 1;
  }
  // @ts-expect-error render e hud não criam entidade
  leitura.add({});
}
