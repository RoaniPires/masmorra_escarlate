import { BufferAttribute, type BufferGeometry, type Curve, type Material, MeshDepthMaterial, RGBADepthPacking, Vector3 } from "three";

export const TENTACLES = 10;

/** What the tentacles obey. The graphics card reads these values every frame. */
export type TentacleMotion = ReturnType<typeof createTentacleMotion>;

export function createTentacleMotion() {
  return {
    clock: { value: 0 },
    /** From 0 (alive) to 1 (withered on the floor). */
    wither: { value: 0 },
    /** How far the body is above or below its normal place: the root of the tentacles goes along. */
    body: { value: 0 },
    /** One per tentacle: from 0 (under the floor) to 1 (fully raised). */
    raised: { value: Array<number>(TENTACLES).fill(1) },
    /** One per tentacle: from 0 (standing) to 1 (lying, in its normal place). */
    lying: { value: Array<number>(TENTACLES).fill(1) },
  };
}

/**
 * Writes on each point of the piece which tentacle it is in, how far along it and on which side. With this the
 * graphics card can bend the tentacle in another way without changing its thickness.
 */
export function annotate(piece: BufferGeometry, tentacle: number, angle: number, curve: Curve<Vector3>, progressOf: (index: number) => number): void {
  const positions = piece.getAttribute("position");
  const normals = piece.getAttribute("normal");
  const outward = new Vector3(Math.cos(angle), 0, Math.sin(angle));
  const side = new Vector3(-Math.sin(angle), 0, Math.cos(angle));
  const up = new Vector3(), center = new Vector3(), direction = new Vector3(), v = new Vector3();
  let progress: number | undefined;
  let slope = 0;

  const { count } = positions;
  const curves = new Float32Array(count * 4), slices = new Float32Array(count * 3), faces = new Float32Array(count * 3), owners = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const t = progressOf(i);
    // Neighbor points are usually on the same ring, with the same center.
    if (t !== progress) {
      progress = t;
      curve.getPointAt(t, center);
      curve.getTangentAt(t, direction);
      slope = Math.atan2(direction.y, direction.dot(outward));
      up.copy(outward).multiplyScalar(-Math.sin(slope));
      up.y = Math.cos(slope);
    }
    curves.set([t, center.dot(outward), center.y, slope], i * 4);
    v.fromBufferAttribute(positions, i).sub(center);
    slices.set([v.dot(side), v.dot(up), v.dot(direction)], i * 3);
    v.fromBufferAttribute(normals, i);
    faces.set([v.dot(side), v.dot(up), v.dot(direction)], i * 3);
    owners.set([tentacle, angle], i * 2);
  }
  piece.setAttribute("aCurve", new BufferAttribute(curves, 4));
  piece.setAttribute("aSlice", new BufferAttribute(slices, 3));
  piece.setAttribute("aFace", new BufferAttribute(faces, 3));
  piece.setAttribute("aOwner", new BufferAttribute(owners, 2));
}

const INPUTS = `
uniform float uTime, uWither, uBody, uRaised[${TENTACLES}], uLying[${TENTACLES}];
attribute vec4 aCurve; attribute vec3 aSlice, aFace; attribute vec2 aOwner;
`;

const BEND = `
  int tentacle = int(aOwner.x + .5);
  float t_ = aCurve.x, phase = aOwner.y * 3.;
  // The base falls first and the tip comes late, like a whip.
  float fall = smoothstep(0., 1., clamp(uLying[tentacle] * 1.8 - .8 * t_, 0., 1.));
  float away_ = max(0., aCurve.y - .9);

  // Lying on the floor.
  float radius_ = aCurve.y + sin(uTime * 1.7 + phase + away_ * 2.) * .15 * away_;
  float height_ = aCurve.z + uBody * (1. - smoothstep(.12, .6, t_)) + (1. + sin(uTime * 2.4 + phase + away_ * 2.)) * .12 * away_;
  float shift_ = cos(uTime * 1.5 + phase + away_ * 2.) * .28 * away_;
  radius_ *= 1. - .35 * uWither;
  height_ = mix(height_, -1.74, uWither * .9);

  // Standing, coming out of the hole.
  float snake = sin(uTime * 5. + phase - t_ * 5.) * t_;
  radius_ = mix(.45 + 1.15 * t_ * t_ + .42 * snake, radius_, fall);
  height_ = mix(-1.79 + 2.9 * (uRaised[tentacle] - 1. + t_), height_, fall) + sin(fall * 3.14159) * .5 * t_;
  shift_ = mix(cos(uTime * 4.3 + phase - t_ * 3.) * .55 * t_, shift_, fall);
  float slope = mix(1.5 - .7 * t_ - .4 * snake, aCurve.w, fall);

  vec3 outward_ = vec3(cos(aOwner.y), 0., sin(aOwner.y)), side_ = vec3(-sin(aOwner.y), 0., cos(aOwner.y));
  vec3 direction_ = outward_ * cos(slope) + vec3(0., sin(slope), 0.);
  vec3 up_ = -outward_ * sin(slope) + vec3(0., cos(slope), 0.);
`;
const NORMAL = "objectNormal = side_ * aFace.x + up_ * aFace.y + direction_ * aFace.z;";
const POSITION = "transformed = outward_ * radius_ + vec3(0., height_, 0.) + side_ * (shift_ + aSlice.x) + up_ * aSlice.y + direction_ * aSlice.z;";

/** Makes the material bend the tentacles on the graphics card. */
export function bendTentacles(material: Material, { clock, wither, body, raised, lying }: TentacleMotion): void {
  // The shadow does not use the normal, so its bend is calculated along with the position.
  const isShadow = material instanceof MeshDepthMaterial;
  material.onBeforeCompile = (program) => {
    Object.entries({ uTime: clock, uWither: wither, uBody: body, uRaised: raised, uLying: lying }).forEach(([name, uniform]) => { program.uniforms[name] = uniform; });
    program.vertexShader = INPUTS + program.vertexShader
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n${isShadow ? "" : BEND + NORMAL}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${isShadow ? BEND : ""}${POSITION}`);
  };
}

/** Material of the shadow, so that it moves along with the tentacles. */
export function createTentacleShadow(motion: TentacleMotion): MeshDepthMaterial {
  const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  bendTentacles(material, motion);
  return material;
}
