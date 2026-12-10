import { BoxGeometry, Color, InstancedMesh, Matrix4, MeshStandardMaterial, type Scene } from "three";
import type { MundoLeitura } from "../mundo/mundo";
import { VISUAL } from "./corpos";

const MAXIMO = 300;
const GRAVIDADE = 14;
const DURACAO = 0.6;

interface Pedaco {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  resta: number;
  cor: Color;
}

/** Devolve a função que faz os inimigos estourarem em pedaços ao morrer. */
export function criarEstilhacos(cena: Scene): (mundo: MundoLeitura, dt: number) => void {
  const malha = new InstancedMesh(new BoxGeometry(0.22, 0.22, 0.22), new MeshStandardMaterial(), MAXIMO);
  malha.frustumCulled = false;
  malha.count = 0;
  cena.add(malha);

  let pedacos: Pedaco[] = [];
  const matriz = new Matrix4();

  return (mundo, dt) => {
    for (const { evento, posicao } of mundo.with("evento", "posicao")) {
      const quem = evento.tipo === "morte" ? evento.quem : evento.tipo === "fim" ? "heroi" : undefined;
      if (quem) pedacos.push(...estourar(posicao.x, posicao.z, quem));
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
      const tamanho = p.resta / DURACAO;
      matriz.makeScale(tamanho, tamanho, tamanho).setPosition(p.x, p.y, p.z);
      malha.setMatrixAt(i, matriz);
      malha.setColorAt(i, p.cor);
    }
    malha.count = pedacos.length;
    malha.instanceMatrix.needsUpdate = true;
    if (malha.instanceColor) malha.instanceColor.needsUpdate = true;
  };
}

function estourar(x: number, z: number, quem: keyof typeof VISUAL): Pedaco[] {
  const { tamanho, cor } = VISUAL[quem];
  return Array.from({ length: Math.round(6 + tamanho * 8) }, () => {
    const angulo = Math.random() * Math.PI * 2;
    const forca = 2 + Math.random() * 4;
    return {
      x,
      y: tamanho / 2,
      z,
      vx: Math.cos(angulo) * forca,
      vy: 2 + Math.random() * 4,
      vz: Math.sin(angulo) * forca,
      resta: DURACAO * (0.6 + Math.random() * 0.4),
      cor: new Color(cor),
    };
  });
}
