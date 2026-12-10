import { CanvasTexture, Sprite, SpriteMaterial, type Scene } from "three";

const MAXIMO = 48;

export interface Poeira {
  soltar: (nuvem: { x: number; z: number; quantos: number; forca: number; tamanho: number }) => void;
  desenhar: (dt: number) => void;
}

/** Nuvens de pó que se espalham rente ao chão e somem. */
export function criarPoeira(cena: Scene): Poeira {
  const textura = desenharNuvem();
  const graos = Array.from({ length: MAXIMO }, () => {
    const material = new SpriteMaterial({ map: textura, color: "#8a6a66", transparent: true, opacity: 0, depthWrite: false });
    const sprite = new Sprite(material);
    sprite.visible = false;
    cena.add(sprite);
    return { sprite, material, vx: 0, vy: 0, vz: 0, idade: 1, dura: 1, tamanho: 1 };
  });
  let proximo = 0;

  return {
    soltar: ({ x, z, quantos, forca, tamanho }) => {
      for (let i = 0; i < quantos; i++) {
        const grao = graos[proximo];
        proximo = (proximo + 1) % MAXIMO;
        if (!grao) continue;
        const volta = Math.random() * Math.PI * 2;
        const impulso = forca * (0.4 + Math.random() * 0.8);
        grao.vx = Math.cos(volta) * impulso;
        grao.vz = Math.sin(volta) * impulso;
        grao.vy = 0.5 + Math.random() * forca * 0.35;
        grao.idade = 0;
        grao.dura = 0.7 + Math.random() * 0.7;
        grao.tamanho = tamanho * (0.7 + Math.random() * 0.7);
        grao.material.rotation = Math.random() * 6;
        grao.sprite.position.set(x, 0.25, z);
      }
    },
    desenhar: (dt) => {
      const freio = Math.exp(-dt * 2.6);
      for (const grao of graos) {
        grao.idade += dt;
        const t = grao.idade / grao.dura;
        grao.sprite.visible = t < 1;
        if (t >= 1) continue;
        grao.vx *= freio;
        grao.vy *= freio;
        grao.vz *= freio;
        grao.sprite.position.x += grao.vx * dt;
        grao.sprite.position.y += grao.vy * dt;
        grao.sprite.position.z += grao.vz * dt;
        grao.sprite.scale.setScalar(grao.tamanho * (0.5 + Math.sqrt(t) * 1.5));
        grao.material.opacity = (1 - t) ** 1.5 * 0.42;
      }
    },
  };
}

function desenharNuvem(): CanvasTexture {
  const tela = document.createElement("canvas");
  tela.width = 64;
  tela.height = 64;
  const c = tela.getContext("2d");
  if (c) {
    for (const [x, y, r] of [[32, 32, 30], [24, 28, 18], [40, 36, 20]] as const) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(255,255,255,0.6)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    }
  }
  return new CanvasTexture(tela);
}
