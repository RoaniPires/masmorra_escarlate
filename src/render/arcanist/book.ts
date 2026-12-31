import * as T from "three";
import { paintPage } from "./cloth-art";
import { at, createPart, type Kit } from "./kit";

/** The grimoire that floats beside her, with lit pages. */
export function buildBook({ createMaterial, gold }: Kit, root: T.Group) {
  const book = at(new T.Group(), 0.42, 0.95, 0.12);
  root.add(book);
  const coverMaterial = createMaterial("leather", "#7a2350");
  const pageMaterial = new T.MeshStandardMaterial({ map: paintPage(), roughness: 0.9 });
  const createCover = (l: number) => {
    const g = new T.Group();
    g.add(at(createPart(new T.BoxGeometry(0.115, 0.15, 0.012), coverMaterial), 0.0575 * l, 0, 0));
    for (const y of [-0.062, 0.062]) g.add(at(createPart(new T.BoxGeometry(0.026, 0.026, 0.017), gold), 0.102 * l, y, 0));
    g.add(at(new T.Mesh(new T.BoxGeometry(0.1, 0.135, 0.018), pageMaterial), 0.051 * l, 0, 0.011));
    book.add(g);
    return g;
  };
  return { book, leftCover: createCover(-1), rightCover: createCover(1) };
}
