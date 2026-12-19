// Sortie definitions for Amber Skies. Coordinates are metres in world space:
// x grows east, z grows north, y is altitude above sea level. Heading 0 is
// north, 90 is east. Every sortie ends with a gentle touchdown on runway 36
// at the origin, so the last skill tested is always the landing itself.

export const RUNWAY = {
  centreX: 0, centreZ: 0, headingDeg: 0,
  halfLength: 460, halfWidth: 34, elevation: 10, label: '36',
};

function ring(x, y, z, radius = 72) { return { x, y, z, radius }; }

export const MISSIONS = [
  {
    id: 'ring-course',
    name: 'Sortie 1 · Ring Course',
    briefing: 'Thread all 12 amber rings over the valley, then land on runway 36.',
    objective: 'Fly through the glowing ring, then land',
    start: { x: 0, y: 330, z: -950, headingDeg: 0, speed: 58, throttle: 0.66 },
    fuel: 100, parSeconds: 210, ringScore: 500,
    rings: [
      ring(0, 335, 250), ring(420, 360, 1050), ring(1050, 410, 1450),
      ring(1450, 470, 750), ring(1250, 430, -150), ring(650, 380, -800),
      ring(-150, 350, -1250), ring(-950, 330, -950), ring(-1250, 360, -150),
      ring(-1050, 400, 750), ring(-520, 370, 1350), ring(0, 300, 950, 80),
    ],
  },
  {
    id: 'coastal-delivery',
    name: 'Sortie 2 · Coastal Delivery',
    briefing: 'Skim the shoreline checkpoints low and fast, then bring her home.',
    objective: 'Hit each coastal checkpoint below 900 ft',
    start: { x: -1150, y: 210, z: -1750, headingDeg: 8, speed: 62, throttle: 0.72 },
    fuel: 82, parSeconds: 180, ringScore: 650, ceilingFt: 900,
    rings: [
      ring(-1080, 205, -950, 80), ring(-880, 185, -150, 80),
      ring(-1010, 175, 650, 80), ring(-760, 195, 1400, 80),
      ring(-180, 230, 1850, 84), ring(620, 260, 1500, 84),
      ring(760, 250, 650, 84), ring(260, 240, 1050, 88),
    ],
  },
  {
    id: 'dusk-landing',
    name: 'Sortie 3 · Dusk Landing',
    briefing: 'A short, exacting final: three approach gates, one silky touchdown.',
    objective: 'Pass the approach gates and grease the landing',
    start: { x: 60, y: 300, z: -2350, headingDeg: 0, speed: 50, throttle: 0.42 },
    fuel: 55, parSeconds: 95, ringScore: 800,
    rings: [
      ring(30, 255, -1650, 66), ring(0, 185, -1050, 60), ring(0, 105, -620, 54),
    ],
  },
];

export function missionByIndex(index) {
  return MISSIONS[Math.max(0, Math.min(MISSIONS.length - 1, index))];
}

export function describeMission(mission) {
  const minutes = Math.floor(mission.parSeconds / 60);
  const seconds = String(mission.parSeconds % 60).padStart(2, '0');
  return `${mission.rings.length} gates · par ${minutes}:${seconds} · fuel ${mission.fuel}%`;
}
