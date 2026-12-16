import { ADAGA } from "../calculo/adaga";
import { ESCARAVELHO } from "../calculo/inimigos";
import type { Componentes } from "../componentes/componentes";
import { avisar } from "../entidades/evento";
import { ferirInimigo } from "../entidades/ferida";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** Do centro do tiro até a borda, em casas. */
const RAIO_DO_TIRO = 0.25;

/**
 * Gasta o tiro que encostou e fere o inimigo; a morte e o que ela deixa ficam em ferirInimigo.
 */
export function sistemaAcertarInimigos(mundo: Mundo, { sortear }: Quadro): void {
  for (const tiro of mundo.with("tiro", "posicao")) {
    for (const inimigo of mundo.with("persegue", "posicao", "raio")) {
      const x = inimigo.posicao.x - tiro.posicao.x;
      const z = inimigo.posicao.z - tiro.posicao.z;
      if (Math.hypot(x, z) > RAIO_DO_TIRO + inimigo.raio) continue;
      // O tiro devolvido pela pá passa pelos escaravelhos; nos outros, acerta.
      if (tiro.refletido && inimigo.escaravelho) continue;
      if (inimigo.pa && inimigo.escaravelho && pelaFrente(inimigo.escaravelho.rumo, -x, -z)) {
        devolver(mundo, tiro, inimigo.escaravelho.rumo, sortear());
        gastarPa(mundo, inimigo);
        break;
      }

      mundo.remove(tiro);
      // A estrela tira 1; a adaga, um terço, e paralisa quem aguenta.
      if (ferirInimigo(mundo, inimigo, tiro.adaga ? ADAGA.dano : 1, sortear) && tiro.adaga) paralisar(mundo, inimigo, sortear);
      break;
    }
  }
}

/**
 * A adaga paralisa quem não está paralisado; a paralisia não se renova. No chefe, só num 20 no d20.
 * Paralisado, ele para na hora.
 */
function paralisar(mundo: Mundo, inimigo: Partial<Componentes>, sortear: () => number): void {
  if (inimigo.paralisado) return;
  if (inimigo.chefe && sortear() < 1 - ADAGA.chanceNoChefe) return;
  mundo.addComponent(inimigo, "paralisado", { resta: ADAGA.paralisia });
  if (inimigo.velocidade) {
    inimigo.velocidade.x = 0;
    inimigo.velocidade.z = 0;
  }
}

/** Diz se o ponto (relativo ao escaravelho) está do lado para onde ele está virado. */
function pelaFrente(rumo: number, x: number, z: number): boolean {
  return Math.sin(rumo) * x + Math.cos(rumo) * z > 0;
}

/** Espelha o tiro na pá e o desvia um pouco, para qualquer lado. */
function devolver(mundo: Mundo, tiro: Partial<Componentes>, rumo: number, sorteio: number): void {
  const frente = { x: Math.sin(rumo), z: Math.cos(rumo) };
  if (tiro.velocidade) {
    const { x, z } = tiro.velocidade;
    const contra = Math.min(0, x * frente.x + z * frente.z);
    const espelhoX = x - 2 * contra * frente.x;
    const espelhoZ = z - 2 * contra * frente.z;
    const desvio = (sorteio * 2 - 1) * ESCARAVELHO.desvio;
    tiro.velocidade.x = espelhoX * Math.cos(desvio) - espelhoZ * Math.sin(desvio);
    tiro.velocidade.z = espelhoX * Math.sin(desvio) + espelhoZ * Math.cos(desvio);
  }
  mundo.addComponent(tiro, "refletido", true);
  if (tiro.posicao) avisar(mundo, { tipo: "reflexo" }, tiro.posicao);
}

/** Cada tiro devolvido gasta a pá; quando ela quebra, o escaravelho fica lento. */
function gastarPa(mundo: Mundo, inimigo: Partial<Componentes>): void {
  if (!inimigo.pa) return;
  inimigo.pa.resta -= 1;
  if (inimigo.pa.resta > 0) return;
  mundo.removeComponent(inimigo, "pa");
  inimigo.persegue = ESCARAVELHO.ferido;
}
