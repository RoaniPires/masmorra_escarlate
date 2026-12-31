import { ACESFilmicToneMapping, Color, DirectionalLight, Fog, HemisphereLight, InstancedBufferGeometry, InstancedMesh, MathUtils, Mesh, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import type { ReadonlyWorld } from "../mundo/world";
import { createEnvironment } from "./environment";
import { criarArcanista } from "./arcanista/arcanista";
import { buildArena } from "./arena";
import { createAir } from "./air";
import { createWalls } from "./paredes/walls";
import { torchLights, planWalls } from "./paredes/plan";
import { createFloor } from "./floor";
import { createCleansing } from "./cleansing";
import { createDebris } from "./debris";
import { ARENA_HALF_SIZE } from "../calculo/arena";
import { criarCentelhas } from "./centelha/centelhas";
import { criarCoracaoCaido } from "./coracao/caido";
import { criarDisparos } from "./disparos/disparos";
import { criarParticulas } from "./disparos/particulas";
import { createShards } from "./shards";
import { criarGuardiao } from "./guardiao/guardiao";
import { criarPenitentes } from "./penitente/penitentes";
import { criarQuerubins } from "./querubim/querubins";
import { criarBolotas } from "./semeador/bolotas";
import { criarSemeadores } from "./semeador/semeadores";
import { criarEscaravelhos } from "./escaravelho/escaravelhos";
import { criarLorde } from "./lorde/lorde";
import { criarSinos } from "./sino/sinos";
import { criarVivas } from "./viva/vivas";
import { createCameraShake } from "./camera-shake";
import { createContactShadows } from "./contact-shadows";
import { createBlizzard } from "./blizzard";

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

/** Sets up the screen. Returns the function that draws the world as it is now. */
export function createScene(target: HTMLElement): (world: ReadonlyWorld, dt: number) => void {
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  target.append(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 1, 0.1, 100);
  const sun = new DirectionalLight("#cfd6ff", SUN_INTENSITY);
  sun.position.set(SUN_OFFSET.x, SUN_OFFSET.y, SUN_OFFSET.z);
  sun.castShadow = true;
  for (const side of ["left", "bottom"] as const) sun.shadow.camera[side] = -18;
  for (const side of ["right", "top"] as const) sun.shadow.camera[side] = 18;
  sun.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE);
  const sky = new HemisphereLight("#c9b0c9", "#3a2026", SKY_INTENSITY);
  const environment = createEnvironment(renderer);
  const plan = planWalls(ARENA_HALF_SIZE);
  const { floor, cleansing } = createFloor(ARENA_HALF_SIZE * 2, environment, torchLights(plan), renderer, TOUCH ? 1024 : 2048);
  const walls = createWalls(plan, cleansing, environment);
  const background = new Color();
  scene.background = background;
  scene.fog = new Fog(0, 17, 44);
  scene.fog.color = background;
  const cleanse = createCleansing(cleansing, sky, sun, background);
  // The arena is larger than the shadow area: the sun follows the camera.
  scene.add(sky, sun, sun.target, buildArena(floor, walls.group), ...createDebris(ARENA_HALF_SIZE * 2, cleansing, environment), createAir(cleansing, walls.focus));

  const drawContactShadows = createContactShadows(scene);
  const shards = createShards(scene);
  const cameraShake = createCameraShake(camera);
  const drawPenitents = criarPenitentes(scene, environment);
  const drawCherubs = criarQuerubins(scene);
  const drawBells = criarSinos(scene, environment);
  const drawSowers = criarSemeadores(scene, environment);
  const drawArcanist = criarArcanista(scene, renderer, environment);
  // Particles shared by shots and gems: one batch that glows and one of smoke and blood.
  const glow = criarParticulas(scene, 3000, true);
  const smoke = criarParticulas(scene, 2000, false);
  const drawShots = criarDisparos(scene, environment, glow, smoke);
  const drawGems = criarCentelhas(scene, environment, glow);
  const drawHearts = criarCoracaoCaido(scene, environment, glow);
  const drawPods = criarBolotas(scene, glow, smoke);
  const drawJellyfish = criarVivas(scene, environment, glow, smoke);
  const drawScarabs = criarEscaravelhos(scene, environment, glow);
  const drawLord = criarLorde(scene, environment, glow, smoke);
  const drawBlizzard = createBlizzard(scene, smoke);
  const drawGuardian = criarGuardiao(scene, environment, {
    soltar: shards.release,
    sacudir: cameraShake.shake,
    escurecer: (amount) => {
      sun.intensity = SUN_INTENSITY * (1 - amount * 0.6);
      sky.intensity = SKY_INTENSITY * (1 - amount * 0.66);
    },
  });
  /** Where the camera looks. */
  const focus = { x: 0, z: 0 };
  /** Where the player was last seen, and where the boss arrived. */
  const hero = { x: 0, z: 0 };
  const stage = { x: 0, z: 0 };
  /** From 0 (camera on the player) to 1 (camera on the boss). */
  let shift = 0;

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
  renderer.compile(scene, camera);
  warmUp();

  /**
   * Draws the scene once with everything visible. Compiling is not enough: the GPU only finishes preparing
   * each shader on its first real draw, and without this the boss arrival freezes.
   */
  function warmUp(): void {
    const undo: (() => void)[] = [];
    scene.traverse((object) => {
      const { visible, frustumCulled } = object;
      object.visible = true;
      object.frustumCulled = false;
      undo.push(() => {
        object.visible = visible;
        object.frustumCulled = frustumCulled;
      });
      if (object instanceof InstancedMesh && object.count === 0) {
        object.count = 1;
        undo.push(() => {
          object.count = 0;
        });
      }
      const { geometry } = object instanceof Mesh ? object : { geometry: null };
      if (geometry instanceof InstancedBufferGeometry && geometry.instanceCount === 0) {
        geometry.instanceCount = 1;
        undo.push(() => {
          geometry.instanceCount = 0;
        });
      }
    });
    renderer.render(scene, camera);
    for (const restore of undo) restore();
  }

  return (world, dt) => {
    cleanse(world, dt);
    drawContactShadows(world);
    shards.draw(world, dt);
    drawPenitents(world, dt);
    drawCherubs(world, dt);
    drawBells(world, dt);
    drawSowers(world, dt);
    drawArcanist(world, dt);
    drawShots(world, dt);
    drawGems(world, dt);
    drawHearts(world, dt);
    drawPods(world, dt);
    drawJellyfish(world, dt);
    drawScarabs(world, dt);
    drawLord(world, dt);
    drawBlizzard(world, dt);
    glow.desenhar(dt);
    smoke.desenhar(dt);
    drawGuardian(world, dt);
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
    walls.focus.set(hero.x, 0, hero.z);
    camera.lookAt(focus.x, 0.5, focus.z);
    sun.position.set(focus.x + SUN_OFFSET.x, SUN_OFFSET.y, focus.z + SUN_OFFSET.z);
    sun.target.position.set(focus.x, 0, focus.z);
    cameraShake.apply(world, dt);
    renderer.render(scene, camera);
  };
}
