import { expect, test } from "vitest";
import { createWorld } from "../mundo/world";
import { criarJogador } from "./jogador";

test("o jogador nasce parado no centro da arena", () => {
  const world = createWorld();
  criarJogador(world);

  const [player] = world.with("player", "position", "velocity", "appearance");
  expect(player?.position).toEqual({ x: 0, z: 0 });
  expect(player?.velocity).toEqual({ x: 0, z: 0 });
});

test("a arcanista atira três vezes por segundo", () => {
  const world = createWorld();
  criarJogador(world);
  expect(world.with("weapon").first?.weapon.interval).toBeCloseTo(0.33);
});
