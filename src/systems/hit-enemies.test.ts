import { expect, test } from "vitest";
import { MIND_DAGGER } from "../formulas/mind-dagger";
import { STORM_HEART } from "../formulas/boss";
import type { Components } from "../components/components";
import { HEART_CHANCE, SCARAB, HEART_COOLDOWN } from "../formulas/enemies";
import { createWorld } from "../world/world";
import { hitEnemiesSystem } from "./hit-enemies";

const frame = (roll = 0.99) => ({ dt: 0.1, input: { x: 0, z: 0 }, random: () => roll });

function fire(shots: number, enemies: { x: number; z: number }[]) {
  const world = createWorld();
  for (let i = 0; i < shots; i++) world.add({ shot: true, position: { x: 0, z: 0 } });
  for (const position of enemies) world.add({ chase: 2, radius: 0.4, position });
  hitEnemiesSystem(world, frame());
  return { shots: world.with("shot").size, enemies: world.with("chase").size };
}

test("a shot that touches kills the enemy and disappears", () => {
  expect(fire(1, [{ x: 0.4, z: 0 }])).toEqual({ shots: 0, enemies: 0 });
});

test("a shot that passes far away does nothing", () => {
  expect(fire(1, [{ x: 2, z: 0 }])).toEqual({ shots: 1, enemies: 1 });
});

test("one shot kills a single enemy", () => {
  expect(fire(1, [{ x: 0.4, z: 0 }, { x: -0.4, z: 0 }])).toEqual({ shots: 0, enemies: 1 });
});

test("two shots at the same enemy spend only one of them", () => {
  expect(fire(2, [{ x: 0.4, z: 0 }])).toEqual({ shots: 1, enemies: 0 });
});

test("each dead enemy scores one point", () => {
  const world = createWorld();
  const score = { kills: 3 };
  world.add({ score });
  world.add({ shot: true, position: { x: 0, z: 0 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 0, z: 0 } });
  hitEnemiesSystem(world, frame());
  expect(score.kills).toBe(4);
});

test("a dead enemy leaves a gem where it was", () => {
  const world = createWorld();
  world.add({ shot: true, position: { x: 3, z: 2 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 3, z: 2 } });
  hitEnemiesSystem(world, frame());
  const gems = world.with("gem", "position");
  expect(gems.size).toBe(1);
  expect(gems.first?.position).toEqual({ x: 3, z: 2 });
});

test("a tough enemy takes more than one shot", () => {
  const world = createWorld();
  const score = { kills: 0 };
  const health = { remaining: 2, immunity: 0 };
  world.add({ score });
  world.add({ chase: 2, radius: 0.4, position: { x: 0, z: 0 }, health });
  const strikeEnemy = () => {
    world.add({ shot: true, position: { x: 0, z: 0 } });
    hitEnemiesSystem(world, frame());
  };

  strikeEnemy();
  expect(health.remaining).toBe(1);
  expect(world.with("shot").size).toBe(0);
  expect(score.kills).toBe(0);

  strikeEnemy();
  expect(world.with("chase").size).toBe(0);
  expect(score.kills).toBe(1);
});

test("a larger enemy is hit from farther away", () => {
  const world = createWorld();
  world.add({ shot: true, position: { x: 0.9, z: 0 } });
  world.add({ chase: 2, radius: 0.75, position: { x: 0, z: 0 } });
  hitEnemiesSystem(world, frame());
  expect(world.with("chase").size).toBe(0);
});

test("an enemy worth more leaves more gems", () => {
  const world = createWorld();
  world.add({ shot: true, position: { x: 0, z: 0 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 0, z: 0 }, reward: 3 });
  hitEnemiesSystem(world, frame());
  expect(world.with("gem").size).toBe(3);
});

test("announces when it hurts and when it kills", () => {
  const events = (remaining: number) => {
    const world = createWorld();
    world.add({ shot: true, position: { x: 1, z: 0 } });
    world.add({ chase: 2, radius: 0.4, position: { x: 1, z: 0 }, health: { remaining, immunity: 0 }, appearance: "brute" });
    hitEnemiesSystem(world, frame());
    return [...world.with("event", "position")].map(({ event, position }) => ({ ...event, x: position.x }));
  };
  expect(events(2)).toMatchObject([{ kind: "hit", x: 1 }]);
  expect(events(1)).toMatchObject([{ kind: "death", who: "brute", x: 1 }]);
});

function kill(roll: number, health: { remaining: number; max: number }, heartOnFloor = false) {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: { x: 9, z: 9 }, health: { ...health, immunity: 0 } });
  if (heartOnFloor) world.add({ heart: true, position: { x: 5, z: 5 } });
  world.add({ shot: true, position: { x: 0, z: 0 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 0.4, z: 0 }, reward: 3 });
  hitEnemiesSystem(world, frame(roll));
  return { gems: world.with("gem").size, hearts: world.with("heart").size };
}

test("when health is missing, a monster rarely leaves a heart instead of gems", () => {
  expect(kill(HEART_CHANCE / 2, { remaining: 3, max: 5 })).toEqual({ gems: 0, hearts: 1 });
});

test("almost always, it leaves the gems", () => {
  expect(kill(HEART_CHANCE * 2, { remaining: 3, max: 5 })).toEqual({ gems: 3, hearts: 0 });
});

test("with full health, it never leaves a heart", () => {
  expect(kill(0, { remaining: 5, max: 5 })).toEqual({ gems: 3, hearts: 0 });
});

test("with a heart already on the floor, it does not leave another", () => {
  expect(kill(0, { remaining: 3, max: 5 }, true)).toEqual({ gems: 3, hearts: 1 });
});

function killJellyfish(size: number) {
  const world = createWorld();
  const score = { kills: 0 };
  world.add({ score });
  world.add({ shot: true, position: { x: 0, z: 0 } });
  world.add({ chase: 2, radius: 0.8, position: { x: 0, z: 0 }, health: { remaining: 1, immunity: 0 }, jellyfish: { size, strength: 9 }, appearance: "jellyfish" });
  hitEnemiesSystem(world, frame());
  return { world, score };
}

test("a dying jellyfish does not vanish: it stops and starts splitting", () => {
  const { world, score } = killJellyfish(0);
  const jellyfish = world.with("jellyfish", "mitosis").first;
  expect(jellyfish).toBeDefined();
  expect(jellyfish?.chase).toBeUndefined();
  expect(score.kills).toBe(1);
  expect(world.with("gem").size).toBeGreaterThan(0);
});

test("the smallest jellyfish does not split: it dies for good", () => {
  const { world } = killJellyfish(2);
  expect(world.with("jellyfish").size).toBe(0);
});

function shootScarab(shotAt: { x: number; z: number }, velocity: { x: number; z: number }, shovel = 5) {
  const world = createWorld();
  const health = { remaining: 10, immunity: 0 };
  const shot = world.add({ shot: true, position: shotAt, velocity });
  const scarab = world.add({ chase: 1.8, radius: 1.1, position: { x: 0, z: 0 }, health, scarab: { heading: 0 }, shovel: { remaining: shovel, total: 5 } });
  hitEnemiesSystem(world, frame(0.5));
  return { world, shot, scarab, health };
}

test("a shot from the front hits the shovel and comes back without hurting", () => {
  const { world, shot, scarab, health } = shootScarab({ x: 0, z: 1.2 }, { x: 0, z: -12 });
  expect(world.has(shot)).toBe(true);
  expect(shot.velocity.z).toBeGreaterThan(0);
  expect(shot.reflected).toBe(true);
  expect(health.remaining).toBe(10);
  expect(scarab.shovel?.remaining).toBe(4);
});

test("a shot from behind hits the body", () => {
  const { world, shot, health } = shootScarab({ x: 0, z: -1.2 }, { x: 0, z: 12 });
  expect(world.has(shot)).toBe(false);
  expect(health.remaining).toBe(9);
});

test("a returned shot does not hit scarabs, but hits the others", () => {
  const world = createWorld();
  const health = { remaining: 10, immunity: 0 };
  world.add({ shot: true, reflected: true, position: { x: 0, z: -1.2 }, velocity: { x: 0, z: 12 } });
  world.add({ chase: 1.8, radius: 1.1, position: { x: 0, z: 0 }, health, scarab: { heading: 0 }, shovel: { remaining: 5, total: 5 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 0.3, z: -1.2 } });
  hitEnemiesSystem(world, frame());
  expect(health.remaining).toBe(10);
  expect(world.with("chase").size).toBe(1);
});

test("when the shovel breaks, the scarab is slow and has no shovel", () => {
  const { scarab } = shootScarab({ x: 0, z: 1.2 }, { x: 0, z: -12 }, 1);
  expect(scarab.shovel).toBeUndefined();
  expect(scarab.chase).toBe(SCARAB.brokenSpeed);
});

test("a fallen Lord leaves the Storm Heart in its place, which is also a boss", () => {
  const world = createWorld();
  world.add({ shot: true, position: { x: 2, z: 2 } });
  world.add({ chase: 1.6, radius: 1.4, position: { x: 2, z: 2 }, health: { remaining: 1, immunity: 0 }, boss: { total: 300 }, lord: { lap: 1 }, appearance: "lord" });
  hitEnemiesSystem(world, frame());
  expect(world.with("lord").size).toBe(0);
  const heart = world.with("stormHeart", "boss", "health", "position").first;
  expect(heart?.stormHeart).toEqual({ remaining: STORM_HEART.duration, total: 300, lap: 1 });
  expect(heart?.health.remaining).toBe(Math.round(300 * STORM_HEART.healthFraction));
  expect(heart?.position).toEqual({ x: 2, z: 2 });
});

test("the Storm Heart never has more than the player's weapon can destroy in time", () => {
  const world = createWorld();
  world.add({ player: { speed: 6 }, weapon: { timeLeft: 0, interval: 0.33, shots: 1, pulse: true } });
  world.add({ shot: true, position: { x: 2, z: 2 } });
  world.add({ chase: 1.6, radius: 1.4, position: { x: 2, z: 2 }, health: { remaining: 1, immunity: 0 }, boss: { total: 300 }, lord: { lap: 1 }, appearance: "lord" });
  hitEnemiesSystem(world, frame());
  const remaining = world.with("stormHeart", "health").first?.health.remaining ?? 0;
  expect(remaining).toBeGreaterThan(0);
  expect(remaining / 1.5).toBeLessThan(STORM_HEART.duration);
});

test("a fallen Guardian also leaves the Storm Heart, with the lap it came in", () => {
  const world = createWorld();
  world.add({ clock: { seconds: 500, bosses: 3, defeated: 2, nextBossAt: Infinity } });
  world.add({ shot: true, position: { x: 2, z: 2 } });
  world.add({ chase: 1.6, radius: 1.5, position: { x: 2, z: 2 }, health: { remaining: 1, immunity: 0 }, boss: { total: 300 }, appearance: "boss" });
  hitEnemiesSystem(world, frame());
  expect(world.with("stormHeart").first?.stormHeart).toEqual({ remaining: STORM_HEART.duration, total: 300, lap: 2 });
});

test("a destroyed Storm Heart does not leave another", () => {
  const world = createWorld();
  world.add({ shot: true, position: { x: 2, z: 2 } });
  world.add({ chase: 0, radius: 1, position: { x: 2, z: 2 }, health: { remaining: 1, immunity: 0 }, boss: { total: 40 }, stormHeart: { remaining: 5, total: 100, lap: 0 } });
  hitEnemiesSystem(world, frame());
  expect(world.with("boss").size).toBe(0);
});

test("while the Heart beats, common monsters can take more; the Heart itself cannot", () => {
  const world = createWorld();
  const common = { remaining: 10, immunity: 0 };
  const heart = { remaining: 10, immunity: 0 };
  world.add({ chase: 2, radius: 0.4, position: { x: 0, z: 0 }, health: common });
  world.add({ chase: 0, radius: 1, position: { x: 9, z: 0 }, health: heart, boss: { total: 40 }, stormHeart: { remaining: 5, total: 100, lap: 0 } });
  for (const x of [0, 9]) world.add({ shot: true, position: { x, z: 0 } });
  hitEnemiesSystem(world, frame());
  expect(common.remaining).toBeCloseTo(10 - 1 / STORM_HEART.armor);
  expect(heart.remaining).toBe(9);
});

function killWithClock(lastHeart?: number) {
  const world = createWorld();
  const clock = { seconds: 100, bosses: 0, defeated: 0, nextBossAt: 120, ...(lastHeart === undefined ? {} : { lastHeartAt: lastHeart }) };
  world.add({ clock });
  world.add({ player: { speed: 6 }, position: { x: 9, z: 9 }, health: { remaining: 3, max: 5, immunity: 0 } });
  world.add({ shot: true, position: { x: 0, z: 0 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 0.4, z: 0 }, reward: 3 });
  hitEnemiesSystem(world, frame(0));
  return { clock, hearts: world.with("heart").size };
}

test("a heart does not drop before the cooldown since the last one is over", () => {
  expect(killWithClock(100 - HEART_COOLDOWN + 1).hearts).toBe(0);
});

test("once the cooldown is over it can drop again, and the clock records when", () => {
  const { clock, hearts } = killWithClock(100 - HEART_COOLDOWN - 1);
  expect(hearts).toBe(1);
  expect(clock.lastHeartAt).toBe(100);
});

test("the first heart of a run has no cooldown", () => {
  expect(killWithClock().hearts).toBe(1);
});

function throwDagger(enemy: Partial<Components>, roll = 0.5) {
  const world = createWorld();
  const target = world.add({ chase: 2, radius: 0.4, position: { x: 0, z: 0 }, velocity: { x: 2, z: 1 }, health: { remaining: 1, immunity: 0 }, ...enemy });
  const hit = () => {
    world.add({ shot: true, dagger: true, position: { x: 0, z: 0 } });
    hitEnemiesSystem(world, frame(roll));
  };
  return { world, target, hit };
}

test("the dagger hurts as much as the star: an enemy with 1 health falls to the first", () => {
  const { world, hit } = throwDagger({});
  hit();
  expect(world.with("chase").size).toBe(0);
});

test("a brute with 4 health takes 3 daggers and falls to the 4th", () => {
  const { world, hit } = throwDagger({ health: { remaining: 4, immunity: 0 } });
  for (let i = 0; i < 3; i++) hit();
  expect(world.with("chase").size).toBe(1);
  hit();
  expect(world.with("chase").size).toBe(0);
});

test("the dagger paralyzes whoever it hits, who stops at once", () => {
  const { target, hit } = throwDagger({ health: { remaining: 2, immunity: 0 } });
  hit();
  expect(target.paralyzed).toEqual({ remaining: MIND_DAGGER.paralysis });
  expect(target.velocity).toEqual({ x: 0, z: 0 });
});

test("paralysis is not renewed: a dagger on someone already paralyzed only hurts", () => {
  const { target, hit } = throwDagger({ health: { remaining: 2, immunity: 0 }, paralyzed: { remaining: 0.1 } });
  hit();
  expect(target.paralyzed).toEqual({ remaining: 0.1 });
  expect(target.health?.remaining).toBeCloseTo(1);
});

test("the star does not paralyze", () => {
  const world = createWorld();
  const target = world.add({ chase: 2, radius: 0.4, position: { x: 0, z: 0 }, health: { remaining: 2, immunity: 0 } });
  world.add({ shot: true, position: { x: 0, z: 0 } });
  hitEnemiesSystem(world, frame(0.99));
  expect(target.paralyzed).toBeUndefined();
});

test.each([
  [0.95, true],
  [0.94, false],
])("on a boss, the dagger only paralyzes with a 20 on a d20 (roll %d)", (roll, paralyzes) => {
  const { target, hit } = throwDagger({ health: { remaining: 30, immunity: 0 }, boss: { total: 30 } }, roll);
  hit();
  expect(target.paralyzed !== undefined).toBe(paralyzes);
});

test("a shot with more damage takes more health", () => {
  const world = createWorld();
  const health = { remaining: 4, immunity: 0 };
  world.add({ chase: 2, radius: 0.4, position: { x: 0, z: 0 }, health });
  world.add({ shot: true, damage: 1.5, position: { x: 0, z: 0 } });
  hitEnemiesSystem(world, frame());
  expect(health.remaining).toBe(2.5);
});

function bounceShot(remaining: number, others: { x: number; z: number }[]) {
  const world = createWorld();
  const first = world.add({ chase: 2, radius: 0.4, position: { x: 0, z: 0 }, health: { remaining: 9, immunity: 0 } });
  const neighbors = others.map((position) => world.add({ chase: 2, radius: 0.4, position, health: { remaining: 9, immunity: 0 } }));
  world.add({ shot: true, dagger: true, damage: 1.5, appearance: "dagger", position: { x: -0.3, z: 0 }, velocity: { x: 10, z: 0 }, bounce: { remaining, wounded: [] } });
  hitEnemiesSystem(world, frame());
  return { world, first, neighbors };
}

test("a bouncing shot hurts and jumps to the enemy nearest to the one it hit", () => {
  const { world, first, neighbors } = bounceShot(1, [{ x: 0, z: 5 }, { x: 0, z: 3 }]);
  expect(first.health?.remaining).toBe(7.5);
  const shots = [...world.with("shot", "homing", "bounce", "velocity")];
  expect(shots).toHaveLength(1);
  const [shot] = shots;
  expect(shot?.homing.target).toBe(neighbors[1]);
  expect(shot?.bounce).toEqual({ remaining: 0, wounded: [first] });
  expect(shot?.dagger).toBe(true);
  expect(shot?.damage).toBe(1.5);
  expect(Math.hypot(shot?.velocity.x ?? 0, shot?.velocity.z ?? 0)).toBeCloseTo(10);
});

test("after the last bounce, the shot disappears", () => {
  expect(bounceShot(0, [{ x: 0, z: 3 }]).world.with("shot").size).toBe(0);
});

test("with nobody nearby, the shot does not bounce", () => {
  expect(bounceShot(2, [{ x: 0, z: 20 }]).world.with("shot").size).toBe(0);
});

test("a shot that bounced does not hurt again whom it already hurt", () => {
  const { world, first } = bounceShot(2, [{ x: 0, z: 3 }]);
  hitEnemiesSystem(world, frame());
  expect(first.health?.remaining).toBe(7.5);
  expect(world.with("shot").size).toBe(1);
});
