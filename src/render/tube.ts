import * as T from "three";

/**
 * A tube whose width changes along a curve, given ready or by the points it goes through. With "outward", it
 * is flattened like a lock of hair.
 */
export function createTube(path: T.Vector3[] | T.Curve<T.Vector3>, width: (t: number) => number, segments = 14, sides = 8, outward?: (c: T.Vector3, t: number) => T.Vector3, flatten = 1, paint?: (t: number, c: T.Color) => void) {
  const curve = Array.isArray(path) ? new T.CatmullRomCurve3(path) : path;
  const g = new T.TubeGeometry(curve, segments, 1, sides, false);
  const pos = g.getAttribute("position"), colors = new Float32Array(pos.count * 3), c = new T.Vector3(), o = new T.Vector3(), color = new T.Color();
  for (let k = 0; k < pos.count; k++) {
    const t = progressAlong(k, segments, sides);
    // The points of a ring share the same center.
    if (k % (sides + 1) === 0) curve.getPointAt(t, c);
    o.fromBufferAttribute(pos, k).sub(c);
    if (outward) { const f = outward(c, t).normalize(); o.addScaledVector(f, o.dot(f) * (flatten - 1)); }
    o.multiplyScalar(width(t)).add(c);
    pos.setXYZ(k, o.x, o.y, o.z);
    if (paint) { paint(t, color); color.toArray(colors, k * 3); }
  }
  if (paint) g.setAttribute("color", new T.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

/** How far along the tube, from 0 to 1, its k-th point is. */
export const progressAlong = (k: number, segments: number, sides: number) => Math.floor(k / (sides + 1)) / segments;
