import * as T from "three";
import { colorTexture, createSheet, strokeCircle, withStops } from "../canvas";
import { createRandom } from "../noise";
import { BLUE, DEEP_BLUE, GOLD } from "./kit";

/** A blank sheet for embroidery, with every stroke rounded like a thread. */
function roundSheet(side: number) {
  const sheet = createSheet(side);
  sheet.g.lineCap = sheet.g.lineJoin = "round";
  return sheet;
}

/** The rune circle that lights up on the floor with each cast. */
export function drawRunes(): T.CanvasTexture {
  const { canvas, g } = createSheet(256);
  g.strokeStyle = "#fff";
  g.lineCap = "round";
  g.lineWidth = 6;
  strokeCircle(g, 128, 128, 120);
  g.lineWidth = 3;
  strokeCircle(g, 128, 128, 96);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.save();
    g.translate(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
    g.rotate(a);
    g.beginPath();
    g.moveTo(-5, -6);
    g.lineTo(0, 6);
    g.lineTo(5, -6);
    if (i % 3 === 0) { g.moveTo(-6, 0); g.lineTo(6, 0); }
    g.stroke();
    g.restore();
  }
  // Five-pointed star, in a single line.
  g.beginPath();
  for (let i = 0; i <= 5; i++) {
    const a = (i * 2 / 5) * Math.PI * 2 - Math.PI / 2;
    g.lineTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92);
  }
  g.stroke();
  return new T.CanvasTexture(canvas);
}

/** Cloth brush strokes: long stains and threads, so no fabric looks flat. */
function brush(g: CanvasRenderingContext2D, side: number, n: number, random: () => number) {
  for (let i = 0; i < n; i++) {
    const x = random() * side, y = random() * side, c = 30 + random() * 120;
    g.strokeStyle = random() > 0.5 ? `rgba(120,160,255,${0.03 + random() * 0.07})` : `rgba(4,8,40,${0.04 + random() * 0.1})`;
    g.lineWidth = 1 + random() * 7;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + (random() - 0.5) * 20, y + c / 2, x + (random() - 0.5) * 12, y + c);
    g.stroke();
  }
}
function drawStar(g: CanvasRenderingContext2D, x: number, y: number, r: number, spots: number, inner = 0.3, rotation = 0) {
  g.beginPath();
  for (let i = 0; i < spots * 2; i++) {
    const a = rotation + (i / (spots * 2)) * Math.PI * 2 - Math.PI / 2, k = i % 2 ? r * inner : r;
    g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  g.closePath();
}
function drawRune(g: CanvasRenderingContext2D, x: number, y: number, r: number, rotation: number, kind: number) {
  g.save();
  g.translate(x, y);
  g.rotate(rotation);
  g.beginPath();
  g.moveTo(0, -r);
  g.lineTo(0, r);
  if (kind % 3 === 0) {
    g.moveTo(-r * 0.6, -r * 0.4);
    g.lineTo(0, 0);
    g.lineTo(r * 0.6, -r * 0.4);
  }
  if (kind % 3 === 1) {
    g.moveTo(0, -r);
    g.lineTo(r * 0.7, -r * 0.3);
    g.lineTo(0, r * 0.3);
  }
  if (kind % 3 === 2) { g.moveTo(-r * 0.6, r * 0.5); g.lineTo(r * 0.6, -r * 0.5); }
  g.stroke();
  g.restore();
}

/** A ring of runes facing the center. */
function drawRuneRing(g: CanvasRenderingContext2D, x: number, y: number, radius: number, count: number, size: number): void {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    drawRune(g, x + Math.cos(a) * radius, y + Math.sin(a) * radius, size, a + Math.PI / 2, i);
  }
}

/** Embroidered hem: two gold lines and diamonds between them. */
function embroiderHem(g: CanvasRenderingContext2D, L: number): void {
  g.strokeStyle = GOLD;
  g.lineWidth = 34;
  g.strokeRect(26, -60, L - 52, L - 14);
  g.lineWidth = 7;
  g.strokeRect(74, -60, L - 148, L - 64);
  g.fillStyle = "#1a2c7c";
  for (let k = 0; k <= 16; k++) {
    g.save();
    g.translate(48 + (k / 16) * (L - 96), L - 74);
    g.rotate(Math.PI / 4);
    g.fillRect(-8, -8, 16, 16);
    g.restore();
  }
}

/** The arcane star, in gold, with the glowing ring of runes. */
function embroiderStar(g: CanvasRenderingContext2D, light: CanvasRenderingContext2D, L: number): void {
  const x = L / 2, y = L * 0.56;
  g.strokeStyle = GOLD;
  g.lineWidth = 10;
  strokeCircle(g, x, y, 150);
  g.fillStyle = GOLD;
  drawStar(g, x, y, 132, 8, 0.34);
  g.fill();
  g.fillStyle = "#fbe3a0";
  drawStar(g, x, y, 122, 4, 0.2);
  g.fill();
  for (const c of [g, light]) {
    c.strokeStyle = c === g ? "#8ff4ff" : "#35c8e6";
    c.lineWidth = 8;
    drawRuneRing(c, x, y, 184, 12, 19);
    c.fillStyle = c === g ? "#d8fdff" : "#4fe6ff";
    c.beginPath();
    c.arc(x, y, 26, 0, 7);
    c.fill();
  }
}

/**
 * The cape: night blue, hem embroidered in gold and the arcane star on the back. Returns the color and
 * what glows.
 */
export function paintCape() {
  const L = 768, random = createRandom(9), { canvas, g } = roundSheet(L), { canvas: light, g: l } = roundSheet(L);
  g.fillStyle = withStops(g.createLinearGradient(0, 0, 0, L), [[0, "#3159c8"], [0.45, BLUE], [1, DEEP_BLUE]]);
  g.fillRect(0, 0, L, L);
  brush(g, L, 420, random);
  l.fillStyle = "#000";
  l.fillRect(0, 0, L, L);
  embroiderHem(g, L);
  // Tiny scattered stars.
  for (let i = 0; i < 26; i++) {
    const x = 100 + random() * (L - 200), y = random() * (L - 150), r = 5 + random() * 8;
    for (const c of [g, l]) {
      c.fillStyle = c === g ? "#dfeaff" : "#4d86a8";
      drawStar(c, x, y, r, 4, 0.25);
      c.fill();
    }
  }
  embroiderStar(g, l, L);
  // The hem in wide waves, like lace.
  g.globalCompositeOperation = "destination-out";
  g.beginPath();
  g.moveTo(0, L);
  for (let i = 0; i <= 120; i++) g.lineTo((i / 120) * L, L - 6 - 20 * (1 - Math.abs(Math.sin((i / 120) * Math.PI * 12))));
  g.lineTo(L, L);
  g.fill();
  return { color: colorTexture(canvas, 4), light: colorTexture(light, 4) };
}

/** The brim seen from above: lit ring of runes, stitching and gold trim. */
export function paintBrim() {
  const L = 512, M = L / 2, random = createRandom(21), { canvas, g } = roundSheet(L), { canvas: light, g: l } = roundSheet(L);
  g.fillStyle = withStops(g.createRadialGradient(M, M, 60, M, M, M), [[0, "#132260"], [0.55, BLUE], [1, "#335bc9"]]);
  g.fillRect(0, 0, L, L);
  l.fillStyle = "#000";
  l.fillRect(0, 0, L, L);
  for (let i = 0; i < 260; i++) {
    const a = random() * 7, r = 80 + random() * 170;
    g.strokeStyle = random() > 0.5 ? "rgba(130,170,255,.09)" : "rgba(4,8,40,.13)";
    g.lineWidth = 1 + random() * 5;
    g.beginPath();
    g.arc(M, M, r, a, a + 0.2 + random() * 0.5);
    g.stroke();
  }
  g.strokeStyle = GOLD;
  g.lineWidth = 32;
  strokeCircle(g, M, M, M - 16);
  g.strokeStyle = "#f7d27a";
  g.lineWidth = 4;
  g.setLineDash([9, 9]);
  strokeCircle(g, M, M, M - 44);
  g.setLineDash([]);
  for (const c of [g, l]) {
    c.strokeStyle = c === g ? "#9df6ff" : "#2fb4d2";
    c.lineWidth = 9;
    drawRuneRing(c, M, M, 178, 10, 22);
  }
  return { color: colorTexture(canvas, 4), light: colorTexture(light, 4) };
}

/** The cloth of the hat tip: gold stars, a spiral seam and a patch. */
export function paintHatTip() {
  const L = 512, random = createRandom(33), { canvas, g } = roundSheet(L);
  g.fillStyle = withStops(g.createLinearGradient(0, 0, 0, L), [[0, "#3c66d6"], [0.5, BLUE], [1, DEEP_BLUE]]);
  g.fillRect(0, 0, L, L);
  brush(g, L, 300, random);
  g.strokeStyle = GOLD;
  g.lineWidth = 7;
  for (const k of [-1, 0, 1, 2]) {
    g.beginPath();
    g.moveTo(0, L * (0.5 + k * 0.42));
    g.lineTo(L, L * (0.08 + k * 0.42));
    g.stroke();
  }
  for (let i = 0; i < 14; i++) {
    g.fillStyle = i % 3 ? "#f3cf78" : "#dff6ff";
    drawStar(g, random() * L, 60 + random() * (L - 90), 12 + random() * 16, i % 3 ? 5 : 4, i % 3 ? 0.42 : 0.2);
    g.fill();
  }
  return colorTexture(canvas, 4);
}

/** The round glow around the crystal of the staff. */
export function paintHalo() {
  const { canvas, g } = createSheet(64);
  g.fillStyle = withStops(g.createRadialGradient(32, 32, 0, 32, 32, 32), [[0, "rgba(150,245,255,.6)"], [0.3, "rgba(70,200,240,.2)"], [1, "rgba(30,120,200,0)"]]);
  g.fillRect(0, 0, 64, 64);
  return colorTexture(canvas, 4);
}

/** A page of the grimoire, written in runes. */
export function paintPage() {
  const { canvas, g } = roundSheet(128);
  g.fillStyle = "#e9dcc3";
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = "#3aa6c4";
  g.lineWidth = 5;
  for (let i = 0; i < 12; i++) drawRune(g, 24 + (i % 4) * 27, 28 + Math.floor(i / 4) * 34, 10, 0, i);
  return colorTexture(canvas, 4);
}
