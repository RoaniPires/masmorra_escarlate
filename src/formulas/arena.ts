/** From the center of the arena to the wall, in tiles. */
export const ARENA_HALF_SIZE = 48;

/** How far the player's center can go: half a tile before the wall, which is half of the body. */
export const PLAYABLE_LIMIT = ARENA_HALF_SIZE - 0.5;

/** From the center to where the boss may appear: away from the wall, so the whole crater fits. */
export const BOSS_LIMIT = ARENA_HALF_SIZE - 5;

/** How many tiles from the player the boss comes out of the floor: close, so the fight starts on screen. */
export const BOSS_DISTANCE = 10;

/** Where enemies spawn nearby: just outside what the player can see, in tiles from the player. */
export const SPAWN_NEAR = { from: 13, to: 16 };

/** Where they spawn far away: so whoever walks the map keeps running into them. */
export const SPAWN_FAR = { from: 20, to: 34 };

/** The fraction of enemies that spawn far away. */
export const FAR_SPAWN_CHANCE = 0.3;
