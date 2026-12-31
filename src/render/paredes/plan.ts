import { Euler, Matrix4, Quaternion, Vector3 } from "three";

/*
 * The layout of the living walls, random with a fixed seed: all with the same height, built stone by
 * stone, broken by pillars at irregular intervals (some fallen). Each gap between pillars has its own
 * character: torches, chains with shackles, a banner, a collapsed stretch, a nest of Storm crystals, or
 * nothing.
 */

const THEMES = ["torches", "chains", "banner", "collapse", "crystals", "nothing", "torches", "chains", "crystals"];

export const WALL_HEIGHT = 2.6;

export type Block = { m: Matrix4; tone: number };
export type WallPlan = {
  blocks: Block[]; torches: { pos: Vector3; heading: number; lit: boolean }[];
  chains: Matrix4[]; banners: Matrix4[]; crystals: Matrix4[]; tufts: Matrix4[];
};

function createRandom(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** The four walls: where each one starts and which way its inner face points. */
function faces(M: number) {
  return [
    { heading: 0, pointAt: (a: number, d: number) => new Vector3(a, 0, -M + d) },
    { heading: Math.PI, pointAt: (a: number, d: number) => new Vector3(-a, 0, M - d) },
    { heading: Math.PI / 2, pointAt: (a: number, d: number) => new Vector3(-M + d, 0, -a) },
    { heading: -Math.PI / 2, pointAt: (a: number, d: number) => new Vector3(M - d, 0, a) },
  ];
}

/** Builds everything that goes on the walls. The same seed always gives the same arena. */
export function planWalls(M: number, seed = 7): WallPlan {
  const r = createRandom(seed), plan: WallPlan = { blocks: [], torches: [], chains: [], banners: [], crystals: [], tufts: [] };
  const q = new Quaternion(), e = new Euler(), one = new Vector3(1, 1, 1);
  const place = (pos: Vector3, heading: number, size: Vector3, rx = 0, rz = 0) => new Matrix4().compose(pos, q.setFromEuler(e.set(rx, heading, rz, "YXZ")), size);

  for (const f of faces(M)) {
    const addBlock = (a: number, y: number, d: number, l: number, h: number, p: number, tone = r(), jitter = 0.03) =>
      plan.blocks.push({ m: place(f.pointAt(a, d).setY(y), f.heading + (r() - 0.5) * jitter, new Vector3(l, h, p), (r() - 0.5) * jitter, (r() - 0.5) * jitter), tone });
    const addRubble = (a: number, width: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const t = 0.12 + r() * 0.35, along = a + (r() - 0.5) * width, d = 0.2 + r() * 1.6 * r();
        plan.blocks.push({ m: place(f.pointAt(along, d).setY(t * 0.4), f.heading + r() * 6, new Vector3(t * (1.2 + r()), t, t * (1 + r())), (r() - 0.5) * 0.8, (r() - 0.5) * 0.8), tone: r() * 0.6 });
      }
    };

    // Pillars, at irregular intervals; one in every four fell halfway.
    const pillars: { a: number; broken: boolean }[] = [];
    for (let a = -M + 5 + r() * 4; a < M - 4; a += 9 + r() * 6) pillars.push({ a, broken: r() < 0.25 });

    // The top profile: where the wall collapsed, it is lower.
    const collapses: { a: number; halfWidth: number; loss: number }[] = [];
    const gaps: { from: number; to: number }[] = [];
    let previous = -M - 1;
    for (const p of [...pillars, { a: M + 1, broken: false }]) { gaps.push({ from: previous + 0.8, to: p.a - 0.8 }); previous = p.a; }
    const themes = gaps.map(() => THEMES[Math.floor(r() * THEMES.length)] ?? "nothing");
    gaps.forEach((v, i) => {
      if (themes[i] === "collapse" && v.to - v.from > 4) collapses.push({ a: (v.from + v.to) / 2 + (r() - 0.5) * 2, halfWidth: 1.4 + r() * 1.6, loss: 0.9 + r() * 0.8 });
    });
    const topAt = (a: number) => collapses.reduce((h, d) => Math.min(h, WALL_HEIGHT - d.loss * Math.max(0, 1 - Math.abs(a - d.a) / d.halfWidth) ** 0.7 - (Math.abs(a - d.a) < d.halfWidth ? r() * 0.25 : 0)), WALL_HEIGHT);
    const onPillar = (a: number) => pillars.some((p) => Math.abs(a - p.a) < 0.75);

    // The wall, course by course: each stone with its own length, depth and tone.
    let y = 0;
    while (y < WALL_HEIGHT - 0.05) {
      const h = Math.min(0.32 + r() * 0.2, WALL_HEIGHT - y);
      let a = -M - 1.2 + r() * 0.5;
      while (a < M + 1.2) {
        const l = 0.5 + r() * 0.8, middle = a + l / 2;
        const top = topAt(middle);
        const missing = y + h > top + 0.05 || (y + h >= WALL_HEIGHT - 0.01 && r() < 0.08);
        if (!missing && !onPillar(middle)) addBlock(middle, y + h / 2, -0.3 + (r() - 0.3) * 0.07, l - 0.035, h - 0.035, 0.9);
        a += l;
      }
      y += h;
    }
    for (const d of collapses) addRubble(d.a, d.halfWidth * 2, 14 + Math.floor(r() * 10));

    // Grass tufts at the foot of the wall (they grow when the arena is clean), denser where it collapsed.
    for (let a = -M; a < M; a += 0.35 + r() * 0.9) {
      const density = collapses.some((d) => Math.abs(a - d.a) < d.halfWidth + 1) ? 2 : 1;
      for (let k = 0; k < density; k++) {
        const t = 0.5 + r() * 0.9;
        plan.tufts.push(place(f.pointAt(a + (r() - 0.5) * 0.4, 0.25 + r() * 0.9 * r() * density), r() * 6, new Vector3(t, t * (0.7 + r() * 0.6), t)));
      }
    }

    // The pillars: wide base, drums and capital. The broken ones end in an irregular stump, with the rest
    // on the floor.
    for (const p of pillars) {
      const top = p.broken ? 1.3 + r() * 0.9 : WALL_HEIGHT + 0.6;
      addBlock(p.a, 0.2, -0.25, 1.8, 0.4, 1.5, 0.3);
      let yy = 0.4;
      while (yy < top - 0.05) {
        const h = Math.min(0.55 + r() * 0.25, top - yy), crooked = p.broken && yy + h >= top - 0.01 ? 0.25 : 0.03;
        addBlock(p.a, yy + h / 2, -0.3, 1.4, h - 0.04, 1.3, 0.2 + r() * 0.4, crooked);
        yy += h;
      }
      if (p.broken) addRubble(p.a + (r() - 0.5), 2.5, 6 + Math.floor(r() * 5));
      else addBlock(p.a, top + 0.14, -0.3, 1.75, 0.28, 1.55, 0.3);
      // About half of the intact pillars hold a torch.
      if (!p.broken && r() < 0.55) plan.torches.push({ pos: f.pointAt(p.a, 0.4).setY(1.95), heading: f.heading, lit: r() > 0.12 });
    }

    // What goes in each gap.
    gaps.forEach((v, i) => {
      const width = v.to - v.from, along = (t: number) => v.from + width * t;
      if (width < 1.5) return;
      switch (themes[i]) {
        case "torches": {
          const n = width > 7 ? 2 : 1;
          for (let k = 0; k < n; k++) plan.torches.push({ pos: f.pointAt(along((k + 0.5) / n + (r() - 0.5) * 0.15), 0.05).setY(1.55 + r() * 0.45), heading: f.heading, lit: r() > 0.15 });
          break;
        }
        case "chains": {
          // Chains hanging straight from hooks, each with its own length, some with a shackle.
          const n = 2 + Math.floor(r() * 3);
          for (let k = 0; k < n; k++) {
            const a = along(0.15 + 0.7 * r()), drop = 0.5 + r() * 1.4, hookY = 2.2 + r() * 0.25, links = Math.floor(drop / 0.12);
            for (let j = 0; j < links; j++) plan.chains.push(place(f.pointAt(a, 0.06).setY(hookY - j * 0.12), f.heading, one, 0, 0).multiply(new Matrix4().makeRotationY(j % 2 ? Math.PI / 2 : 0)));
            if (r() < 0.6) plan.chains.push(place(f.pointAt(a, 0.08).setY(hookY - links * 0.12 - 0.08), f.heading, new Vector3(2.4, 2.4, 2.4), 0, Math.PI / 2));
          }
          // And sometimes an arc hanging from one hook to another.
          if (r() < 0.5) {
            const a0 = along(0.1), a1 = along(0.9), sag = (a1 - a0) * 0.15, n2 = Math.floor((a1 - a0) / 0.12);
            for (let j = 0; j <= n2; j++) {
              const t = j / n2, yy = 2.35 - sag * 4 * t * (1 - t), tilt = Math.atan(sag * 4 * (1 - 2 * t) / (a1 - a0));
              plan.chains.push(place(f.pointAt(a0 + (a1 - a0) * t, 0.07).setY(yy), f.heading, one, j % 2 ? Math.PI / 2 : 0, Math.PI / 2 - tilt));
            }
          }
          break;
        }
        case "banner": {
          const width = 0.9 + r() * 0.5, top = 1.3 + r() * 0.7;
          plan.banners.push(place(f.pointAt(along(0.3 + r() * 0.4), 0.04).setY(2.4), f.heading, new Vector3(width, top, 1), 0, (r() < 0.3 ? 1 : 0) * (r() - 0.5) * 0.6));
          break;
        }
        case "crystals": {
          // The Storm nest: crimson crystals sprouting from the base of the wall and climbing it.
          const center = along(0.3 + r() * 0.4), n = 10 + Math.floor(r() * 10);
          for (let k = 0; k < n; k++) {
            const a = center + (r() - 0.5) * Math.min(width, 4) * r(), rise = r() ** 2 * 1.8, d = 0.05 + r() * 0.5 * (1 - rise / 2);
            const size = 0.4 + r() * 0.9 * (1 - rise / 2.5);
            plan.crystals.push(place(f.pointAt(a, d).setY(rise), f.heading + (r() - 0.5) * 0.8, new Vector3(size * 0.22, size, size * 0.22), 0.3 + r() * 0.8, (r() - 0.5) * 1.1));
          }
          break;
        }
      }
    });
  }
  return plan;
}

/** Where the light of each lit torch falls on the floor: slightly inside the arena. */
export function torchLights(plan: WallPlan): { x: number; z: number }[] {
  const up = new Vector3(0, 1, 0);
  return plan.torches.filter((t) => t.lit).map((t) => {
    const p = t.pos.clone().add(new Vector3(0, 0, 1.4).applyAxisAngle(up, t.heading));
    return { x: p.x, z: p.z };
  });
}
