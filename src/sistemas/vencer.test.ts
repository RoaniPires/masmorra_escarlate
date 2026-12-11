import { expect, test } from "vitest";
import { criarMundo } from "../mundo/mundo";
import { sistemaVencer } from "./vencer";

interface Situacao { chamados: number; chefeVivo: boolean; jogadorVivo: boolean }

function preparar({ chamados, chefeVivo, jogadorVivo }: Situacao) {
  const mundo = criarMundo();
  const relogio = { segundos: 130, chefes: chamados, derrotados: 0, proximoChefe: Infinity };
  mundo.add({ relogio });
  if (chefeVivo) mundo.add({ chefe: { total: 10 } });
  if (jogadorVivo) mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 } });
  const passar = () => sistemaVencer(mundo);
  const avisos = () => [...mundo.with("evento")].map((e) => e.evento.tipo);
  return { relogio, passar, avisos };
}

test("matar o chefe conta a vitória e avisa", () => {
  const { relogio, passar, avisos } = preparar({ chamados: 1, chefeVivo: false, jogadorVivo: true });
  passar();
  expect(relogio.derrotados).toBe(1);
  expect(avisos()).toEqual(["vitoria"]);
});

test("a partida segue, e o próximo chefe vem 2 minutos depois", () => {
  const { relogio, passar } = preparar({ chamados: 1, chefeVivo: false, jogadorVivo: true });
  passar();
  expect(relogio.proximoChefe).toBe(250);
});

test("cada chefe conta uma vez só", () => {
  const { relogio, passar } = preparar({ chamados: 1, chefeVivo: false, jogadorVivo: true });
  passar();
  passar();
  expect(relogio.derrotados).toBe(1);
});

test("com o chefe vivo, ainda não", () => {
  const { relogio, passar } = preparar({ chamados: 1, chefeVivo: true, jogadorVivo: true });
  passar();
  expect(relogio.derrotados).toBe(0);
});

test("antes do chefe vir, ainda não", () => {
  const { relogio, passar } = preparar({ chamados: 0, chefeVivo: false, jogadorVivo: true });
  passar();
  expect(relogio.derrotados).toBe(0);
});

test("quem morre junto com o chefe não conta", () => {
  const { relogio, passar } = preparar({ chamados: 1, chefeVivo: false, jogadorVivo: false });
  passar();
  expect(relogio.derrotados).toBe(0);
});
