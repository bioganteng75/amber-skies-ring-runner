// Lit instrument HUD and menu screens, drawn on the same canvas as the world
// so screenshots show exactly what the pilot flies with: altitude and speed
// tapes, compass strip, artificial horizon, engine gauges and a minimap.
import { clamp, coastlineX } from './terrain.js';
import { KNOTS_PER_MS, FEET_PER_METRE, wrapHeading, headingDifference } from './flight-model.js';
import { MISSIONS, RUNWAY, describeMission } from './missions.js';

const INK = '#ffe9c4';
const AMBER = '#ffb84d';
const PANEL = 'rgba(18,12,34,0.78)';
const EDGE = 'rgba(255,184,77,0.55)';

export function missionCardRect(i) { return { x: 92 + i * 372, y: 356, w: 344, h: 148 }; }
export function startButtonRect() { return { x: 490, y: 586, w: 300, h: 56 }; }
export function restartButtonRect() { return { x: 490, y: 556, w: 300, h: 54 }; }

function panel(ctx, x, y, w, h, radius = 14) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 1.6; ctx.stroke();
}
function label(ctx, text, x, y, size = 13, colour = AMBER, align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = align; ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
}
export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function drawCompass(ctx, width, plane) {
  const w = 470, x = width / 2 - w / 2, y = 16;
  panel(ctx, x, y, w, 46, 12);
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 6, y + 4, w - 12, 38, 9); ctx.clip();
  for (let deg = 0; deg < 360; deg += 15) {
    const rel = headingDifference(deg, plane.headingDeg);
    if (Math.abs(rel) > 62) continue;
    const sx = width / 2 + rel * 3.7;
    ctx.strokeStyle = 'rgba(255,233,196,0.8)'; ctx.lineWidth = deg % 45 === 0 ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(sx, y + 30); ctx.lineTo(sx, y + (deg % 45 === 0 ? 18 : 24)); ctx.stroke();
    if (names[deg]) label(ctx, names[deg], sx, y + 17, 15, deg === 0 ? AMBER : INK, 'center');
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 8, y + 46); ctx.lineTo(width / 2 + 8, y + 46); ctx.lineTo(width / 2, y + 34);
  ctx.closePath(); ctx.fill();
  label(ctx, `${String(Math.round(wrapHeading(plane.headingDeg))).padStart(3, '0')}°`, width / 2 + w / 2 - 14, y + 30, 17, INK, 'right');
}

function drawTape(ctx, x, y, h, value, step, title, unit, colour, format) {
  panel(ctx, x, y, 92, h, 12);
  label(ctx, title, x + 46, y + 22, 13, AMBER, 'center');
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 5, y + 30, 82, h - 66, 8); ctx.clip();
  const midY = y + h / 2 + 6;
  const first = Math.floor((value - step * 3) / step) * step;
  for (let v = first; v <= value + step * 3; v += step) {
    if (v < 0) continue;
    const sy = midY - (v - value) / step * 34;
    ctx.strokeStyle = 'rgba(255,233,196,0.75)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x + 12, sy); ctx.lineTo(x + 30, sy); ctx.stroke();
    label(ctx, format(v), x + 80, sy + 5, 14, INK, 'right');
  }
  ctx.restore();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x + 8, midY - 17, 76, 34, 8); ctx.fill();
  label(ctx, format(Math.round(value)), x + 46, midY + 7, 19, '#221238', 'center');
  label(ctx, unit, x + 46, y + h - 12, 12, AMBER, 'center');
}

function drawHorizon(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.bankDeg * Math.PI / 180);
  const pitchPx = plane.pitchDeg * 2.1;
  ctx.fillStyle = '#3f7ea6'; ctx.fillRect(-r * 1.5, -r * 1.5 + pitchPx, r * 3, r * 1.5);
  ctx.fillStyle = '#8a5a3a'; ctx.fillRect(-r * 1.5, pitchPx, r * 3, r * 1.5);
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r * 1.5, pitchPx); ctx.lineTo(r * 1.5, pitchPx); ctx.stroke();
  ctx.lineWidth = 1.4;
  for (const p of [-20, -10, 10, 20]) {
    const yy = pitchPx - p * 2.1;
    ctx.beginPath(); ctx.moveTo(-r * 0.34, yy); ctx.lineTo(r * 0.34, yy); ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = EDGE; ctx.lineWidth = 2.4; ctx.stroke();
  // Fixed aircraft symbol over the moving horizon.
  ctx.strokeStyle = AMBER; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy); ctx.lineTo(cx - r * 0.2, cy + 8);
  ctx.moveTo(cx + r * 0.62, cy); ctx.lineTo(cx + r * 0.2, cy); ctx.lineTo(cx + r * 0.2, cy + 8);
  ctx.stroke(); ctx.lineCap = 'butt';
  ctx.beginPath(); ctx.arc(cx, cy, 3.6, 0, Math.PI * 2); ctx.fillStyle = AMBER; ctx.fill();
}

function gaugeBar(ctx, x, y, w, title, fraction, colour, text) {
  label(ctx, title, x, y + 4, 12, AMBER);
  ctx.beginPath(); ctx.roundRect(x + 62, y - 8, w, 15, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
  ctx.beginPath(); ctx.roundRect(x + 62, y - 8, Math.max(8, w * clamp(fraction, 0, 1)), 15, 7);
  ctx.fillStyle = colour; ctx.fill();
  label(ctx, text, x + 70 + w, y + 4, 13, INK);
}

function drawMinimap(ctx, x, y, state, time) {
  const w = 196, h = 176;
  panel(ctx, x, y, w, h, 14);
  label(ctx, 'AMBER VALLEY', x + 14, y + 22, 12, AMBER);
  const mapX = (wx) => x + 14 + (wx + 2100) / 4400 * (w - 28);
  const mapY = (wz) => y + h - 14 - (wz + 2300) / 4900 * (h - 48);
  // Coastline and sea.
  ctx.beginPath();
  ctx.moveTo(x + 10, y + 32);
  for (let z = 2600; z >= -2300; z -= 200) ctx.lineTo(mapX(coastlineX(z)), mapY(z));
  ctx.lineTo(x + 10, y + h - 10); ctx.closePath();
  ctx.fillStyle = 'rgba(45,130,160,0.75)'; ctx.fill();
  // Runway strip.
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(mapX(RUNWAY.centreX), mapY(-RUNWAY.halfLength));
  ctx.lineTo(mapX(RUNWAY.centreX), mapY(RUNWAY.halfLength)); ctx.stroke();
  label(ctx, '36', mapX(90), mapY(-RUNWAY.halfLength) + 4, 12, INK);
  state.mission.rings.forEach((ring, i) => {
    const rx = mapX(ring.x), ry = mapY(ring.z);
    ctx.beginPath();
    ctx.arc(rx, ry, i === state.ringIndex ? 6 + Math.sin(time * 5) * 1.6 : 4, 0, Math.PI * 2);
    ctx.fillStyle = i < state.ringIndex ? '#6fe89f' : i === state.ringIndex ? AMBER : 'rgba(140,230,225,0.85)';
    ctx.fill();
  });
  // Aircraft triangle pointing along heading.
  const px = mapX(state.plane.x), py = mapY(state.plane.z);
  const a = state.plane.headingDeg * Math.PI / 180;
  ctx.save(); ctx.translate(px, py); ctx.rotate(a);
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.strokeStyle = '#b03a44'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.restore();
}

export function drawHud(ctx, width, height, state, time) {
  const { plane, mission } = state;
  drawCompass(ctx, width, plane);
  // Mission card, top-left.
  panel(ctx, 18, 16, 318, 104, 14);
  label(ctx, mission.name.toUpperCase(), 36, 42, 15, AMBER);
  label(ctx, state.ringIndex < mission.rings.length
    ? `Ring ${state.ringIndex + 1} of ${mission.rings.length}`
    : 'All rings clear — land on runway 36', 36, 68, 17, INK);
  label(ctx, mission.objective, 36, 92, 13, 'rgba(255,233,196,0.82)', 'left', 'normal');
  // Score card, top-right.
  panel(ctx, width - 236, 16, 218, 104, 14);
  label(ctx, 'SCORE', width - 218, 42, 13, AMBER);
  label(ctx, String(state.score).padStart(6, '0'), width - 218, 72, 27, INK);
  label(ctx, `TIME ${formatClock(state.elapsed)}  ·  PAR ${formatClock(mission.parSeconds)}`, width - 218, 96, 13, 'rgba(255,233,196,0.85)');

  drawTape(ctx, 18, 190, 300, Math.max(0, plane.y * FEET_PER_METRE), 200, 'ALT', 'FEET', '#ffb84d',
    (v) => String(Math.round(v)));
  drawTape(ctx, width - 110, 190, 300, plane.speed * KNOTS_PER_MS, 20, 'SPD', 'KNOTS', '#7fe0d4',
    (v) => String(Math.round(v)));

  // Engine cluster, bottom-left: horizon plus throttle / fuel / hull.
  panel(ctx, 18, height - 196, 356, 178, 16);
  drawHorizon(ctx, 104, height - 108, 66, plane);
  label(ctx, 'ATTITUDE', 104, height - 30, 11, AMBER, 'center');
  gaugeBar(ctx, 192, height - 152, 92, 'THR', plane.throttle, AMBER, `${Math.round(plane.throttle * 100)}%`);
  gaugeBar(ctx, 192, height - 116, 92, 'FUEL', plane.fuel / 100,
    plane.fuel < 22 ? '#ff5a4d' : '#8fd45e', `${Math.round(plane.fuel)}%`);
  gaugeBar(ctx, 192, height - 80, 92, 'HULL', plane.hull / 100,
    plane.hull < 40 ? '#ff5a4d' : '#7fc4e8', `${Math.round(plane.hull)}%`);
  label(ctx, `V/S ${plane.verticalSpeed >= 0 ? '+' : ''}${Math.round(plane.verticalSpeed * FEET_PER_METRE * 60)} ft/min`,
    192, height - 42, 13, 'rgba(255,233,196,0.88)');

  drawMinimap(ctx, width - 214, height - 196, state, time);

  // Context prompt, bottom centre.
  const prompt = state.message || (state.ringIndex >= mission.rings.length
    ? 'Line up on runway 36 · gentle sink · under 130 kt'
    : 'W/S pitch · A/D bank · Shift/Ctrl throttle · Space boost');
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  const pw = ctx.measureText(prompt).width + 36;
  panel(ctx, width / 2 - pw / 2, height - 52, pw, 36, 18);
  label(ctx, prompt, width / 2, height - 29, 15, INK, 'center');

  // Warnings stack under the compass.
  const warnings = [];
  if (plane.stalled) warnings.push(['STALL — nose down, add power', '#ff5a4d']);
  else if (plane.speed * KNOTS_PER_MS < 62) warnings.push(['LOW SPEED', AMBER]);
  if (plane.fuel < 22 && plane.fuel > 0) warnings.push(['LOW FUEL', AMBER]);
  if (plane.fuel <= 0) warnings.push(['ENGINE STARVED — glide home', '#ff5a4d']);
  if (plane.hull < 40) warnings.push(['HULL CRITICAL', '#ff5a4d']);
  warnings.slice(0, 2).forEach(([text, colour], i) => {
    if (Math.floor(time * 2.6) % 2 === 0 || i > 0) {
      ctx.font = 'bold 19px "Trebuchet MS", sans-serif';
      const w = ctx.measureText(text).width + 34;
      panel(ctx, width / 2 - w / 2, 76 + i * 42, w, 36, 10);
      label(ctx, text, width / 2, 100 + i * 42, 19, colour, 'center');
    }
  });
  if (state.muted) label(ctx, 'MUTED (M)', width - 36, 142, 13, AMBER, 'right');
}

export function drawTitle(ctx, width, height, state, time) {
  const shade = ctx.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(0, 'rgba(20,10,40,0.66)');
  shade.addColorStop(0.55, 'rgba(20,10,40,0.42)');
  shade.addColorStop(1, 'rgba(20,10,40,0.72)');
  ctx.fillStyle = shade; ctx.fillRect(0, 0, width, height);

  label(ctx, 'A M B E R   S K I E S', width / 2, 104, 64, '#ffd98a', 'center');
  label(ctx, '—  R I N G   R U N N E R  —', width / 2, 148, 27, INK, 'center');
  label(ctx, 'Chase the last light over the Amber Valley. Thread the rings, mind the fuel, grease the landing.',
    width / 2, 186, 17, 'rgba(255,240,214,0.94)', 'center', 'normal');

  MISSIONS.forEach((mission, i) => {
    const rect = missionCardRect(i);
    const selected = i === state.missionIndex;
    ctx.beginPath(); ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 16);
    ctx.fillStyle = selected ? 'rgba(92,44,52,0.92)' : 'rgba(18,12,34,0.82)'; ctx.fill();
    ctx.strokeStyle = selected ? AMBER : 'rgba(255,184,77,0.35)';
    ctx.lineWidth = selected ? 3.4 : 1.6; ctx.stroke();
    label(ctx, `${i + 1}`, rect.x + 26, rect.y + 44, 30, selected ? AMBER : 'rgba(255,233,196,0.6)');
    label(ctx, mission.name.split('· ')[1], rect.x + 62, rect.y + 42, 21, INK);
    wrapText(ctx, mission.briefing, rect.x + 24, rect.y + 74, rect.w - 48, 16, 20);
    label(ctx, describeMission(mission), rect.x + 24, rect.y + rect.h - 18, 14, AMBER);
  });
  label(ctx, 'Pick a sortie with 1 · 2 · 3 or a click', width / 2, 338, 15, 'rgba(255,240,214,0.9)', 'center', 'normal');

  const btn = startButtonRect();
  const pulse = 0.9 + 0.1 * Math.sin(time * 3.4);
  ctx.beginPath(); ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 28);
  ctx.fillStyle = `rgba(255,150,54,${pulse})`; ctx.fill();
  ctx.strokeStyle = '#ffe2ae'; ctx.lineWidth = 2.4; ctx.stroke();
  label(ctx, '▶  TAKE OFF  (Enter)', width / 2, btn.y + 37, 22, '#2a1430', 'center');
  label(ctx, 'W/S pitch · A/D bank & turn · Shift/Ctrl throttle · Space boost · hold mouse to steer · P pause · M mute',
    width / 2, 686, 15, 'rgba(255,240,214,0.92)', 'center', 'normal');
}

function wrapText(ctx, text, x, y, maxWidth, size, lineHeight) {
  ctx.font = `${size}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,240,214,0.92)';
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxWidth && line) {
      ctx.fillText(line, x, yy); line = word; yy += lineHeight;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) ctx.fillText(line, x, yy);
}

export function drawPause(ctx, width, height) {
  ctx.fillStyle = 'rgba(16,8,32,0.62)'; ctx.fillRect(0, 0, width, height);
  panel(ctx, width / 2 - 260, height / 2 - 130, 520, 260, 20);
  label(ctx, 'PAUSED', width / 2, height / 2 - 52, 42, '#ffd98a', 'center');
  label(ctx, 'The valley waits. The light does not.', width / 2, height / 2 - 12, 16, INK, 'center', 'normal');
  label(ctx, 'P or Enter — resume      R — restart sortie', width / 2, height / 2 + 42, 17, AMBER, 'center');
  label(ctx, 'W/S pitch · A/D bank · Shift/Ctrl throttle · Space boost', width / 2, height / 2 + 78, 15, 'rgba(255,233,196,0.85)', 'center', 'normal');
}

export function drawEndScreen(ctx, width, height, state) {
  ctx.fillStyle = 'rgba(16,8,32,0.45)'; ctx.fillRect(0, 0, width, height);
  panel(ctx, width / 2 - 330, 118, 660, 486, 22);
  if (state.mode === 'victory') {
    label(ctx, 'TOUCHDOWN!', width / 2, 182, 46, '#ffd98a', 'center');
    label(ctx, state.endReason, width / 2, 218, 17, INK, 'center', 'normal');
    const stars = state.breakdown.stars;
    for (let i = 0; i < 3; i++) {
      drawStar(ctx, width / 2 + (i - 1) * 84, 272, 30, i < stars ? AMBER : 'rgba(255,233,196,0.25)');
    }
    const rows = [
      ['Rings', state.breakdown.ringPoints], ['Time bonus', state.breakdown.timeBonus],
      ['Fuel remaining', state.breakdown.fuelBonus], ['Hull intact', state.breakdown.hullBonus],
      ['Landing quality', state.breakdown.landingBonus],
    ];
    rows.forEach(([name, value], i) => {
      label(ctx, name, width / 2 - 220, 336 + i * 34, 17, 'rgba(255,240,214,0.92)', 'left', 'normal');
      label(ctx, `+${value}`, width / 2 + 220, 336 + i * 34, 17, INK, 'right');
    });
    ctx.strokeStyle = EDGE; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(width / 2 - 220, 500); ctx.lineTo(width / 2 + 220, 500); ctx.stroke();
    label(ctx, 'FINAL SCORE', width / 2 - 220, 534, 19, AMBER);
    label(ctx, String(state.breakdown.total), width / 2 + 220, 534, 26, '#ffd98a', 'right');
  } else {
    label(ctx, 'DOWN IN THE VALLEY', width / 2, 196, 42, '#ff8a6a', 'center');
    wrapTextCentred(ctx, state.endReason, width / 2, 244, 540, 18, 26);
    label(ctx, `Rings cleared   ${state.ringIndex} / ${state.mission.rings.length}`, width / 2, 348, 19, INK, 'center');
    label(ctx, `Score   ${state.score}        Time   ${formatClock(state.elapsed)}`, width / 2, 390, 19, INK, 'center');
    label(ctx, 'Every Amber Valley pilot has bent one. Walk away, fly again.', width / 2, 448, 16, 'rgba(255,240,214,0.88)', 'center', 'normal');
  }
  const btn = restartButtonRect();
  ctx.beginPath(); ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 27);
  ctx.fillStyle = '#ff9636'; ctx.fill();
  ctx.strokeStyle = '#ffe2ae'; ctx.lineWidth = 2.4; ctx.stroke();
  label(ctx, state.mode === 'victory' ? 'FLY AGAIN  (R)' : 'TRY AGAIN  (R)', width / 2, btn.y + 36, 21, '#2a1430', 'center');
  label(ctx, 'Esc — back to sortie select', width / 2, 642, 14, 'rgba(255,240,214,0.85)', 'center', 'normal');
}

function wrapTextCentred(ctx, text, cx, y, maxWidth, size, lineHeight) {
  ctx.font = `${size}px "Trebuchet MS", sans-serif`;
  ctx.fillStyle = 'rgba(255,240,214,0.95)'; ctx.textAlign = 'center';
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxWidth && line) {
      ctx.fillText(line, cx, yy); line = word; yy += lineHeight;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) ctx.fillText(line, cx, yy);
}
function drawStar(ctx, cx, cy, r, colour) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + i * Math.PI / 5;
    const radius = i % 2 === 0 ? r : r * 0.46;
    const x = cx + Math.cos(angle) * radius, y = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath(); ctx.fillStyle = colour; ctx.fill();
}
