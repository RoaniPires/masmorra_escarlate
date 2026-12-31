import { type BufferGeometry, ConeGeometry, MathUtils, RingGeometry, TorusGeometry } from "three";
import { reshape, solid, tint } from "../creatures/sculpt";
import { LIGHT_SHELL, PART, SHELL } from "./parts";

const { clamp } = MathUtils;

/** Shell growing over one of the shoulders. */
export function sculptShoulder(random: () => number): BufferGeometry[] {
  return Array.from({ length: 4 }, () => {
    const height = 0.16 + random() * 0.22;
    const spike = new ConeGeometry(0.06 + random() * 0.03, height, 4, 1).translate(0, height / 2, 0);
    spike.rotateX(-0.5 + random() * 0.7).rotateZ(0.35 + random() * 0.75);
    spike.translate(-0.2 - random() * 0.14, 1.4 + random() * 0.06, -0.14 + random() * 0.28);
    return tint(spike, PART.shoulder, (p, color) => {
      color.lerpColors(SHELL, LIGHT_SHELL, clamp((p.y - 1.42) * 3, 0, 1));
      return 0;
    });
  });
}

/** Loose thorns in the air around the head. A piece is missing. */
export function sculptHalo(random: () => number): BufferGeometry[] {
  return [0, 1, 2, 3, 4, 5, 8].flatMap((i) => {
    const angle = (i / 9) * Math.PI * 2 + 0.3;
    const height = 0.2 + random() * 0.24;
    const thorn = new ConeGeometry(0.052, height, 3, 1);
    thorn.rotateZ(-0.35).translate(0, 0.46 + height / 2, 0).rotateZ(-angle).translate(0, 1.84, -0.26);
    const arc = new TorusGeometry(0.47, 0.028, 3, 3, 0.6);
    arc.rotateZ(Math.PI / 2 - angle - 0.3).translate(0, 1.84, -0.26);
    return [thorn, arc].map((geometry) =>
      tint(geometry, PART.halo, (p, color) => {
        const distance = Math.hypot(p.x, p.y - 1.84);
        color.lerpColors(LIGHT_SHELL, SHELL, clamp((distance - 0.45) * 3, 0, 1));
        return clamp(1 - Math.abs(distance - 0.44) * 45, 0, 1) * 1.1;
      }),
    );
  });
}

/** Red trail that the claw leaves in the air. */
export function sculptSlash(part: number, turn: number): BufferGeometry {
  const slash = reshape(new RingGeometry(0.5, 1, 16, 1, 0, 2.5), (p) => {
    const angle = Math.atan2(p.y, p.x);
    const inside = Math.hypot(p.x, p.y) < 0.75;
    const radius = inside ? 1.12 - 0.17 * Math.sin(clamp(angle / 2.5, 0, 1) * Math.PI) : 1.14;
    p.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
  });
  slash.rotateZ(Math.PI / 2 - 1.25).rotateX(Math.PI / 2).rotateZ(turn).translate(0, 1, 0.1);
  return tint(slash, part, solid("#300204", 2));
}
