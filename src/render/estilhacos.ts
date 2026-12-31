import { Color, Euler, InstancedMesh, Matrix4, MeshStandardMaterial, TetrahedronGeometry, type Scene, Vector3 } from "three";
import type { ReadonlyWorld } from "../mundo/world";
import { VISUAL } from "./corpos";

const MAXIMO = 300;
const GRAVIDADE = 14;
const DURACAO = 0.75;

/** Um punhado de pedaços para espalhar a partir de um ponto. */
export interface Estouro {
  x: number;
  y: number;
  z: number;
  cor: string;
  quantos: number;
  /** Rapidez dos pedaços. */
  forca: number;
  tamanho: number;
}

export interface Estilhacos {
  desenhar: (world: ReadonlyWorld, dt: number) => void;
  soltar: (estouro: Estouro) => void;
}

interface Pedaco {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  resta: number;
  tamanho: number;
  cor: Color;
}

/** Pedaços que voam quando alguém morre. O chefe cuida dos próprios. */
export function criarEstilhacos(cena: Scene): Estilhacos {
  const malha = new InstancedMesh(new TetrahedronGeometry(0.26), new MeshStandardMaterial({ flatShading: true }), MAXIMO);
  malha.frustumCulled = false;
  malha.count = 0;
  cena.add(malha);

  let pedacos: Pedaco[] = [];
  const matriz = new Matrix4();
  const giro = new Euler();
  const escala = new Vector3();

  const soltar = (estouro: Estouro) => {
    pedacos.push(...espalhar(estouro));
  };

  const desenhar: Estilhacos["desenhar"] = (world, dt) => {
    for (const { event, position } of world.with("event", "position")) {
      const quem = event.kind === "death" ? event.who : event.kind === "gameOver" ? "hero" : undefined;
      if (!quem || quem === "boss") continue;
      const { tamanho, cor } = VISUAL[quem];
      soltar({ ...position, y: tamanho / 2, cor, quantos: Math.round(6 + tamanho * 8), forca: 4, tamanho: 1 });
    }

    for (const p of pedacos) {
      p.resta -= dt;
      p.vy -= GRAVIDADE * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.1, p.y + p.vy * dt);
      p.z += p.vz * dt;
    }
    pedacos = pedacos.filter((p) => p.resta > 0).slice(-MAXIMO);

    for (const [i, p] of pedacos.entries()) {
      const tamanho = Math.min(1, p.resta / DURACAO) * p.tamanho;
      matriz.makeRotationFromEuler(giro.set(p.resta * 9 + i, p.resta * 7 + i, 0)).scale(escala.setScalar(tamanho)).setPosition(p.x, p.y, p.z);
      malha.setMatrixAt(i, matriz);
      malha.setColorAt(i, p.cor);
    }
    malha.count = pedacos.length;
    malha.instanceMatrix.needsUpdate = true;
    if (malha.instanceColor) malha.instanceColor.needsUpdate = true;
  };

  return { desenhar, soltar };
}

function espalhar({ x, y, z, cor, quantos, forca, tamanho }: Estouro): Pedaco[] {
  return Array.from({ length: quantos }, () => {
    const angulo = Math.random() * Math.PI * 2;
    const impulso = forca * (0.5 + Math.random());
    return {
      x,
      y,
      z,
      vx: Math.cos(angulo) * impulso,
      vy: forca * (0.5 + Math.random()),
      vz: Math.sin(angulo) * impulso,
      resta: DURACAO * (0.6 + Math.random() * 0.4) * (tamanho > 1 ? 1.5 : 1),
      tamanho: tamanho * (0.6 + Math.random() * 0.6),
      cor: new Color(cor),
    };
  });
}
