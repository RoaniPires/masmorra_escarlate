import { ACESFilmicToneMapping, Color, DirectionalLight, Fog, HemisphereLight, MathUtils, PerspectiveCamera, Scene, type Vector3, WebGLRenderer } from "three";
import type { ReadonlyWorld } from "../world/world";
import { createEnvironment } from "./environment";
import { createArcanist } from "./arcanist/arcanist";
import { buildArena } from "./arena";
import { createAir } from "./air";
import { createWalls } from "./walls/walls";
import { torchLights, planWalls } from "./walls/plan";
import { createFloor } from "./floor";
import { createCleansing } from "./cleansing";
import { createDebris } from "./debris";
import { ARENA_HALF_SIZE } from "../formulas/arena";
import { createGems } from "./gems/gems";
import { createDroppedHeart } from "./heart/dropped-heart";
import { createShots } from "./shots/shots";
import { createParticles } from "./shots/particles";
import { createShards } from "./shards";
import { createGuardian } from "./guardian/guardian";
import { createPenitents } from "./penitent/penitents";
import { createCherubs } from "./cherub/cherubs";
import { createBlobs } from "./sower/blobs";
import { createSowers } from "./sower/sowers";
import { createScarabs } from "./scarab/scarabs";
import { createLord } from "./lord/lord";
import { createStormHeart } from "./lord/storm-heart";
import { createBells } from "./bell/bells";
import { createJellyfish } from "./jellyfish/jellyfish";
import { createCameraShake } from "./camera-shake";
import { createContactShadows } from "./contact-shadows";
import { createParalysisCircle } from "./paralysis-circle";
import { createBlizzard } from "./blizzard";
import { warmUp } from "./warm-up";

type Draw = (world: ReadonlyWorld, dt: number) => void;

/** Where the camera sits relative to the player: above and slightly behind. */
const CAMERA = { y: 13, z: 9 };

/**
 * The light comes low, from behind and from the side: it outlines everyone and casts long shadows towards
 * the camera.
 */
const SUN_INTENSITY = 3.4;
const SKY_INTENSITY = 1.25;
const SUN_OFFSET = { x: -7, y: 10, z: -6 };

/** Phone and tablet: draws with less detail so each frame is faster. */
const TOUCH = matchMedia("(pointer: coarse)").matches;
const MAX_PIXEL_RATIO = TOUCH ? 1.5 : 2;
const SHADOW_SIZE = TOUCH ? 1024 : 2048;

function createLights(): { sun: DirectionalLight; sky: HemisphereLight } {
  const sun = new DirectionalLight("#cfd6ff", SUN_INTENSITY);
  sun.position.set(SUN_OFFSET.x, SUN_OFFSET.y, SUN_OFFSET.z);
  sun.castShadow = true;
  for (const side of ["left", "bottom"] as const) sun.shadow.camera[side] = -18;
  for (const side of ["right", "top"] as const) sun.shadow.camera[side] = 18;
  sun.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE);
  const sky = new HemisphereLight("#c9b0c9", "#3a2026", SKY_INTENSITY);
  return { sun, sky };
}

/** The camera follows the player, and the sun and the opening in the walls follow along. */
function createCameraFollow(camera: PerspectiveCamera, sun: DirectionalLight, wallFocus: Vector3): Draw {
  /** Where the camera looks. */
  const focus = { x: 0, z: 0 };
  /** Where the player was last seen, and where the boss arrived. */
  const hero = { x: 0, z: 0 };
  const stage = { x: 0, z: 0 };
  /** From 0 (camera on the player) to 1 (camera on the boss). */
  let shift = 0;

  return (world, dt) => {
    for (const { position } of world.with("player", "position")) {
      hero.x = position.x;
      hero.z = position.z;
    }
    const [arriving] = world.with("arriving", "position");
    if (arriving) {
      stage.x = arriving.position.x;
      stage.z = arriving.position.z;
    }
    // Only the boss arrival pulls the camera: when it falls, the fight goes on and the camera stays on the
    // player.
    const watching = arriving !== undefined;
    shift = MathUtils.damp(shift, watching ? 1 : 0, watching ? 4 : 7, dt);
    if (!watching && shift < 0.005) shift = 0;
    focus.x = MathUtils.lerp(hero.x, stage.x, shift);
    focus.z = MathUtils.lerp(hero.z, stage.z, shift);
    camera.position.set(focus.x, CAMERA.y, focus.z + CAMERA.z);
    wallFocus.set(hero.x, 0, hero.z);
    camera.lookAt(focus.x, 0.5, focus.z);
    sun.position.set(focus.x + SUN_OFFSET.x, SUN_OFFSET.y, focus.z + SUN_OFFSET.z);
    sun.target.position.set(focus.x, 0, focus.z);
  };
}

/** Sets up the screen. Returns the function that draws the world as it is now. */
export function createScene(target: HTMLElement): Draw {
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  target.append(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 1, 0.1, 100);
  const { sun, sky } = createLights();
  const environment = createEnvironment(renderer);
  const plan = planWalls(ARENA_HALF_SIZE);
  const { floor, cleansing } = createFloor(ARENA_HALF_SIZE * 2, environment, torchLights(plan), renderer, TOUCH ? 1024 : 2048);
  const walls = createWalls(plan, cleansing, environment);
  const background = new Color();
  scene.background = background;
  scene.fog = new Fog(0, 17, 44);
  scene.fog.color = background;
  // The arena is larger than the shadow area: the sun follows the camera.
  scene.add(sky, sun, sun.target, buildArena(floor, walls.group), ...createDebris(ARENA_HALF_SIZE * 2, cleansing, environment), createAir(cleansing, walls.focus));

  const shards = createShards(scene);
  const cameraShake = createCameraShake(camera);
  // Particles shared by shots and gems: one batch that glows and one of smoke and blood.
  const glow = createParticles(scene, 3000, true);
  const smoke = createParticles(scene, 2000, false);
  const darken = (amount: number): void => {
    sun.intensity = SUN_INTENSITY * (1 - amount * 0.6);
    sky.intensity = SKY_INTENSITY * (1 - amount * 0.66);
  };
  /** In drawing order: the particles come after everyone who releases them. */
  const draws: Draw[] = [
    createCleansing(cleansing, sky, sun, background),
    createContactShadows(scene),
    createParalysisCircle(scene),
    shards.draw,
    createPenitents(scene, environment),
    createCherubs(scene),
    createBells(scene, environment),
    createSowers(scene, environment),
    createArcanist(scene, renderer, environment),
    createShots(scene, environment, glow, smoke),
    createGems(scene, environment, glow),
    createDroppedHeart(scene, environment, glow),
    createBlobs(scene, glow, smoke),
    createJellyfish(scene, environment, glow, smoke),
    createScarabs(scene, environment, glow),
    createLord(scene, environment, glow, smoke),
    createStormHeart(scene, environment, glow),
    createBlizzard(scene, smoke),
    (_, dt) => { glow.draw(dt); },
    (_, dt) => { smoke.draw(dt); },
    createGuardian(scene, environment, { release: shards.release, shake: cameraShake.shake, darken }),
  ];
  const followAction = createCameraFollow(camera, sun, walls.focus);

  function resize(): void {
    renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    // On a portrait screen, widens the angle to fit more of the arena on the sides.
    camera.fov = camera.aspect < 1 ? 70 : 50;
    camera.updateProjectionMatrix();
  }
  addEventListener("resize", resize);
  resize();
  // Prepares everything now, so the game does not stutter when the boss shows up.
  warmUp(renderer, scene, camera);

  return (world, dt) => {
    for (const draw of draws) draw(world, dt);
    followAction(world, dt);
    cameraShake.apply(world, dt);
    renderer.render(scene, camera);
  };
}
