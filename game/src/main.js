// Amber Skies — Ring Runner. Game state, the main loop, sortie flow and the
// deterministic screenshot scenes (?shot=cover|title|course|landing).
import { MISSIONS, missionByIndex } from './missions.js';
import { terrainHeight, clamp } from './terrain.js';
import {
  makePlane, stepFlight, passedThroughRing, evaluateTouchdown,
  landingQuality, scoreSortie, starsForScore, FEET_PER_METRE,
} from './flight-model.js';
import { drawWorld } from './render-world.js';
import { drawAircraft } from './aircraft.js';
import { drawHud, drawTitle, drawPause, drawEndScreen, missionCardRect, startButtonRect, restartButtonRect } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d');
const WIDTH = canvas.width, HEIGHT = canvas.height;
const input = createInput(canvas);
const audio = createAudio();
const query = new URLSearchParams(window.location.search);
const shotMode = query.get('shot');

const state = {
  mode: 'title', missionIndex: 0, mission: MISSIONS[0],
  plane: makePlane(MISSIONS[0].start, MISSIONS[0].fuel),
  ringIndex: 0, score: 0, elapsed: 0, message: '', messageUntil: 0,
  particles: [], endReason: '', breakdown: null, muted: false,
  scrapeCooldown: 0, warningCooldown: 0, frozen: false,
};

function resetSortie(index) {
  state.missionIndex = index;
  state.mission = missionByIndex(index);
  state.plane = makePlane(state.mission.start, state.mission.fuel);
  state.ringIndex = 0; state.score = 0; state.elapsed = 0;
  state.particles = []; state.message = ''; state.breakdown = null;
  state.scrapeCooldown = 0;
}
function startSortie(index = state.missionIndex) {
  resetSortie(index);
  state.mode = 'playing';
  audio.unlock(); audio.click();
  flashMessage(`${state.mission.name} — ${state.mission.objective}`);
}
function flashMessage(text, seconds = 3.4) {
  state.message = text;
  state.messageUntil = performance.now() / 1000 + seconds;
}
function burst(x, y, z, colour, count = 26, speed = 26) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const up = Math.random() * 0.9 - 0.2;
    state.particles.push({
      x, y, z,
      vx: Math.cos(a) * speed * Math.random(), vy: up * speed,
      vz: Math.sin(a) * speed * Math.random(),
      life: 0.7 + Math.random() * 0.8, size: 2.2 + Math.random() * 3.4, colour,
    });
  }
}
function trailParticle() {
  const p = state.plane;
  state.particles.push({
    x: p.x, y: p.y - 1, z: p.z,
    vx: (Math.random() - 0.5) * 3, vy: -1.5, vz: (Math.random() - 0.5) * 3,
    life: 0.85, size: p.boost ? 3.2 : 1.8,
    colour: p.boost ? '#ffb84d' : 'rgba(255,240,220,0.9)',
  });
  if (state.particles.length > 340) state.particles.splice(0, state.particles.length - 340);
}
function stepParticles(dt) {
  for (const particle of state.particles) {
    particle.x += particle.vx * dt; particle.y += particle.vy * dt; particle.z += particle.vz * dt;
    particle.vy -= 7 * dt; particle.life -= dt * 0.85;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

function finishVictory(quality, hard) {
  const breakdown = scoreSortie({
    ringsPassed: state.ringIndex, ringScore: state.mission.ringScore,
    seconds: state.elapsed, parSeconds: state.mission.parSeconds,
    fuel: state.plane.fuel, hull: state.plane.hull, quality,
  });
  breakdown.stars = starsForScore(breakdown.total, state.mission.rings.length, state.mission.ringScore);
  state.breakdown = breakdown;
  state.score = breakdown.total;
  state.mode = 'victory';
  state.endReason = hard
    ? 'A firm arrival, but she rolls out straight and true on runway 36.'
    : quality > 0.78
      ? 'A greaser. The tower applauds as you roll out on runway 36.'
      : 'Down and rolling on runway 36 as the light fades.';
  audio.touchdown(hard); audio.victory();
  burst(state.plane.x, state.plane.y + 6, state.plane.z, '#ffd98a', 42, 30);
}
function finishCrash(reason) {
  state.mode = 'crashed';
  state.endReason = reason;
  audio.crash();
  burst(state.plane.x, state.plane.y + 4, state.plane.z, '#ff9a5a', 52, 38);
  burst(state.plane.x, state.plane.y + 4, state.plane.z, '#5a4a5a', 30, 22);
}

function updateFlight(dt) {
  const controls = input.poll();
  stepFlight(state.plane, controls, dt);
  state.elapsed += dt;
  trailParticle();
  const plane = state.plane;
  const ground = terrainHeight(plane.x, plane.z);

  // Ring capture, with the coastal ceiling rule on sortie 2.
  const ring = state.mission.rings[state.ringIndex];
  if (ring && passedThroughRing(plane, ring)) {
    const tooHigh = state.mission.ceilingFt
      && plane.y * FEET_PER_METRE > state.mission.ceilingFt + 260;
    if (tooHigh) {
      flashMessage('Checkpoint missed — too high! Stay under 900 ft.');
      audio.warningBeep();
    } else {
      state.ringIndex += 1;
      state.score += state.mission.ringScore;
      audio.ringChime(state.ringIndex);
      burst(ring.x, ring.y, ring.z, '#ffd98a', 34, 34);
      flashMessage(state.ringIndex >= state.mission.rings.length
        ? 'All rings clear — bring her home to runway 36!'
        : `Ring ${state.ringIndex} of ${state.mission.rings.length}  ·  +${state.mission.ringScore}`);
    }
  }

  if (plane.stalled) {
    state.warningCooldown -= dt;
    if (state.warningCooldown <= 0) { audio.warningBeep(); state.warningCooldown = 0.55; }
  }
  // Leaving the valley is a soft wall: warn, then turn the nose home.
  if (Math.abs(plane.x) > 3300 || Math.abs(plane.z) > 3500) {
    flashMessage('Edge of the valley — turn back toward the amber light.', 1.6);
    plane.x = clamp(plane.x, -3400, 3400);
    plane.z = clamp(plane.z, -3600, 3600);
  }

  const touchdown = evaluateTouchdown(plane, ground);
  if (touchdown === 'landed' || touchdown === 'hard') {
    if (state.ringIndex >= state.mission.rings.length) {
      plane.y = ground + 2.5;
      finishVictory(landingQuality(plane), touchdown === 'hard');
    } else if (touchdown === 'hard') {
      plane.hull -= 26; audio.touchdown(true);
      plane.y = ground + 16; plane.verticalSpeed = 4; plane.pitchDeg = 9;
      flashMessage('Heavy bounce! The sortie is not finished — climb away.');
      if (plane.hull <= 0) finishCrash('The undercarriage folded on that bounce. The sortie ends in the grass beside runway 36.');
    } else {
      flashMessage('Touch-and-go! Finish the rings, then land for keeps.', 2.6);
      plane.y = ground + 14; plane.pitchDeg = 8;
    }
  } else if (touchdown === 'scrape') {
    state.scrapeCooldown -= dt;
    plane.y = ground + 3;
    plane.pitchDeg = Math.max(plane.pitchDeg, 4);
    if (state.scrapeCooldown <= 0) {
      plane.hull -= 14; state.scrapeCooldown = 0.8;
      audio.scrape();
      burst(plane.x, plane.y, plane.z, '#ffb84d', 18, 20);
      flashMessage('Belly scrape! Hull taking damage — climb!');
      if (plane.hull <= 0) finishCrash('She scraped herself apart on the valley floor. The rings will wait for another dusk.');
    }
  } else if (touchdown === 'crash') {
    const onStrip = Math.abs(plane.x) <= 40 && Math.abs(plane.z) <= 470;
    finishCrash(onStrip
      ? 'Too fast, too steep, or too crooked for runway 36 — she nosed over on the strip.'
      : ground < 2
        ? 'You ditched in the harbour swell. The lighthouse keeper rows out, shaking his head.'
        : 'The valley floor rose faster than the nose. A hard end among the patchwork fields.');
  }
  if (plane.y > 1500) { plane.y = 1500; flashMessage('Service ceiling — the air up here is thin and cold.', 1.8); }
}

function handleKeys(pressed) {
  if (pressed.has('KeyM')) { state.muted = audio.toggleMute(); }
  if (state.mode === 'title') {
    if (pressed.has('Digit1')) { resetSortie(0); audio.unlock(); audio.click(); }
    if (pressed.has('Digit2')) { resetSortie(1); audio.unlock(); audio.click(); }
    if (pressed.has('Digit3')) { resetSortie(2); audio.unlock(); audio.click(); }
    if (pressed.has('Enter') || pressed.has('Space')) startSortie();
  } else if (state.mode === 'playing') {
    if (pressed.has('KeyP') || pressed.has('Escape')) state.mode = 'paused';
    if (pressed.has('KeyR')) startSortie();
  } else if (state.mode === 'paused') {
    if (pressed.has('KeyP') || pressed.has('Enter') || pressed.has('Escape')) state.mode = 'playing';
    if (pressed.has('KeyR')) startSortie();
  } else if (state.mode === 'victory' || state.mode === 'crashed') {
    if (pressed.has('KeyR') || pressed.has('Enter')) startSortie();
    if (pressed.has('Escape')) { resetSortie(state.missionIndex); state.mode = 'title'; }
  }
}

canvas.addEventListener('pointerdown', (event) => {
  audio.unlock();
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width * WIDTH;
  const y = (event.clientY - rect.top) / rect.height * HEIGHT;
  const inside = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  if (state.mode === 'title') {
    for (let i = 0; i < MISSIONS.length; i++) {
      if (inside(missionCardRect(i))) { resetSortie(i); audio.click(); return; }
    }
    if (inside(startButtonRect())) startSortie();
  } else if ((state.mode === 'victory' || state.mode === 'crashed') && inside(restartButtonRect())) {
    startSortie();
  }
});

// --- Deterministic screenshot scenes ---------------------------------------
function stageShot(name) {
  state.frozen = true;
  if (name === 'title') {
    resetSortie(0);
    Object.assign(state.plane, { x: -1350, y: 430, z: 350, headingDeg: 330, bankDeg: -13, pitchDeg: 3, speed: 60 });
    state.mode = 'title';
  } else if (name === 'course') {
    resetSortie(0);
    state.mode = 'playing'; state.ringIndex = 8; state.score = 4000; state.elapsed = 96;
    Object.assign(state.plane, {
      x: -1330, y: 385, z: -640, headingDeg: 9, bankDeg: 30, pitchDeg: 5,
      speed: 63, throttle: 0.78, fuel: 71, hull: 96,
    });
    state.message = 'Checkpoint cleared  ·  +500 — next ring ahead';
  } else if (name === 'landing') {
    resetSortie(2);
    state.mode = 'victory'; state.ringIndex = 3; state.elapsed = 71;
    Object.assign(state.plane, {
      x: 4, y: 13, z: -120, headingDeg: 1, bankDeg: 0, pitchDeg: 2,
      speed: 41, throttle: 0.12, fuel: 38, hull: 100, verticalSpeed: -1.6,
    });
    const breakdown = scoreSortie({
      ringsPassed: 3, ringScore: 800, seconds: 71, parSeconds: 95,
      fuel: 38, hull: 100, quality: 0.91,
    });
    breakdown.stars = 3;
    state.breakdown = breakdown; state.score = breakdown.total;
    state.endReason = 'A greaser. The tower applauds as you roll out on runway 36.';
  } else { // cover: ring and runway ahead, instruments lit
    resetSortie(0);
    state.mode = 'playing'; state.ringIndex = 0; state.score = 0; state.elapsed = 9;
    Object.assign(state.plane, {
      x: -24, y: 322, z: -210, headingDeg: 3, bankDeg: -11, pitchDeg: 4,
      speed: 59, throttle: 0.7, fuel: 94, hull: 100,
    });
    state.message = 'Ring 1 of 12 — thread the amber hoop';
  }
  // A few contrail puffs so frozen scenes still feel flown.
  for (let i = 0; i < 22; i++) {
    state.particles.push({
      x: state.plane.x - Math.sin(state.plane.headingDeg * Math.PI / 180) * i * 9,
      y: state.plane.y - 1 - i * 0.35,
      z: state.plane.z - Math.cos(state.plane.headingDeg * Math.PI / 180) * i * 9,
      vx: 0, vy: 0, vz: 0, life: 0.55 - i / 60, size: 1.5 + i * 0.09,
      colour: 'rgba(255,240,220,0.9)',
    });
  }
}
if (shotMode) stageShot(shotMode);

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min((now - lastTimestamp) / 1000, 0.05);
  lastTimestamp = now;
  const time = state.frozen ? 12.35 : now / 1000;

  if (!state.frozen) {
    handleKeys(input.consumePressed());
    if (state.mode === 'title') {
      // Gentle attract flight behind the menu.
      state.plane.headingDeg = (state.plane.headingDeg + dt * 2.2) % 360;
      state.plane.bankDeg = Math.sin(now / 2600) * 16;
      const dir = state.plane.headingDeg * Math.PI / 180;
      state.plane.x += Math.sin(dir) * 34 * dt;
      state.plane.z += Math.cos(dir) * 34 * dt;
      state.plane.y = 355 + Math.sin(now / 1900) * 26;
      if (Math.hypot(state.plane.x, state.plane.z) > 1900) {
        state.plane.x *= 0.4; state.plane.z *= 0.4;
      }
    } else if (state.mode === 'playing') {
      updateFlight(dt);
    }
    stepParticles(dt);
    if (state.message && now / 1000 > state.messageUntil && state.mode === 'playing') state.message = '';
    audio.updateEngine(state.plane.throttle, state.plane.speed, state.mode === 'playing');
  }

  const shake = state.plane.stalled && state.mode === 'playing' ? 3.2 : 0;
  const planeScreen = drawWorld(ctx, WIDTH, HEIGHT, state, time);
  drawAircraft(ctx, state.mode === 'title'
    ? { ...planeScreen, y: planeScreen.y - 128, scale: planeScreen.scale * 0.62 }
    : planeScreen, state.plane, time, shake);
  if (state.mode === 'title') drawTitle(ctx, WIDTH, HEIGHT, state, time);
  else {
    drawHud(ctx, WIDTH, HEIGHT, state, time);
    if (state.mode === 'paused') drawPause(ctx, WIDTH, HEIGHT);
    if (state.mode === 'victory' || state.mode === 'crashed') drawEndScreen(ctx, WIDTH, HEIGHT, state);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
