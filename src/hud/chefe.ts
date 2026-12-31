import type { ReadonlyWorld } from "../mundo/world";
import { achar } from "./elemento";

/** Mostra a vida do chefe enquanto ele estiver na arena. */
export function criarBarraDoChefe(): (world: ReadonlyWorld) => void {
  const caixa = achar("chefe");
  const barra = achar("vida-chefe");
  const nome = achar("nome-chefe");
  let mostrada = 0;

  return (world) => {
    const [quem] = world.with("boss", "health");
    const resta = quem ? quem.health.remaining / quem.boss.total : 0;
    // O nome muda com quem está na arena.
    const titulo = quem?.lord ? "Lorde do Instante" : quem?.stormHeart ? "Coração da Tormenta" : "Guardião Escarlate";
    if (nome.textContent !== titulo) nome.textContent = titulo;
    if (resta === mostrada) return;
    mostrada = resta;
    caixa.hidden = resta === 0;
    barra.style.width = `${resta * 100}%`;
  };
}
