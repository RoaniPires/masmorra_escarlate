import * as T from "three";
import { animeSkin } from "./anime-materials";
import { buildArm, buildBelt, buildBodice, buildCollar, buildLeg } from "./body";
import { buildBook } from "./book";
import { drawRunes, paintCape } from "./cloth-art";
import { drawFace, type Expression } from "./face";
import { createCape, createSkirt } from "./garments";
import { buildHair } from "./hair";
import { buildHat } from "./hat";
import { sculptHead } from "./head";
import { at, createKit, createPart, CRYSTAL, plain, type Kit } from "./kit";
import type { Motion } from "./motion";
import { buildStaff } from "./staff";

/** The head, raised so the camera above sees the face. */
function buildHead({ flash }: Kit, torso: T.Group) {
  const neck = at(new T.Group(), 0, 0.4, 0.01);
  torso.add(neck);
  neck.add(at(createPart(new T.CylinderGeometry(0.029, 0.037, 0.08, 14), animeSkin(flash, undefined, 0.75)), 0, 0.01, 0));
  const head = at(new T.Group(), 0, 0.012, 0.005);
  head.scale.setScalar(0.66);
  neck.add(head);
  const faces = { open: drawFace("open"), blinking: drawFace("blinking"), pain: drawFace("pain"), dizzy: drawFace("dizzy") };
  const features: { value: T.Texture } = { value: faces.open };
  const face = createPart(sculptHead(), animeSkin(flash, features));
  head.add(face);
  const express = (e: Expression) => { features.value = faces[e]; };
  return { neck, head, faces: Object.values(faces), express };
}

/** The rune circle that opens on the floor with each cast. */
function buildRunes(root: T.Group) {
  const runes = new T.Mesh(new T.PlaneGeometry(1, 1), plain(CRYSTAL, { map: drawRunes(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0 }));
  runes.rotation.x = -Math.PI / 2;
  runes.position.y = 0.03;
  root.add(runes);
  return runes;
}

/** The little stars that spin around her head when she falls. */
function buildDizzyStars(head: T.Group) {
  const dizzyStars = at(new T.Group(), 0, 0.62, 0);
  head.add(dizzyStars);
  dizzyStars.visible = false;
  for (let i = 0; i < 3; i++) {
    const s = new T.Mesh(new T.OctahedronGeometry(0.03, 0), plain("#ffe066"));
    s.scale.z = 0.4;
    const a = (i / 3) * Math.PI * 2;
    s.position.set(Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25);
    dizzyStars.add(s);
  }
  return dizzyStars;
}

export type Parts = ReturnType<typeof buildParts>;

/** Every piece of the Arcanist, already put together and standing still. */
export function buildParts(environment: T.Texture, motion: Motion) {
  const kit = createKit(environment);
  const root = new T.Group();
  // Everything that leaves the floor when she flies: tilts and rises around the hips.
  const wholeBody = new T.Group();
  root.add(wholeBody);
  const body = at(new T.Group(), 0, 0.5, 0);
  wholeBody.add(body);
  // The torso turns at the waist, free from the hips: in a step, shoulders and hips turn to opposite
  // sides.
  const waist = at(new T.Group(), 0, 0.09, 0), torso = at(new T.Group(), 0, -0.09, 0);
  waist.add(torso);
  body.add(waist);
  const legs = [-1, 1].map((side) => buildLeg(kit, wholeBody, side));
  buildBodice(kit, torso);
  buildBelt(kit, body);
  const capeArt = paintCape();
  const skirt = createSkirt(kit, motion, body, capeArt), cape = createCape(kit, motion, body, torso, capeArt);
  buildCollar(kit, torso);
  const { shoulder: leftArm, elbow: leftElbow } = buildArm(kit, torso, 1), { shoulder: rightArm, elbow: rightElbow } = buildArm(kit, torso, -1);
  const staff = buildStaff(kit, rightElbow);
  const { neck, head, faces, express } = buildHead(kit, torso);
  const hair = buildHair(kit, head), hat = buildHat(kit, motion, head, staff.crystalMaterial), book = buildBook(kit, root);
  const runes = buildRunes(root), dizzyStars = buildDizzyStars(head);
  return {
    root, wholeBody, body, waist, torso, legs, leftArm, leftElbow, rightArm, rightElbow, neck, faces, express, skirt, cape, runes, dizzyStars,
    ...staff, ...hair, ...hat, ...book, materials: kit.materials, flash: kit.flash,
  };
}
