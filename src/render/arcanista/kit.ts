import * as T from "three";
import { animeSkin } from "./anime-materials";

/*
 * What every piece of the Arcanist is made with: materials, cloths and small shortcuts.
 */

export const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export const direction = (az: number, el: number) => V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
export const smooth = (a: number, b: number, x: number) => T.MathUtils.smoothstep(x, a, b);

export const BLUE = "#2445ad", DEEP_BLUE = "#131f5a", GOLD = "#e0a640", LINING = "#2a93ad", CRYSTAL = "#5ff2ff";
const IVORY = "#e9dcc3", LEATHER = "#54331f";

export function at<O extends T.Object3D>(o: O, x: number, y: number, z: number): O {
  o.position.set(x, y, z);
  return o;
}

export const plain = (color: string, extra: T.MeshBasicMaterialParameters = {}) => new T.MeshBasicMaterial({ color, ...extra });
export function createPart(g: T.BufferGeometry, m: T.Material) {
  const mesh = new T.Mesh(g, m);
  mesh.castShadow = true;
  return mesh;
}
/** Profile of a turned piece, from pairs [radius, height]. */
export const turned = (profile: number[][]) => profile.map(([r = 0, y = 0]) => new T.Vector2(r, y));

/**
 * A cloth that moves: "placeAt" says where each point goes (u and v from 0 to 1), and "floorY" is the
 * height it never goes below.
 */
export function createCloth(width: number, rows: number, placeAt: (u: number, v: number, p: T.Vector3) => void, floorY = () => -9) {
  const g = new T.PlaneGeometry(1, 1, width, rows), pos = g.getAttribute("position") as T.BufferAttribute, uv = g.getAttribute("uv"), p = V(0, 0, 0);
  pos.setUsage(T.DynamicDrawUsage);
  const move = () => {
    const minY = floorY();
    for (let i = 0; i < pos.count; i++) {
      placeAt(uv.getX(i), 1 - uv.getY(i), p);
      p.y = Math.max(p.y, minY);
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
  };
  move();
  return { g, move };
}

const NOISE = `varying vec3 vLocal;
float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;

type Fabric = "cloth" | "leather" | "metal";
const ROUGHNESS: Record<Fabric, number> = { cloth: 0.88, leather: 0.6, metal: 0.34 };

export type Kit = ReturnType<typeof createKit>;

/** The materials of one figure. They all light up together through "flash" and "materials". */
export function createKit(environment: T.Texture) {
  const materials: { m: T.MeshStandardMaterial; base: T.Color; strength: number }[] = [];
  function createMaterial(fabric: Fabric, color: string, extra: T.MeshStandardMaterialParameters = {}, lining?: string) {
    const m = new T.MeshStandardMaterial({ color, roughness: ROUGHNESS[fabric], metalness: fabric === "metal" ? 0.75 : 0, envMap: environment, envMapIntensity: fabric === "metal" ? 2.4 : 0.7, ...extra });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLocal;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLocal = position;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n" + NOISE)
        .replace("#include <color_fragment>", `#include <color_fragment>
          float grain_ = ${fabric === "cloth" ? "noise(vLocal * vec3(38., 14., 38.)) * .6 + noise(vLocal * 95.) * .4" : "noise(vLocal * 42.)"};
          diffuseColor.rgb *= .72 + .5 * grain_;
          ${lining ? `if (!gl_FrontFacing) diffuseColor.rgb = vec3(${new T.Color(lining).toArray().map((x) => x.toFixed(3)).join(",")}) * (.7 + .5 * grain_);` : ""}`)
        .replace("#include <opaque_fragment>", `
          // A little light of its own and a bluish rim on the outline: she never vanishes in the dark.
          float rim_ = pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 3.);
          outgoingLight *= ${fabric === "metal" ? ".9" : ".78"};
          outgoingLight += diffuseColor.rgb * .08 + vec3(.35, .6, 1.) * rim_ * .28;
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => `arcanist-${fabric}-${lining ?? ""}`;
    materials.push({ m, base: m.emissive.clone(), strength: m.emissiveIntensity });
    return m;
  }

  const flash = { value: 0 };
  return {
    createMaterial, materials, flash, environment,
    gold: createMaterial("metal", GOLD),
    leather: createMaterial("leather", LEATHER),
    blue: createMaterial("cloth", BLUE),
    deepBlue: createMaterial("cloth", DEEP_BLUE),
    ivory: createMaterial("cloth", IVORY),
    skin: animeSkin(flash),
    ember: plain(CRYSTAL),
  };
}
