import type { System } from "./mundo/frame";
import { hitEnemiesSystem } from "./sistemas/hit-enemies";
import { shootSystem } from "./sistemas/shoot";
import { summonBossSystem } from "./sistemas/summon-boss";
import { landBlobsSystem } from "./sistemas/land-blobs";
import { collectHeartsSystem } from "./sistemas/collect-hearts";
import { collectGemsSystem } from "./sistemas/collect-gems";
import { controlPlayerSystem } from "./sistemas/control-player";
import { splitJellyfishSystem } from "./sistemas/split-jellyfish";
import { poisonPlayerSystem } from "./sistemas/poison-player";
import { driveScarabsSystem } from "./sistemas/drive-scarabs";
import { beatHeartSystem } from "./sistemas/beat-heart";
import { landSlashesSystem } from "./sistemas/land-slashes";
import { strikeSystem } from "./sistemas/strike";
import { spitBulletsSystem } from "./sistemas/spit-bullets";
import { chooseUpgradeSystem } from "./sistemas/choose-upgrade";
import { hurtPlayerSystem } from "./sistemas/hurt-player";
import { chillInBlizzardSystem } from "./sistemas/chill-in-blizzard";
import { spinBulletsSystem } from "./sistemas/spin-bullets";
import { steerShotsSystem } from "./sistemas/steer-shots";
import { clearEventsSystem } from "./sistemas/clear-events";
import { moveSystem } from "./sistemas/move";
import { spawnEnemiesSystem } from "./sistemas/spawn-enemies";
import { pauseSystem } from "./sistemas/pause";
import { chasePlayerSystem } from "./sistemas/chase-player";
import { keepInArenaSystem } from "./sistemas/keep-in-arena";
import { sowSystem } from "./sistemas/sow";
import { separateEnemiesSystem } from "./sistemas/separate-enemies";
import { releaseParalyzedSystem } from "./sistemas/release-paralyzed";
import { levelUpSystem } from "./sistemas/level-up";
import { removeShotsSystem } from "./sistemas/remove-shots";
import { finishArrivalSystem } from "./sistemas/finish-arrival";
import { countVictorySystem } from "./sistemas/count-victory";

/** The systems, in the order they run on every frame. */
export const schedule: readonly System[] = [
  pauseSystem,
  clearEventsSystem,
  chooseUpgradeSystem,
  finishArrivalSystem,
  summonBossSystem,
  spawnEnemiesSystem,
  controlPlayerSystem,
  releaseParalyzedSystem,
  chasePlayerSystem,
  driveScarabsSystem,
  shootSystem,
  spitBulletsSystem,
  strikeSystem,
  spinBulletsSystem,
  steerShotsSystem,
  sowSystem,
  collectGemsSystem,
  collectHeartsSystem,
  chillInBlizzardSystem,
  moveSystem,
  hitEnemiesSystem,
  splitJellyfishSystem,
  removeShotsSystem,
  landBlobsSystem,
  separateEnemiesSystem,
  keepInArenaSystem,
  hurtPlayerSystem,
  landSlashesSystem,
  beatHeartSystem,
  poisonPlayerSystem,
  countVictorySystem,
  levelUpSystem,
];

/**
 * What still runs while the game stands still: when paused, choosing an upgrade, during the boss's arrival
 * and after the end.
 */
export const pausedSchedule: readonly System[] = [
  pauseSystem,
  clearEventsSystem,
  chooseUpgradeSystem,
  finishArrivalSystem,
];
