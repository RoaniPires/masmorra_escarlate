import type { Scene, Texture } from "three";
import { Matrix4, Quaternion, Vector3 } from "three";
import { ARRIVAL_SECONDS, LORD } from "../../calculo/boss";
import type { GameEvent } from "../../componentes/components";
import type { ReadonlyWorld } from "../../mundo/world";
import { type Particles } from "../disparos/particles";
import { montarLorde } from "./escultura";
import { randomBetween } from "../math";

/** Segundos que o corte leva da descida até o fim do movimento, e o Lorde para desabar. */
const DEPOIS_DO_CORTE = 0.45;
const QUEDA = 2.2;
/** Altura de onde ele desce na chegada, e a altura em que flutua. */
const DO_ALTO = 9;
const FLUTUA = 0.6;

interface Corte { x: number; z: number; angulo: number; eco: boolean; falta: number }

/** Desenha o Lorde do Instante, o eco dos golpes e o Coração da Tormenta. Devolve a função que os atualiza a cada quadro. */
export function criarLorde(cena: Scene, ambiente: Texture, brilho: Particles, fumaca: Particles): (world: ReadonlyWorld, dt: number) => void {
  const relogio = { value: 0 };
  const { lorde, eco, coracao, estado, estadoEco, estadoCoracao } = montarLorde(relogio, ambiente);
  for (const malha of [lorde, eco, coracao]) {
    malha.count = 0;
    cena.add(malha);
  }
  const L = { x: 0, z: 0, giro: 0, golpe: -1, morte: 0, pressa: 0, ativo: false };
  const E = { x: 0, z: 0, giro: 0, golpe: -1, some: 1 };
  const Co = { x: 0, z: 0, cresce: 0, ativo: false, morre: 0 };
  const cortes = new Map<object, Corte>();
  const matriz = new Matrix4();
  const lugar = new Vector3();
  const rotacao = new Quaternion();
  const eixo = new Vector3(0, 1, 0);
  const tamanho = new Vector3();

  /** Ângulo do chão (atan2 em z, x) para o giro do modelo, que olha para +z. */
  const giroDe = (angulo: number) => Math.PI / 2 - angulo;

  /** Aviso no chão: faíscas no arco por onde o corte vai passar. */
  function avisar(c: Corte, forca: number): void {
    for (let i = 0; i < 3; i++) {
      const a = c.angulo + randomBetween(-LORD.slash.halfAngle, LORD.slash.halfAngle), r = LORD.slash.range * randomBetween(0.92, 1);
      brilho.release({ x: c.x + Math.cos(a) * r, y: 0.06, z: c.z + Math.sin(a) * r, vy: 0.3, life: 0.25, size: [0.16 * forca, 0.04], color: ["#ff4a2a", "#a0000a"], alpha: [0.9, 0] });
    }
  }

  /** O corte descendo: um leque de faíscas e poeira vermelha. */
  function cortar(c: Corte): void {
    const forca = c.eco ? 0.8 : 1;
    for (let i = 0; i < 46; i++) {
      const a = c.angulo + randomBetween(-LORD.slash.halfAngle, LORD.slash.halfAngle), r = randomBetween(1.2, LORD.slash.range);
      const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
      brilho.release({ x, y: randomBetween(0.05, 0.4), z, vx: Math.cos(a) * 2, vy: randomBetween(0.5, 2.5), vz: Math.sin(a) * 2, gravity: -8, life: randomBetween(0.3, 0.7), size: [0.18 * forca, 0.03], color: ["#ffd0a0", "#ff1a1a"], alpha: [1, 0.4] });
      if (i % 3 === 0) fumaca.release({ x, y: 0.1, z, vx: randomBetween(-0.5, 0.5), vy: randomBetween(0.2, 0.8), vz: randomBetween(-0.5, 0.5), life: randomBetween(0.6, 1), size: [0.4, 1.2], color: ["#6a0a14", "#200006"], alpha: [0.45, 0] });
    }
  }

  function pintar(malha: typeof lorde, x: number, y: number, z: number, giro: number, escala: number): void {
    matriz.compose(lugar.set(x, y, z), rotacao.setFromAxisAngle(eixo, giro), tamanho.setScalar(escala));
    malha.setMatrixAt(0, matriz);
    malha.instanceMatrix.needsUpdate = true;
  }

  return (world, dt) => {
    relogio.value += dt;
    const eventos = [...world.with("event")];
    const houve = (tipo: GameEvent["kind"], quem?: GameEvent["who"]) => eventos.some(({ event }) => event.kind === tipo && (quem === undefined || event.who === quem));
    const [player] = world.with("player", "position");

    // Os cortes: acompanha cada um enquanto desce e solta o efeito quando ele some.
    const vistos = new Set<object>();
    for (const entidade of world.with("slash", "position")) {
      vistos.add(entidade);
      const { slash, position } = entidade;
      cortes.set(entidade, { x: position.x, z: position.z, angulo: slash.angle, eco: slash.echo, falta: slash.timeLeft });
      if (slash.timeLeft < LORD.slash.windup) avisar({ x: position.x, z: position.z, angulo: slash.angle, eco: slash.echo, falta: slash.timeLeft }, slash.echo ? 0.8 : 1);
    }
    for (const [entidade, c] of cortes) {
      if (vistos.has(entidade)) continue;
      cortes.delete(entidade);
      cortar(c);
      if (c.eco) E.golpe = Math.max(E.golpe, 0.5);
      else L.golpe = Math.max(L.golpe, 0.5);
    }
    const principal = [...cortes.values()].find((c) => !c.eco);
    const doEco = [...cortes.values()].find((c) => c.eco);

    // O Lorde.
    const [vivo] = world.with("lord", "position");
    if (vivo) {
      if (!L.ativo) {
        // Chegou (ou voltou do coração): começa no lugar dele.
        L.x = vivo.position.x; L.z = vivo.position.z; L.morte = 0; L.golpe = -1; L.ativo = true;
        if (houve("revive")) L.pressa = 1.5;
      }
      L.x = vivo.position.x; L.z = vivo.position.z;
      if (player) {
        const alvo = Math.atan2(player.position.x - L.x, player.position.z - L.z);
        L.giro += Math.atan2(Math.sin(alvo - L.giro), Math.cos(alvo - L.giro)) * Math.min(1, dt * 3);
      }
      if (principal) L.golpe = 0.5 * Math.max(0, 1 - principal.falta / LORD.slash.windup);
      else if (L.golpe >= 0.5) L.golpe += dt / (DEPOIS_DO_CORTE * 2);
      if (L.golpe >= 1) L.golpe = -1;
      // Na chegada, desce do alto com os anéis disparados.
      const chegando = vivo.arriving ? 1 - vivo.arriving.timeLeft / ARRIVAL_SECONDS : 1;
      const desce = 1 - (1 - chegando) ** 3;
      L.pressa = Math.max(L.pressa - dt * 0.8, vivo.arriving ? 1 : 0);
      if (vivo.arriving && Math.random() < 0.8) brilho.release({ x: L.x + randomBetween(-2, 2), y: randomBetween(0.5, 4), z: L.z + randomBetween(-2, 2), vy: randomBetween(-1, 1), life: randomBetween(0.5, 1), size: [0.12, 0.03], color: ["#ff8a5a", "#c0101a"], alpha: [1, 0] });
      pintar(lorde, L.x, FLUTUA + DO_ALTO * (1 - desce), L.z, L.giro, 1);
      lorde.count = 1;
    } else if (L.ativo) {
      // Sumiu: se caiu de fato, desaba; se a partida recomeçou, some de uma vez.
      L.ativo = false;
      L.morte = houve("death", "lord") ? 0.001 : 0;
      if (L.morte === 0) lorde.count = 0;
    }
    if (!vivo && L.morte > 0) {
      L.morte = Math.min(1, L.morte + dt / QUEDA);
      if (Math.random() < 0.6) fumaca.release({ x: L.x + randomBetween(-0.8, 0.8), y: randomBetween(0.5, 3.5), z: L.z + randomBetween(-0.5, 0.5), vy: randomBetween(0.5, 1.5), life: randomBetween(0.8, 1.4), size: [0.4, 1.4], color: ["#3a0a10", "#100004"], alpha: [0.6, 0] });
      lorde.count = L.morte < 1 ? 1 : 0;
    }
    estado.setXYZW(0, 0.3, Math.max(0, L.golpe), L.morte, Math.min(1, L.pressa));
    estado.needsUpdate = true;

    // O eco: aparece congelado onde o Lorde estava e repete o golpe; depois some.
    if (doEco) {
      E.x = doEco.x; E.z = doEco.z; E.giro = giroDe(doEco.angulo); E.some = 0;
      E.golpe = 0.5 * Math.max(0, 1 - doEco.falta / LORD.slash.windup);
    } else if (E.golpe >= 0.5) {
      E.golpe += dt / (DEPOIS_DO_CORTE * 2);
      if (E.golpe >= 1) E.golpe = -1;
    } else E.some = Math.min(1, E.some + dt * 1.5);
    eco.count = E.some < 1 ? 1 : 0;
    if (eco.count) pintar(eco, E.x, FLUTUA, E.z, E.giro, 1);
    estadoEco.setXYZW(0, 0.3, Math.max(0, E.golpe), E.some, 0);
    estadoEco.needsUpdate = true;

    // O coração: brota do chão, bate e, destruído, murcha.
    const [batendo] = world.with("stormHeart", "position");
    if (batendo) {
      if (!Co.ativo) { Co.ativo = true; Co.cresce = 0; Co.morre = 0; }
      Co.x = batendo.position.x; Co.z = batendo.position.z;
      Co.cresce = Math.min(1, Co.cresce + dt / 1.5);
      if (Math.random() < 0.3) brilho.release({ x: Co.x + randomBetween(-1.5, 1.5), y: 0.05, z: Co.z + randomBetween(-1.5, 1.5), vy: randomBetween(0.5, 2), life: randomBetween(0.6, 1.2), size: [0.08, 0.02], color: ["#ff6a3a", "#c0101a"], alpha: [1, 0] });
    } else if (Co.ativo) {
      Co.ativo = false;
      Co.morre = houve("death", "stormHeart") ? 0.001 : 1;
    }
    if (!batendo && Co.morre > 0 && Co.morre < 1) Co.morre = Math.min(1, Co.morre + dt / 1.2);
    const brota = batendo ? Co.cresce : Co.morre > 0 && Co.morre < 1 ? 1 - Co.morre : 0;
    const bate = Math.pow(Math.max(0, Math.sin(relogio.value * 5)), 10) + 0.6 * Math.pow(Math.max(0, Math.sin(relogio.value * 5 - 0.9)), 10);
    coracao.count = brota > 0 ? 1 : 0;
    if (coracao.count) pintar(coracao, Co.x, -0.9 + 0.9 * Math.min(1, brota * 1.3), Co.z, 0, Math.max(0.001, brota) * (1 + 0.07 * bate));
    estadoCoracao.setXYZW(0, 0.5, 0, 0, 0);
    estadoCoracao.needsUpdate = true;
  };
}
