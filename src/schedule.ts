import type { System } from "./world/frame";
import { hitEnemiesSystem } from "./systems/hit-enemies";
import { shootSystem } from "./systems/shoot";
import { summonBossSystem } from "./systems/summon-boss";
import { landBlobsSystem } from "./systems/land-blobs";
import { collectHeartsSystem } from "./systems/collect-hearts";
import { collectGemsSystem } from "./systems/collect-gems";
import { controlPlayerSystem } from "./systems/control-player";
import { splitJellyfishSystem } from "./systems/split-jellyfish";
import { poisonPlayerSystem } from "./systems/poison-player";
import { driveScarabsSystem } from "./systems/drive-scarabs";
import { beatHeartSystem } from "./systems/beat-heart";
import { landSlashesSystem } from "./systems/land-slashes";
import { strikeSystem } from "./systems/strike";
import { spitBulletsSystem } from "./systems/spit-bullets";
import { chooseUpgradeSystem } from "./systems/choose-upgrade";
import { hurtPlayerSystem } from "./systems/hurt-player";
import { chillInBlizzardSystem } from "./systems/chill-in-blizzard";
import { spinBulletsSystem } from "./systems/spin-bullets";
import { steerShotsSystem } from "./systems/steer-shots";
import { clearEventsSystem } from "./systems/clear-events";
import { moveSystem } from "./systems/move";
import { spawnEnemiesSystem } from "./systems/spawn-enemies";
import { pauseSystem } from "./systems/pause";
import { chasePlayerSystem } from "./systems/chase-player";
import { keepInArenaSystem } from "./systems/keep-in-arena";
import { sowSystem } from "./systems/sow";
import { separateEnemiesSystem } from "./systems/separate-enemies";
import { releaseParalyzedSystem } from "./systems/release-paralyzed";
import { levelUpSystem } from "./systems/level-up";
import { removeShotsSystem } from "./systems/remove-shots";
import { finishArrivalSystem } from "./systems/finish-arrival";
import { countVictorySystem } from "./systems/count-victory";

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
