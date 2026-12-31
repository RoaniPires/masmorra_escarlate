import { CanvasTexture, Sprite, SpriteMaterial, type Scene } from "three";

const MAX = 48;

export interface Dust {
  release: (cloud: { x: number; z: number; count: number; strength: number; size: number }) => void;
  draw: (dt: number) => void;
}

/** Dust clouds that spread close to the floor and vanish. */
export function createDust(scene: Scene): Dust {
  const texture = drawCloud();
  const grains = Array.from({ length: MAX }, () => {
    const material = new SpriteMaterial({ map: texture, color: "#8a6a66", transparent: true, opacity: 0, depthWrite: false });
    const sprite = new Sprite(material);
    sprite.visible = false;
    scene.add(sprite);
    return { sprite, material, vx: 0, vy: 0, vz: 0, age: 1, duration: 1, size: 1 };
  });
  let next = 0;

  return {
    release: ({ x, z, count, strength, size }) => {
      for (let i = 0; i < count; i++) {
        const grain = grains[next];
        next = (next + 1) % MAX;
        if (!grain) continue;
        const turn = Math.random() * Math.PI * 2;
        const speed = strength * (0.4 + Math.random() * 0.8);
        grain.vx = Math.cos(turn) * speed;
        grain.vz = Math.sin(turn) * speed;
        grain.vy = 0.5 + Math.random() * strength * 0.35;
        grain.age = 0;
        grain.duration = 0.7 + Math.random() * 0.7;
        grain.size = size * (0.7 + Math.random() * 0.7);
        grain.material.rotation = Math.random() * 6;
        grain.sprite.position.set(x, 0.25, z);
      }
    },
    draw: (dt) => {
      const drag = Math.exp(-dt * 2.6);
      for (const grain of grains) {
        grain.age += dt;
        const t = grain.age / grain.duration;
        grain.sprite.visible = t < 1;
        if (t >= 1) continue;
        grain.vx *= drag;
        grain.vy *= drag;
        grain.vz *= drag;
        grain.sprite.position.x += grain.vx * dt;
        grain.sprite.position.y += grain.vy * dt;
        grain.sprite.position.z += grain.vz * dt;
        grain.sprite.scale.setScalar(grain.size * (0.5 + Math.sqrt(t) * 1.5));
        grain.material.opacity = (1 - t) ** 1.5 * 0.42;
      }
    },
  };
}

function drawCloud(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const c = canvas.getContext("2d");
  if (c) {
    for (const [x, y, r] of [[32, 32, 30], [24, 28, 18], [40, 36, 20]] as const) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(255,255,255,0.6)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    }
  }
  return new CanvasTexture(canvas);
}
