import { Euler, Matrix4, Quaternion, Vector3 } from "three";

/*
 * The layout of the living walls, random with a fixed seed: all with the same height, built stone by
 * stone, broken by pillars at irregular intervals (some fallen). Each gap between pillars has its own
 * character: torches, chains with shackles, a banner, a collapsed stretch, a nest of Storm crystals, or
 * nothing.
 */

type Theme = "torches" | "chains" | "banner" | "collapse" | "crystals" | "nothing";
/** Repeated themes show up more often. */
const THEMES: Theme[] = ["torches", "chains", "banner", "collapse", "crystals", "nothing", "torches", "chains", "crystals"];

export const WALL_HEIGHT = 2.6;

export type Block = { m: Matrix4; tone: number };
export type Torch = { pos: Vector3; heading: number; lit: boolean };
export type WallPlan = {
  blocks: Block[]; torches: Torch[];
  chains: Matrix4[]; banners: Matrix4[]; crystals: Matrix4[]; tufts: Matrix4[];
};

/** Not the generator of noise.ts: this sequence is what defines the arena. */
function createWallRandom(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

type Face = { heading: number; /** The point "a" along the wall and "d" away from it. */ pointAt: (a: number, d: number) => Vector3 };

const ONE = new Vector3(1, 1, 1);

/** The four walls: where each one starts and which way its inner face points. */
function faces(M: number): Face[] {
  return [
    { heading: 0, pointAt: (a: number, d: number) => new Vector3(a, 0, -M + d) },
    { heading: Math.PI, pointAt: (a: number, d: number) => new Vector3(-a, 0, M - d) },
    { heading: Math.PI / 2, pointAt: (a: number, d: number) => new Vector3(-M + d, 0, -a) },
    { heading: -Math.PI / 2, pointAt: (a: number, d: number) => new Vector3(M - d, 0, a) },
  ];
}

type Builder = ReturnType<typeof createBuilder>;
type Pillar = { a: number; broken: boolean };
type Collapse = { a: number; halfWidth: number; loss: number };
type Gap = { from: number; to: number };

/** What every part of a wall needs: the random numbers and how to place each piece on that wall. */
function createBuilder(M: number, plan: WallPlan, face: Face, r: () => number) {
  const q = new Quaternion(), e = new Euler();
  const place = (pos: Vector3, heading: number, size: Vector3, rx = 0, rz = 0) => new Matrix4().compose(pos, q.setFromEuler(e.set(rx, heading, rz, "YXZ")), size);
  const addBlock = (a: number, y: number, d: number, l: number, h: number, p: number, tone = r(), jitter = 0.03) =>
    plan.blocks.push({ m: place(face.pointAt(a, d).setY(y), face.heading + (r() - 0.5) * jitter, new Vector3(l, h, p), (r() - 0.5) * jitter, (r() - 0.5) * jitter), tone });
  const addRubble = (a: number, width: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const t = 0.12 + r() * 0.35, along = a + (r() - 0.5) * width, d = 0.2 + r() * 1.6 * r();
      plan.blocks.push({ m: place(face.pointAt(along, d).setY(t * 0.4), face.heading + r() * 6, new Vector3(t * (1.2 + r()), t, t * (1 + r())), (r() - 0.5) * 0.8, (r() - 0.5) * 0.8), tone: r() * 0.6 });
    }
  };
  return { M, plan, face, r, place, addBlock, addRubble };
}

/** Pillars, at irregular intervals; one in every four fell halfway. */
function layPillars({ M, r }: Builder): Pillar[] {
  const pillars: Pillar[] = [];
  for (let a = -M + 5 + r() * 4; a < M - 4; a += 9 + r() * 6) pillars.push({ a, broken: r() < 0.25 });
  return pillars;
}

/** The gaps between the pillars. */
function gapsBetween(pillars: Pillar[], M: number): Gap[] {
  const edges = [-M - 1, ...pillars.map((p) => p.a), M + 1];
  return edges.slice(1).map((to, i) => ({ from: (edges[i] ?? 0) + 0.8, to: to - 0.8 }));
}

function collapseGaps({ r }: Builder, gaps: Gap[], themes: Theme[]): Collapse[] {
  const collapses: Collapse[] = [];
  gaps.forEach((v, i) => {
    if (themes[i] === "collapse" && v.to - v.from > 4) collapses.push({ a: (v.from + v.to) / 2 + (r() - 0.5) * 2, halfWidth: 1.4 + r() * 1.6, loss: 0.9 + r() * 0.8 });
  });
  return collapses;
}

/** The wall, course by course: each stone with its own length, depth and tone. It is lower where it collapsed. */
function buildCourses({ M, r, addBlock }: Builder, pillars: Pillar[], collapses: Collapse[]): void {
  const topAt = (a: number) => collapses.reduce((h, d) => Math.min(h, WALL_HEIGHT - d.loss * Math.max(0, 1 - Math.abs(a - d.a) / d.halfWidth) ** 0.7 - (Math.abs(a - d.a) < d.halfWidth ? r() * 0.25 : 0)), WALL_HEIGHT);
  const onPillar = (a: number) => pillars.some((p) => Math.abs(a - p.a) < 0.75);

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
}

/** Grass tufts at the foot of the wall (they grow when the arena is clean), denser where it collapsed. */
function plantTufts({ M, r, plan, face, place }: Builder, collapses: Collapse[]): void {
  for (let a = -M; a < M; a += 0.35 + r() * 0.9) {
    const density = collapses.some((d) => Math.abs(a - d.a) < d.halfWidth + 1) ? 2 : 1;
    for (let k = 0; k < density; k++) {
      const t = 0.5 + r() * 0.9;
      plan.tufts.push(place(face.pointAt(a + (r() - 0.5) * 0.4, 0.25 + r() * 0.9 * r() * density), r() * 6, new Vector3(t, t * (0.7 + r() * 0.6), t)));
    }
  }
}

/**
 * The pillars: wide base, drums and capital. The broken ones end in an irregular stump, with the rest on the
 * floor. About half of the intact ones hold a torch.
 */
function buildPillars({ r, plan, face, addBlock, addRubble }: Builder, pillars: Pillar[]): void {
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
    if (!p.broken && r() < 0.55) plan.torches.push({ pos: face.pointAt(p.a, 0.4).setY(1.95), heading: face.heading, lit: r() > 0.12 });
  }
}

const along = ({ from, to }: Gap, t: number) => from + (to - from) * t;

function hangTorches({ r, plan, face }: Builder, gap: Gap): void {
  const n = gap.to - gap.from > 7 ? 2 : 1;
  for (let k = 0; k < n; k++) plan.torches.push({ pos: face.pointAt(along(gap, (k + 0.5) / n + (r() - 0.5) * 0.15), 0.05).setY(1.55 + r() * 0.45), heading: face.heading, lit: r() > 0.15 });
}

/** Chains hanging straight from hooks, each with its own length, some with a shackle. */
function hangChains({ r, plan, face, place }: Builder, gap: Gap): void {
  const n = 2 + Math.floor(r() * 3);
  for (let k = 0; k < n; k++) {
    const a = along(gap, 0.15 + 0.7 * r()), drop = 0.5 + r() * 1.4, hookY = 2.2 + r() * 0.25, links = Math.floor(drop / 0.12);
    for (let j = 0; j < links; j++) plan.chains.push(place(face.pointAt(a, 0.06).setY(hookY - j * 0.12), face.heading, ONE, 0, 0).multiply(new Matrix4().makeRotationY(j % 2 ? Math.PI / 2 : 0)));
    if (r() < 0.6) plan.chains.push(place(face.pointAt(a, 0.08).setY(hookY - links * 0.12 - 0.08), face.heading, new Vector3(2.4, 2.4, 2.4), 0, Math.PI / 2));
  }
  // And sometimes an arc hanging from one hook to another.
  if (r() < 0.5) {
    const a0 = along(gap, 0.1), a1 = along(gap, 0.9), sag = (a1 - a0) * 0.15, n2 = Math.floor((a1 - a0) / 0.12);
    for (let j = 0; j <= n2; j++) {
      const t = j / n2, yy = 2.35 - sag * 4 * t * (1 - t), tilt = Math.atan(sag * 4 * (1 - 2 * t) / (a1 - a0));
      plan.chains.push(place(face.pointAt(a0 + (a1 - a0) * t, 0.07).setY(yy), face.heading, ONE, j % 2 ? Math.PI / 2 : 0, Math.PI / 2 - tilt));
    }
  }
}

function hangBanner({ r, plan, face, place }: Builder, gap: Gap): void {
  const clothWidth = 0.9 + r() * 0.5, drop = 1.3 + r() * 0.7;
  plan.banners.push(place(face.pointAt(along(gap, 0.3 + r() * 0.4), 0.04).setY(2.4), face.heading, new Vector3(clothWidth, drop, 1), 0, (r() < 0.3 ? 1 : 0) * (r() - 0.5) * 0.6));
}

/** The Storm nest: crimson crystals sprouting from the base of the wall and climbing it. */
function growCrystals({ r, plan, face, place }: Builder, gap: Gap): void {
  const center = along(gap, 0.3 + r() * 0.4), n = 10 + Math.floor(r() * 10);
  for (let k = 0; k < n; k++) {
    const a = center + (r() - 0.5) * Math.min(gap.to - gap.from, 4) * r(), rise = r() ** 2 * 1.8, d = 0.05 + r() * 0.5 * (1 - rise / 2);
    const size = 0.4 + r() * 0.9 * (1 - rise / 2.5);
    plan.crystals.push(place(face.pointAt(a, d).setY(rise), face.heading + (r() - 0.5) * 0.8, new Vector3(size * 0.22, size, size * 0.22), 0.3 + r() * 0.8, (r() - 0.5) * 1.1));
  }
}

const DECORATE: Partial<Record<Theme, (builder: Builder, gap: Gap) => void>> = { torches: hangTorches, chains: hangChains, banner: hangBanner, crystals: growCrystals };

/** Builds everything that goes on the walls. The same seed always gives the same arena. */
export function planWalls(M: number, seed = 7): WallPlan {
  const r = createWallRandom(seed), plan: WallPlan = { blocks: [], torches: [], chains: [], banners: [], crystals: [], tufts: [] };
  for (const face of faces(M)) {
    const builder = createBuilder(M, plan, face, r);
    const pillars = layPillars(builder), gaps = gapsBetween(pillars, M);
    const themes = gaps.map(() => THEMES[Math.floor(r() * THEMES.length)] ?? "nothing");
    const collapses = collapseGaps(builder, gaps, themes);
    buildCourses(builder, pillars, collapses);
    for (const d of collapses) builder.addRubble(d.a, d.halfWidth * 2, 14 + Math.floor(r() * 10));
    plantTufts(builder, collapses);
    buildPillars(builder, pillars);
    gaps.forEach((gap, i) => {
      if (gap.to - gap.from >= 1.5) DECORATE[themes[i] ?? "nothing"]?.(builder, gap);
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
