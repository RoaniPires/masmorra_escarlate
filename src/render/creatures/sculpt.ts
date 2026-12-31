import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, SphereGeometry, Vector3 } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

/*
 * What every creature is sculpted with. Each piece of the body carries a number, "aPart", so that the
 * graphics card knows how to move it.
 */

/** Colors each point and returns how much it glows by itself. */
export type Paint = (point: Vector3, color: Color, index: number) => number;

const palette = new Map<string, Color>();

/** The color of a hex code. It is shared: read it, never change it. */
export function hex(code: string): Color {
  let color = palette.get(code);
  if (!color) {
    color = new Color(code);
    palette.set(code, color);
  }
  return color;
}

/** A single color, with an even glow. */
export const solid = (code: string, glow = 0): Paint => (_point, color) => {
  color.copy(hex(code));
  return glow;
};

/** Rounded hill: 1 at the center and 0 far away. */
export const bump = (distance: number, width: number): number => Math.exp(-((distance / width) ** 2));

/** Moves each point of the geometry. */
export function reshape(geometry: BufferGeometry, move: (point: Vector3, index: number) => void): BufferGeometry {
  const positions = geometry.getAttribute("position");
  const point = new Vector3();
  for (let i = 0; i < positions.count; i++) {
    move(point.fromBufferAttribute(positions, i), i);
    positions.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Joins the points that are in the same place, leaving no seam where the geometry closes. */
export function weld(geometry: BufferGeometry): BufferGeometry {
  geometry.deleteAttribute("uv");
  geometry.deleteAttribute("normal");
  return mergeVertices(geometry, 1e-4);
}

export const sculpt = (geometry: BufferGeometry, move: (point: Vector3, index: number) => void): BufferGeometry => reshape(weld(geometry), move);

/** Paints a piece and writes on it the number of its part. */
export function tint(geometry: BufferGeometry, part: number, paint: Paint): BufferGeometry {
  const positions = geometry.getAttribute("position");
  const colors = new Float32Array(positions.count * 3);
  const data = new Float32Array(positions.count * 2);
  const point = new Vector3();
  const color = new Color();
  for (let i = 0; i < positions.count; i++) {
    const glow = paint(point.fromBufferAttribute(positions, i), color, i);
    color.toArray(colors, i * 3);
    data.set([part, glow], i * 2);
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  geometry.setAttribute("aPart", new BufferAttribute(data, 2));
  geometry.deleteAttribute("uv");
  return geometry;
}

/** Writes one more number on each point, for the shader of the creature. */
export function mark(geometry: BufferGeometry, name: string, valueAt: (point: Vector3, index: number) => number): BufferGeometry {
  const positions = geometry.getAttribute("position");
  const point = new Vector3();
  const values = Float32Array.from({ length: positions.count }, (_, i) => valueAt(point.fromBufferAttribute(positions, i), i));
  geometry.setAttribute(name, new BufferAttribute(values, 1));
  return geometry;
}

/**
 * Says how a piece moves: "region" is the number of the move, "side" tells apart the pieces of one region, and
 * "followAt" is how much each point follows the move.
 */
export function rig(geometry: BufferGeometry, region: number, side: number, followAt: (point: Vector3) => number = () => 0): BufferGeometry {
  mark(geometry, "aRegion", () => region);
  mark(geometry, "aSide", () => side);
  return mark(geometry, "aFollow", followAt);
}

/** A sheet of points: "place" says where each one goes, with u and v from 0 to 1. */
export function createGrid(columns: number, rows: number, place: (u: number, v: number, point: Vector3) => void, facingBack = false): BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const point = new Vector3();
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      place(i / columns, j / rows, point);
      positions.push(point.x, point.y, point.z);
      if (i === columns || j === rows) continue;
      const a = j * (columns + 1) + i;
      const b = a + columns + 1;
      if (facingBack) indices.push(a, b, a + 1, b, b + 1, a + 1);
      else indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** A round lump: "radius" gives its relief in each direction, and only what passes the filter stays. */
export function createLump(center: Vector3, size: Vector3, detail: number, radius: (direction: Vector3) => number = () => 1, filter?: (direction: Vector3) => boolean): BufferGeometry {
  const lump = weld(new SphereGeometry(1, detail * 2, detail));
  if (filter) keepTriangles(lump, filter);
  return reshape(lump, (p) => {
    const r = radius(p.normalize());
    p.set(center.x + p.x * r * size.x, center.y + p.y * r * size.y, center.z + p.z * r * size.z);
  });
}

/** Keeps only the triangles whose three corners pass the filter. */
function keepTriangles(sphere: BufferGeometry, filter: (direction: Vector3) => boolean): void {
  const positions = sphere.getAttribute("position");
  const direction = new Vector3();
  const passes = Array.from({ length: positions.count }, (_, i) => filter(direction.fromBufferAttribute(positions, i).normalize()));
  const corners = Array.from(sphere.index?.array ?? []);
  const kept = corners.filter((_, i) => {
    const first = i - (i % 3);
    return corners.slice(first, first + 3).every((corner) => passes[corner]);
  });
  sphere.setIndex(kept);
}
