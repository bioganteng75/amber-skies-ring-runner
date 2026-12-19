// The Amber Valley: a hand-shaped coastline, patchwork fields, a river,
// a harbour town and a mountain wall, all from a few smooth formulas so the
// height under the aircraft always matches what the renderer draws.
import { RUNWAY } from './missions.js';

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}
export function lerp(a, b, t) { return a + (b - a) * t; }
export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}
// Deterministic per-cell hash: fields and trees never shuffle between frames.
export function cellHash(ix, iz) {
  let n = (ix * 374761393 + iz * 668265263) | 0;
  n = (n ^ (n >> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export function coastlineX(z) {
  return -820 + 260 * Math.sin(z / 950) + 90 * Math.sin(z / 310 + 1.7);
}

function distanceToRunway(x, z) {
  const along = clamp(z, -RUNWAY.halfLength, RUNWAY.halfLength);
  return Math.hypot(x - RUNWAY.centreX, z - along);
}

export function terrainHeight(x, z) {
  const shore = x - coastlineX(z);
  if (shore < -40) return -14 + 6 * Math.sin(x / 420 + z / 610); // open sea floor
  let height = 14
    + 26 * smoothstep(0, 1500, shore)
    + 18 * Math.sin(x / 520) * Math.cos(z / 640)
    + 10 * Math.sin((x + z) / 290);
  // Eastern and northern mountain walls frame the valley.
  height += 560 * Math.pow(smoothstep(1500, 3300, x), 1.6);
  height += 430 * Math.pow(smoothstep(2100, 3600, z), 1.7);
  height += 240 * Math.pow(smoothstep(-2600, -3900, z), 1.5);
  // A ridge shoulder south-east gives the ring course something to climb over.
  const ridge = Math.hypot(x - 1750, z + 1250);
  height += 210 * Math.exp(-(ridge * ridge) / (2 * 620 * 620));
  // Flatten the airfield bowl and the harbour town terrace.
  const fieldBlend = smoothstep(950, 260, distanceToRunway(x, z));
  height = lerp(height, RUNWAY.elevation, fieldBlend);
  const townBlend = smoothstep(620, 240, Math.hypot(x + 430, z - 420));
  height = lerp(height, 16, townBlend * 0.9);
  if (shore < 160) height = lerp(-4, height, smoothstep(-40, 160, shore));
  return height;
}

const FIELD_COLOURS = ['#7d9b3f', '#a8a04a', '#5f8f46', '#c2a653', '#8aa653', '#6d9448'];
export function terrainColour(x, z, height) {
  const shore = x - coastlineX(z);
  if (height < 1.5 || shore < -25) return '#1d5f7a';            // sea
  if (shore < 70) return '#d9b878';                              // sand
  if (height > 430) return '#e8e2d8';                            // snow caps
  if (height > 285) return '#8a7a72';                            // bare rock
  if (height > 165) return '#4d6b45';                            // pine slopes
  const river = Math.abs(x - riverX(z));
  if (river < 55 && height < 130 && z > -1900 && z < 2300) return '#2b7d96';    // river ribbon
  const town = Math.hypot(x + 430, z - 420);
  if (town < 330) return cellHash(Math.floor(x / 90), Math.floor(z / 90)) > 0.5 ? '#9a7d63' : '#8b6f5a';
  const cell = cellHash(Math.floor(x / 340), Math.floor(z / 340));
  if (cell > 0.86) return '#3f6b3a';                             // woodlots
  return FIELD_COLOURS[Math.floor(cell * FIELD_COLOURS.length) % FIELD_COLOURS.length];
}

export function riverX(z) {
  return 980 + 330 * Math.sin(z / 780 + 0.6) - 0.18 * z;
}

// Fixed scenery anchors: harbour town blocks, a lighthouse, wind turbines on
// the ridge and pine clusters. Positions are seeded, never random per frame.
export function townBuildings() {
  const blocks = [];
  for (let i = 0; i < 46; i++) {
    const a = cellHash(i, 77) * Math.PI * 2;
    const r = 40 + cellHash(i, 78) * 270;
    const x = -430 + Math.cos(a) * r;
    const z = 420 + Math.sin(a) * r * 0.82;
    blocks.push({ x, z, w: 26 + cellHash(i, 79) * 30, d: 26 + cellHash(i, 80) * 30,
      h: 18 + cellHash(i, 81) * 52, warm: cellHash(i, 82) });
  }
  return blocks;
}
export function pineClusters() {
  const trees = [];
  for (let i = 0; i < 130; i++) {
    const x = -650 + cellHash(i, 31) * 3000;
    const z = -2100 + cellHash(i, 32) * 4300;
    const h = terrainHeight(x, z);
    if (h < 24 || h > 300 || distanceToRunway(x, z) < 240) continue;
    trees.push({ x, z, h, s: 0.7 + cellHash(i, 33) * 0.9 });
  }
  return trees;
}
export const LIGHTHOUSE = { x: -760, z: 1180 };
export const TURBINES = [
  { x: 1580, z: -760 }, { x: 1760, z: -1080 }, { x: 1930, z: -1420 }, { x: 1420, z: -430 },
];
