/** A place on the arena floor. x grows to the right; z grows towards the bottom of the screen. */
export interface Position {
  x: number;
  z: number;
}

/** Tiles per second along each axis. */
export interface Velocity {
  x: number;
  z: number;
}

export interface Player {
  /** Tiles per second. */
  speed: number;
}

/** Where enemies come from. Both times are in seconds. */
export interface Spawner {
  /** Time left until the next enemy. */
  timeLeft: number;
  /** Wait between one enemy and the next; shrinks with each one. */
  interval: number;
  /** How many times it has called an enemy, even with the arena full. Sets how strong they are. */
  spawned: number;
}

/** Whoever has a weapon shoots on its own. Both times are in seconds. */
export interface Weapon {
  /** Time left until it can shoot again. */
  timeLeft: number;
  /** Wait between one shot and the next. */
  interval: number;
  /** How many shots leave at once. */
  shots: number;
  /** Shoots mind daggers instead of stars. */
  dagger?: boolean;
  /** How many times each shot bounces to another enemy, with Ricochet. */
  bounces?: number;
  /** How many times the normal damage the attack deals, with Heavy Strike. */
  damage?: number;
  /** Does not shoot: the Glacial Pulse blizzard attacks. The wait counts the blizzard's damage tick. */
  pulse?: boolean;
  /** Blizzard radius, in tiles, once Bigger Blizzard has grown it. */
  pulseRadius?: number;
  /** Seconds until frozen, once Biting Cold has shortened them. */
  timeToFreeze?: number;
}

export interface Health {
  /** How many hits it can still take. */
  remaining: number;
  /** Seconds during which no hit hurts. */
  immunity: number;
  /** Player only: how many hearts fit. */
  max?: number;
}

export interface Score {
  /** How many enemies have died in this run. */
  kills: number;
}

/** A collector pulls in the gems that are nearby. */
export interface Pickup {
  /** Distance, in tiles, at which a gem starts coming. */
  range: number;
}

export interface Experience {
  level: number;
  /** Gems gathered since the last level. */
  points: number;
  /** How many gems the next level takes in total. */
  goal: number;
}

export type Upgrade = "fireRate" | "speed" | "health" | "shots" | "magnet" | "dagger" | "pulse" | "area" | "cold" | "bounce" | "power";

/** Whoever has this levelled up and has not chosen yet. While it exists, the game stands still. */
export interface Choice {
  options: Upgrade[];
}

export interface Boss {
  /** How many shots it could take on arrival. */
  total: number;
}

/** The bullet patterns a boss can release. */
export type Attack = "wheel" | "whirlwind";

/** A spitter attacks with bullets every so often. Both times are in seconds. */
export interface Spit {
  timeLeft: number;
  interval: number;
  /** The attacks the boss takes turns using. Without a list, only the wheel. */
  attacks?: readonly Attack[];
  /** How many attacks it has made: tells which one comes now. */
  turn?: number;
}

/** An attack in progress, which releases bullets little by little. */
export interface Burst {
  /** How many volleys are left. */
  remaining: number;
  /** Seconds until the next volley. */
  timeLeft: number;
  /** Where the first arm points now. */
  angle: number;
}

/** A whirlwind bullet: moves away from the center while circling it. */
export interface Spiral {
  x: number;
  z: number;
  /** Outward tiles per second. */
  outwardSpeed: number;
  /** Sideways tiles per second, circling. */
  spinSpeed: number;
}

export interface Clock {
  /** Seconds of play, not counting pauses. */
  seconds: number;
  /** How many bosses have been called and how many have fallen. */
  bosses: number;
  defeated: number;
  /** The second at which the next boss comes. Infinite until the current one falls. */
  nextBossAt: number;
  /** The second at which the last heart dropped, if any has. */
  lastHeartAt?: number;
}

/** Something that has just happened, for the renderer and the sound to react to. Lasts a single frame. */
export interface GameEvent {
  kind: "shot" | "hit" | "death" | "hurt" | "gem" | "levelUp" | "gameOver" | "boss" | "spit" | "victory" | "knockback" | "heal" | "seed" | "splash" | "mitosis" | "reflection" | "slash" | "revive";
  /** What the one who died looked like. */
  who?: Components["appearance"] | undefined;
}

/** Catalogue of everything an entity can have. New components go here. */
export interface Components {
  position: Position;
  velocity: Velocity;
  /** Marks whoever is controlled by keyboard or touch. */
  player: Player;
  /** Marks whoever runs after the player. The number is the speed, in tiles per second. */
  chase: number;
  /** From the enemy's center to its edge, in tiles. */
  radius: number;
  /** How many gems the enemy leaves when it dies. */
  reward: number;
  spawner: Spawner;
  weapon: Weapon;
  health: Health;
  score: Score;
  /** Marks the experience an enemy leaves on the floor. */
  gem: true;
  /** A gem pulled by the Magnet: comes to the player from any distance. */
  pulled: true;
  /** A heart dropped by a monster: restores 1 health. */
  heart: true;
  pickup: Pickup;
  experience: Experience;
  choice: Choice;
  event: GameEvent;
  boss: Boss;
  spit: Spit;
  /** Does not come straight in: circles the player at this distance, in tiles. */
  orbit: { distance: number };
  /** Spits blobs that fall in an arc: seconds until the next one and between one and the next. */
  seeding: { timeLeft: number; interval: number };
  /**
   * A blob in the air on its way down: where it left from, time left and flight duration. The position is
   * where it will land.
   */
  blob: { x: number; z: number; timeLeft: number; total: number };
  /** A puddle of red matter on the floor: hurts whoever steps on it while it lasts. */
  puddle: { radius: number; remaining: number };
  /**
   * The jellyfish: its size (0 is the largest) and how much the largest could take, to be split among its
   * daughters.
   */
  jellyfish: { size: number; strength: number };
  /** A dead jellyfish that is splitting: seconds until it becomes two. */
  mitosis: { remaining: number };
  /**
   * On the player: seconds in a row near a jellyfish, seconds away from all of them, and the warning on
   * the heart (0 none, 1 blinks, 2 half empty).
   */
  poison: { time: number; away: number; stage: number };
  /** The scarab: where it is facing (an angle on the floor; its front is the sine and cosine of it). */
  scarab: { heading: number };
  /** The scarab's shovel: how many shots it can still send back, and how many it started with. */
  shovel: { remaining: number; total: number };
  /** A shot that hit the shovel and came back: it no longer hits any scarab. */
  reflected: true;
  /** The Lord of the Instant: the boss lap it came in. */
  lord: { lap: number };
  /** Strikes every so often: seconds until the next strike and between one and the next. */
  strike: { timeLeft: number; interval: number };
  /**
   * A scythe slash coming down: where it points, seconds until it lands and whether it is the echo. The
   * position is where it starts.
   */
  slash: { angle: number; timeLeft: number; echo: boolean };
  /** The Storm Heart: seconds until the boss comes back, that boss's full health and its lap. */
  stormHeart: { remaining: number; total: number; lap: number };
  /** Solid body: the player cannot walk through it. */
  solid: true;
  burst: Burst;
  spiral: Spiral;
  /** Seconds until the boss finishes arriving. While it exists, the game stands still. */
  arriving: { timeLeft: number };
  /** Marks what hurts the player on touch and then disappears. */
  bullet: true;
  clock: Clock;
  /** On the clock: the player has paused the run. While it exists, the game stands still. */
  paused: true;
  /** Push, in tiles per second, that throws the player back; it fades little by little. */
  knockback: { x: number; z: number };
  /** Marks what hurts an enemy on touch. */
  shot: true;
  /** A homing shot: the enemy it follows and how many seconds it has been flying. */
  homing: { target: Partial<Components>; age: number };
  /** The shot is a Mind Dagger: it paralyzes whoever survives it. */
  dagger: true;
  /** How much health the shot takes, when it is not 1. */
  damage: number;
  /** A bouncing shot: how many bounces are left and whom it has already hurt, so it does not return to them. */
  bounce: { remaining: number; wounded: Partial<Components>[] };
  /** Paralyzed by the Mind Dagger or frozen by the Glacial Pulse: neither moves nor attacks. Seconds left. */
  paralyzed: { remaining: number };
  /** How much the Glacial Pulse blizzard has chilled the monster: from 0 (normal) to 1 (frozen). */
  cold: { level: number };
  /** What the renderer draws the entity as. */
  appearance: "hero" | "common" | "runner" | "brute" | "shot" | "dagger" | "gem" | "boss" | "bullet" | "heart" | "sower" | "jellyfish" | "scarab" | "lord" | "stormHeart";
}
