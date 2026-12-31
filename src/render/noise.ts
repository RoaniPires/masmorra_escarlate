import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";

const generator = new ImprovedNoise();

/** An irregular value without jumps for each point in space. It gives the pieces a natural texture. */
export function noise(x: number, y: number, z: number): number {
  return generator.noise(x + 31.4, y + 17.7, z + 5.2);
}

/** Noise summed at several scales: large shapes with small details on top. */
export function relief(x: number, y: number, z: number, layers = 4): number {
  let sum = 0;
  let strength = 0.5;
  let scale = 1;
  for (let i = 0; i < layers; i++) {
    sum += strength * noise(x * scale, y * scale, z * scale);
    scale *= 2.03;
    strength *= 0.5;
  }
  return sum;
}

/** Random numbers that always follow the same sequence, so a monster looks the same in every run. */
export function createRandom(seed: number): () => number {
  let current = seed;
  return () => {
    current = (current * 16807) % 2147483647;
    return current / 2147483647;
  };
}
