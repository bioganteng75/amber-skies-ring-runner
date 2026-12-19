// Pure flight model: no canvas, no DOM, so it can be unit-tested in Node.
// Speeds are metres/second internally; the HUD converts to knots and feet.
import { clamp } from './terrain.js';
import { RUNWAY } from './missions.js';

export const STALL_SPEED = 27;          // m/s, about 52 knots
export const MAX_SPEED = 118;
export const KNOTS_PER_MS = 1.94384;
export const FEET_PER_METRE = 3.28084;

export function makePlane(start, fuel) {
  return {
    x: start.x, y: start.y, z: start.z,
    headingDeg: start.headingDeg, pitchDeg: 0, bankDeg: 0,
    speed: start.speed, throttle: start.throttle,
    fuel, hull: 100, verticalSpeed: 0, stalled: false, boost: false,
  };
}
export function headingVector(headingDeg) {
  const r = headingDeg * Math.PI / 180;
  return { x: Math.sin(r), z: Math.cos(r) };
}
export function wrapHeading(deg) { return ((deg % 360) + 360) % 360; }
export function headingDifference(a, b) {
  let d = wrapHeading(a) - wrapHeading(b);
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

// input: { pitch: -1..1 (positive climbs), bank: -1..1 (positive banks
// right), throttleDelta: -1..1, boost: boolean }
export function stepFlight(plane, input, dt) {
  plane.throttle = clamp(plane.throttle + input.throttleDelta * 0.55 * dt, 0, 1);
  plane.boost = Boolean(input.boost) && plane.fuel > 0;
  const authority = clamp(plane.speed / 46, 0.35, 1.15); // controls bite with airflow

  const targetBank = input.bank * 56;
  plane.bankDeg += clamp(targetBank - plane.bankDeg, -95 * dt, 95 * dt);
  const targetPitch = input.pitch * 19 - (plane.stalled ? 13 : 0);
  plane.pitchDeg += clamp(targetPitch - plane.pitchDeg, -34 * dt * authority, 34 * dt * authority);

  // Coordinated turn: bank does the turning, slower flight turns tighter.
  const turnRate = Math.tan(plane.bankDeg * Math.PI / 180) * 9.81
    / Math.max(plane.speed, 24) * 180 / Math.PI;
  plane.headingDeg = wrapHeading(plane.headingDeg + turnRate * dt);

  const thrustSpeed = 20 + plane.throttle * 62 + (plane.boost ? 26 : 0);
  const gravityTrade = Math.sin(plane.pitchDeg * Math.PI / 180) * 27;
  const drag = Math.abs(plane.bankDeg) / 56 * 3.2;
  plane.speed = clamp(
    plane.speed + ((thrustSpeed - plane.speed) * 0.28 - gravityTrade - drag) * dt,
    12, MAX_SPEED);

  plane.stalled = plane.speed < STALL_SPEED;
  const liftSink = plane.stalled ? (STALL_SPEED - plane.speed) * 0.85 : 0;
  plane.verticalSpeed = Math.sin(plane.pitchDeg * Math.PI / 180) * plane.speed - liftSink;

  const dir = headingVector(plane.headingDeg);
  const groundSpeed = Math.cos(plane.pitchDeg * Math.PI / 180) * plane.speed;
  plane.x += dir.x * groundSpeed * dt;
  plane.z += dir.z * groundSpeed * dt;
  plane.y += plane.verticalSpeed * dt;

  const burn = 0.14 + plane.throttle * plane.throttle * 0.48 + (plane.boost ? 0.85 : 0);
  plane.fuel = clamp(plane.fuel - burn * dt, 0, 100);
  if (plane.fuel <= 0) plane.throttle = Math.max(0, plane.throttle - 0.4 * dt);
  return plane;
}

export function distanceToRing(plane, ring) {
  return Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
}
export function passedThroughRing(plane, ring) {
  return distanceToRing(plane, ring) < ring.radius;
}

export function overRunway(plane) {
  return Math.abs(plane.x - RUNWAY.centreX) <= RUNWAY.halfWidth
    && Math.abs(plane.z - RUNWAY.centreZ) <= RUNWAY.halfLength;
}

// Returns 'landed', 'hard', 'scrape' or null while still airborne. A landing
// needs the strip, a near-level attitude, runway alignment either direction,
// a survivable sink rate and an approach speed the tyres can forgive.
export function evaluateTouchdown(plane, groundHeight) {
  if (plane.y > groundHeight + 2.5) return null;
  if (!overRunway(plane)) return plane.speed > 44 || plane.verticalSpeed < -7 ? 'crash' : 'scrape';
  const aligned = Math.abs(headingDifference(plane.headingDeg, RUNWAY.headingDeg)) < 24
    || Math.abs(headingDifference(plane.headingDeg, RUNWAY.headingDeg + 180)) < 24;
  if (!aligned || Math.abs(plane.bankDeg) > 22) return 'crash';
  if (plane.verticalSpeed < -8.5 || plane.speed > 86) return 'crash';
  if (plane.verticalSpeed < -4.6 || plane.speed > 68) return 'hard';
  return 'landed';
}

export function landingQuality(plane) {
  const centre = 1 - Math.abs(plane.x - RUNWAY.centreX) / RUNWAY.halfWidth;
  const softness = clamp(1 - Math.abs(plane.verticalSpeed) / 6, 0, 1);
  const speedScore = clamp(1 - Math.abs(plane.speed - 42) / 42, 0, 1);
  return clamp(centre * 0.35 + softness * 0.45 + speedScore * 0.2, 0, 1);
}

export function scoreSortie({ ringsPassed, ringScore, seconds, parSeconds, fuel, hull, quality }) {
  const ringPoints = ringsPassed * ringScore;
  const timeBonus = Math.max(0, Math.round((parSeconds - seconds) * 12));
  const fuelBonus = Math.round(fuel * 9);
  const hullBonus = Math.round(hull * 6);
  const landingBonus = Math.round(quality * 1500);
  return {
    ringPoints, timeBonus, fuelBonus, hullBonus, landingBonus,
    total: ringPoints + timeBonus + fuelBonus + hullBonus + landingBonus,
  };
}
export function starsForScore(total, maxRings, ringScore) {
  const ceiling = maxRings * ringScore + 3200;
  if (total >= ceiling * 0.72) return 3;
  if (total >= ceiling * 0.45) return 2;
  return 1;
}
