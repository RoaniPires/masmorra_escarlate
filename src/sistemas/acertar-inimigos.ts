import { ADAGA } from "../calculo/adaga";
import { ESCARAVELHO } from "../calculo/inimigos";
import type { Componentes, Posicao } from "../componentes/componentes";
import { avisar } from "../entidades/evento";
import { ferirInimigo } from "../entidades/ferida";
import { criarTiro } from "../entidades/tiro";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** Do centro do tiro até a borda, em casas. */
const RAIO_DO_TIRO = 0.25;
/** Até quantas casas do inimigo acertado o tiro ricocheteia. */
const ALCANCE_DO_SALTO = 6;

/**
 * Gasta o tiro que encostou e fere o inimigo; a morte e o que ela deixa ficam em ferirInimigo.
 */
export function sistemaAcertarInimigos(mundo: Mundo, { sortear }: Quadro): void {
  for (const tiro of mundo.with("tiro", "posicao")) {
    for (const inimigo of mundo.with("persegue", "posicao", "raio")) {
      if (tiro.salto?.feridos.includes(inimigo)) continue;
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
      // De onde ele salta: a morte pode tirar o inimigo do mundo.
      const { x: deX, z: deZ } = inimigo.posicao;
      if (ferirInimigo(mundo, inimigo, tiro.dano ?? 1, sortear) && tiro.adaga) paralisar(mundo, inimigo, sortear);
      ricochetear(mundo, tiro, inimigo, { x: deX, z: deZ });
      break;
    }
  }
}

/** Manda o tiro para o inimigo mais próximo de quem ele acertou, sem repetir ninguém. */
function ricochetear(mundo: Mundo, tiro: Partial<Componentes>, acertado: Partial<Componentes>, de: Posicao): void {
  const { salto, posicao, velocidade, adaga, dano } = tiro;
  if (!salto || salto.resta <= 0 || !posicao || !velocidade || tiro.refletido) return;
  const feridos = [...salto.feridos, acertado];
  let alvo: Partial<Componentes> | undefined;
  let destino = posicao;
  let perto = ALCANCE_DO_SALTO;
  for (const inimigo of mundo.with("persegue", "posicao")) {
    const distancia = Math.hypot(inimigo.posicao.x - de.x, inimigo.posicao.z - de.z);
    if (distancia > perto || feridos.includes(inimigo)) continue;
    perto = distancia;
    alvo = inimigo;
    destino = inimigo.posicao;
  }
  if (!alvo) return;
  const rapidez = Math.hypot(velocidade.x, velocidade.z);
  const angulo = Math.atan2(destino.z - posicao.z, destino.x - posicao.x);
  criarTiro(
    mundo,
    { x: posicao.x, z: posicao.z },
    { x: Math.cos(angulo) * rapidez, z: Math.sin(angulo) * rapidez },
    { adaga, alvo, dano, saltos: salto.resta - 1, feridos },
  );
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
