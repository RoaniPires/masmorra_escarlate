import * as T from "three";
import { colorTexture, createSheet, fillOval, withStops } from "../canvas";
import { FRINGE, fringePath, fringeWidth, HEIGHT, shorten } from "./head";

export type Expression = "open" | "blinking" | "pain" | "dizzy";
const FACE_SIZE = 1024, PIXELS = FACE_SIZE / 0.84;
const px = (x: number) => FACE_SIZE / 2 + x * PIXELS, py = (v: number) => FACE_SIZE - (shorten(v) + 0.02) * PIXELS;


type Paint = string | CanvasGradient;
/** The sheet and the three strokes every feature is made of: a line, a filled shape and an oval. */
function createBrush() {
  const { canvas, g } = createSheet(FACE_SIZE);
  g.lineCap = g.lineJoin = "round";
  return {
    canvas, g,
    line(color: string, width: number, d: string) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.stroke(new Path2D(d));
    },
    fill(color: Paint, d: string) {
      g.fillStyle = color;
      g.fill(new Path2D(d));
    },
    ball: (color: Paint, x: number, y: number, rx: number, ry: number) => fillOval(g, color, x, y, rx, ry),
  };
}
type Brush = ReturnType<typeof createBrush>;

const LASH = "#2b2342", BROW = "#776ba6";

/** Shade of the fringe: a haze on the forehead and the cutout of each lock, slightly down and to the side. */
function shadeForehead({ g }: Brush): void {
  g.fillStyle = withStops(g.createLinearGradient(0, py(0.74), 0, py(0.52)), [[0, "rgba(222,150,142,.85)"], [0.6, "rgba(226,156,146,.42)"], [1, "rgba(230,160,150,0)"]]);
  g.fillRect(0, py(0.82), FACE_SIZE, py(0.52) - py(0.82));
  const { canvas: cutout, g: h } = createSheet(FACE_SIZE);
  h.fillStyle = "#e79d93";
  for (const lock of FRINGE) {
    const c = new T.CatmullRomCurve3(fringePath(lock));
    for (let i = 0; i <= 90; i++) {
      const q = c.getPointAt(i / 90);
      h.beginPath();
      h.arc(px(q.x / HEIGHT) + 9, FACE_SIZE - (q.y / HEIGHT + 0.02) * PIXELS + 17, (fringeWidth(lock, i / 90) / HEIGHT) * PIXELS * 0.95 + 1, 0, 7);
      h.fill();
    }
  }
  g.globalAlpha = 0.72;
  g.filter = "blur(3px)";
  g.drawImage(cutout, 0, 0);
  g.filter = "none";
  g.globalAlpha = 1;
}

function paintBlush({ g }: Brush, side: number): void {
  g.save();
  g.translate(px(0.205 * side), py(0.3));
  g.scale(82, 40);
  g.fillStyle = withStops(g.createRadialGradient(0, 0, 0, 0, 0, 1), [[0, "rgba(255,120,124,.46)"], [1, "rgba(255,135,130,0)"]]);
  g.fillRect(-1, -1, 2, 2);
  g.restore();
}

/** Ball, iris and pupil, cut by the outline of the eye. */
function paintIris({ g, line, fill, ball }: Brush): void {
  const eye = "M-90 22 C-80 -34 -46 -70 2 -76 C48 -80 86 -56 100 -12 C94 38 62 70 14 73 C-36 74 -72 56 -90 22 Z";
  fill("#fbf7fb", eye);
  g.save();
  g.clip(new Path2D(eye));
  const iris = withStops(g.createLinearGradient(0, -78, 0, 80), [[0, "#1d2466"], [0.36, "#2a52b8"], [0.68, "#3d9be8"], [1, "#9beefb"]]);
  ball("#1a1d52", 5, -2, 73, 86);
  ball(iris, 5, -1, 67, 80);
  // Thin rays of the iris and the light arc at the bottom.
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    g.strokeStyle = i % 2 ? "rgba(190,240,255,.2)" : "rgba(16,24,90,.2)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(6 + Math.cos(a) * 28, 4 + Math.sin(a) * 36);
    g.lineTo(6 + Math.cos(a) * 61, 5 + Math.sin(a) * 73);
    g.stroke();
  }
  const arc = withStops(g.createRadialGradient(6, 52, 2, 6, 44, 46), [[0, "rgba(214,255,255,.9)"], [1, "rgba(130,235,255,0)"]]);
  ball(arc, 6, 44, 44, 30);
  ball("#12163f", 6, 0, 24, 34);
  line("rgba(120,190,255,.55)", 3, "M-14 8 Q6 40 26 8");
  g.fillStyle = withStops(g.createLinearGradient(0, -82, 0, -14), [[0, "rgba(30,20,78,.85)"], [1, "rgba(38,26,84,0)"]]);
  g.fillRect(-110, -90, 230, 80);
  g.restore();
}

function paintOpenEye(brush: Brush, side: number): void {
  const { g, line, fill, ball } = brush;
  paintIris(brush);
  g.save();
  g.translate(6, 0);
  g.scale(side, 1);
  ball("#ffffff", -23, -34, 15, 19);
  g.translate(24, 34);
  fill("#ffffff", "M0 -15 Q2 -2 11 0 Q2 2 0 15 Q-2 2 -11 0 Q-2 -2 0 -15 Z");
  g.restore();
  // Upper lash: starts thin at the inner corner and thickens up to the outer tip.
  fill(LASH, "M-98 30 C-92 -36 -52 -90 4 -97 C54 -101 92 -76 108 -36 C113 -32 121 -39 126 -47 C126 -30 119 -16 108 -10 C112 -9 117 -10 121 -13 C117 0 108 8 97 8 C94 -38 54 -64 4 -61 C-42 -57 -78 -26 -88 24 C-90 33 -97 38 -98 32 Z");
  line("rgba(96,60,92,.8)", 5, "M94 22 C84 52 58 74 22 78");
  line("rgba(150,90,100,.35)", 4, "M22 78 C-16 80 -50 70 -70 52");
  line("rgba(176,98,100,.7)", 5, "M-60 -90 C-34 -114 28 -126 82 -92");
}

/** One eye and its eyebrow. */
function paintEye(brush: Brush, expression: Expression, side: number): void {
  const { g, line, fill } = brush;
  g.save();
  g.translate(px(0.18 * side), py(0.43));
  g.scale(1.4 * side, 1.3);
  g.rotate(-0.045);
  if (expression === "open") paintOpenEye(brush, side);
  else if (expression === "blinking") {
    fill(LASH, "M-92 22 C-50 54 44 60 96 16 C104 14 114 8 120 0 C120 14 112 26 100 32 C48 74 -54 70 -92 30 Z");
    line("rgba(176,98,100,.6)", 5, "M-60 -20 C-20 -40 44 -40 82 -20");
  } else if (expression === "pain") line(LASH, 15, "M84 -40 L-46 8 L80 44");
  else fill(LASH, "M-84 8 C-46 44 44 48 90 6 C98 6 106 2 112 -4 C110 12 102 20 92 24 C44 62 -48 58 -84 18 Z");
  const raised = expression === "pain" || expression === "dizzy";
  fill(BROW, raised ? "M-74 -172 C-30 -170 30 -150 92 -118 C36 -140 -26 -156 -76 -160 Z" : "M-66 -112 C-26 -138 36 -158 102 -138 C40 -141 -20 -121 -62 -96 C-71 -92 -74 -106 -66 -112 Z");
  g.restore();
}

/** Nose: the tip is relief; here only the small shade on one side. Small mouth, with a raised corner. */
function paintNoseAndMouth({ line, fill, ball }: Brush, expression: Expression): void {
  const y = py(0.166);
  fill("rgba(214,132,122,.75)", `M512 ${py(0.243)} q9 -1 13 -9 q0 12 -13 9 Z`);
  if (expression === "pain") { fill("#9a4450", `M480 ${y + 10} Q512 ${y - 24} 544 ${y + 10} Q512 ${y + 20} 480 ${y + 10} Z`); }
  else if (expression === "dizzy") ball("#9a4450", 512, y, 13, 15);
  else {
    line("#b4585c", 7, `M458 ${y - 11} Q484 ${y + 7} 512 ${y + 4} Q540 ${y + 7} 566 ${y - 11}`);
    line("#8e3f48", 8, `M494 ${y + 4} Q512 ${y + 6} 530 ${y + 4}`);
    line("rgba(226,140,130,.6)", 6, `M496 ${y + 23} Q512 ${y + 28} 528 ${y + 23}`);
  }
}

/** The features, seen from the front: eyes halfway down the head, one eye apart from each other. */
export function drawFace(expression: Expression): T.CanvasTexture {
  const brush = createBrush();
  shadeForehead(brush);
  for (const side of [-1, 1]) {
    paintBlush(brush, side);
    paintEye(brush, expression, side);
  }
  paintNoseAndMouth(brush, expression);
  const texture = colorTexture(brush.canvas, 8);
  texture.premultiplyAlpha = false;
  return texture;
}
