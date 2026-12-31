import { ADAGA } from "../calculo/adaga";
import type { Components, Position } from "../componentes/components";
import { criarTiro } from "../entidades/tiro";
import { avisar } from "../entidades/evento";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** Até quantas casas a arma alcança. */
const ALCANCE = 9;
const RAPIDEZ_DO_TIRO = 16;
/** Ângulo de saída entre dois tiros que vão no mesmo inimigo, em radianos: eles fazem a curva até ele. */
const ABERTURA = 0.75;
/** O máximo que se abre o leque inteiro num inimigo só, em radianos. */
const LEQUE = 2.4;
/** Vários tiros nascem numa roda em volta da arcanista, a esta distância dela, e não todos no mesmo ponto. */
const RODA = 0.9;
/** O menor ângulo entre dois tiros vizinhos na roda; com tiros demais para isso, eles a dividem por igual. */
const VAO = 0.4;

/**
 * Atira nos inimigos mais próximos de quem tem arma: cada tiro num inimigo diferente, do mais perto
 * para o mais longe; se sobrarem tiros, recomeçam pelo mais próximo. Com o Coração da Tormenta ao
 * alcance, metade dos tiros vai nele, senão a horda ficaria com todos.
 */
export function sistemaAtirar(world: GameWorld, { dt }: Frame): void {
  for (const { weapon, position } of world.with("weapon", "position")) {
    // Com o Pulso Glacial, quem ataca é a nevasca.
    if (weapon.pulse) continue;
    weapon.timeLeft = Math.max(0, weapon.timeLeft - dt);
    if (weapon.timeLeft > 0) continue;

    const alvos = escolherAlvos(maisProximos(world, position), weapon.shots);
    if (alvos.length === 0) continue;

    const saltos = (weapon.bounces ?? 0) + (weapon.dagger ? ADAGA.saltos : 0);
    const rapidez = weapon.dagger ? ADAGA.rapidez : RAPIDEZ_DO_TIRO;
    const saidas = [];
    for (let i = 0; i < weapon.shots; i++) {
      const alvo = alvos[i % alvos.length];
      const destino = alvo?.position ?? position;
      const mira = Math.atan2(destino.z - position.z, destino.x - position.x);
      // Os tiros que vão no mesmo inimigo saem abertos em volta dele (com 3, desvios -1, 0 e 1) e se fecham nele.
      const noMesmo = Math.ceil((weapon.shots - (i % alvos.length)) / alvos.length);
      const ordem = Math.floor(i / alvos.length);
      const abertura = Math.min(ABERTURA, LEQUE / Math.max(1, noMesmo - 1));
      const longe = Math.hypot(destino.x - position.x, destino.z - position.z);
      saidas.push({ alvo, longe, angulo: mira + (ordem - (noMesmo - 1) / 2) * abertura });
    }
    afastar(saidas);
    for (const { alvo, longe, angulo } of saidas) {
      // Quem já está colado não pode ficar para dentro da roda.
      const raio = weapon.shots === 1 ? 0 : Math.min(RODA, longe / 2);
      const x = Math.cos(angulo);
      const z = Math.sin(angulo);
      criarTiro(
        world,
        { x: position.x + x * raio, z: position.z + z * raio },
        { x: x * rapidez, z: z * rapidez },
        { adaga: weapon.dagger, alvo, dano: weapon.damage, saltos },
      );
    }
    avisar(world, { kind: "shot" }, position);
    weapon.timeLeft = weapon.interval;
  }
}

/** Um alvo por tiro, do mais perto para o mais longe; o Coração da Tormenta fica com um sim, um não. */
function escolherAlvos(perto: Partial<Components>[], tiros: number): Partial<Components>[] {
  const coracao = perto.find((inimigo) => inimigo.stormHeart);
  const outros = perto.filter((inimigo) => inimigo !== coracao);
  if (!coracao || outros.length === 0) return perto.slice(0, tiros);
  return Array.from({ length: tiros }, (_, i) => (i % 2 === 0 ? coracao : outros[((i - 1) / 2) % outros.length] ?? coracao));
}

/** Empurra os ângulos vizinhos na roda até ninguém sair em cima de ninguém, mexendo o mínimo em cada um. */
function afastar(saidas: { angulo: number }[]): void {
  if (saidas.length < 2) return;
  const volta = Math.PI * 2;
  for (const saida of saidas) saida.angulo = ((saida.angulo % volta) + volta) % volta;
  if (saidas.length * VAO > volta * 0.8) {
    // A roda está cheia: cada um fica com uma fatia igual, na mesma ordem.
    saidas.sort((a, b) => a.angulo - b.angulo);
    const inicio = saidas[0]?.angulo ?? 0;
    saidas.forEach((saida, i) => (saida.angulo = inicio + (i / saidas.length) * volta));
    return;
  }
  for (let passada = 0; passada < 40; passada++) {
    saidas.sort((a, b) => a.angulo - b.angulo);
    let mexeu = false;
    saidas.forEach((saida, i) => {
      const seguinte = saidas[(i + 1) % saidas.length];
      if (!seguinte) return;
      const falta = VAO - (seguinte.angulo + (i + 1 === saidas.length ? volta : 0) - saida.angulo);
      if (falta < 1e-3) return;
      saida.angulo -= falta / 2;
      seguinte.angulo += falta / 2;
      mexeu = true;
    });
    if (!mexeu) return;
  }
}

/** Os inimigos ao alcance, do mais perto para o mais longe. */
function maisProximos(world: GameWorld, origem: Position): Partial<Components>[] {
  const perto: { inimigo: Partial<Components>; distancia: number }[] = [];
  for (const inimigo of world.with("chase", "position")) {
    const distancia = Math.hypot(inimigo.position.x - origem.x, inimigo.position.z - origem.z);
    if (distancia <= ALCANCE) perto.push({ inimigo, distancia });
  }
  return perto.sort((a, b) => a.distancia - b.distancia).map((p) => p.inimigo);
}
