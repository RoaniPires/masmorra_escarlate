import { BufferGeometry, InstancedBufferAttribute, InstancedMesh, type Material, type Matrix4 } from "three";

/** The side of each square of the arena, in tiles: smaller draws less off screen, but takes more calls. */
const CHUNK_SIZE = 16;

/** The same geometry, with its vertices uploaded only once, and room for numbers that belong to one chunk. */
function share(geometry: BufferGeometry): BufferGeometry {
  const shared = new BufferGeometry().setIndex(geometry.index);
  for (const [name, attribute] of Object.entries(geometry.attributes)) shared.setAttribute(name, attribute);
  return shared;
}

/**
 * Many equal pieces spread over the arena, one mesh per square of it. A single mesh would be drawn whole,
 * twice because of the shadow, even with only a corner of it on screen; this way only the squares that the
 * camera or the sun sees are drawn. "numbers" has one number per piece for each shader attribute.
 */
export function createChunks(geometry: BufferGeometry, material: Material, matrices: Matrix4[], numbers: Record<string, number[]> = {}): InstancedMesh[] {
  const chunks = new Map<string, { matrix: Matrix4; piece: number }[]>();
  matrices.forEach((matrix, piece) => {
    const { elements } = matrix;
    const key = `${Math.floor(elements[12] / CHUNK_SIZE)},${Math.floor(elements[14] / CHUNK_SIZE)}`;
    const pieces = chunks.get(key);
    if (pieces) pieces.push({ matrix, piece });
    else chunks.set(key, [{ matrix, piece }]);
  });
  return [...chunks.values()].map((pieces) => {
    const own = share(geometry);
    for (const [name, values] of Object.entries(numbers)) {
      own.setAttribute(name, new InstancedBufferAttribute(Float32Array.from(pieces, ({ piece }) => values[piece] ?? 0), 1));
    }
    const mesh = new InstancedMesh(own, material, pieces.length);
    pieces.forEach(({ matrix }, i) => { mesh.setMatrixAt(i, matrix); });
    return mesh;
  });
}
