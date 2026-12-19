// Sunset world renderer: a painter-sorted terrain mesh projected from a
// chase camera, plus runway, rings, harbour town, pines and turbines.
// One warm palette ties sky, sea and fields into a single dusk style.
import { terrainHeight, terrainColour, cellHash, clamp, lerp, LIGHTHOUSE, TURBINES, townBuildings, pineClusters } from './terrain.js';
import { RUNWAY } from './missions.js';
import { headingVector } from './flight-model.js';

const BUILDINGS = townBuildings();
const PINES = pineClusters();
const CLOUDS = Array.from({ length: 80 }, (_, i) => ({
  x: -3400 + cellHash(i, 501) * 6800,
  y: 640 + cellHash(i, 502) * 330,
  z: -3400 + cellHash(i, 503) * 6800,
  s: 130 + cellHash(i, 504) * 240,
}));

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function fogged(hex, depth) {
  const [r, g, b] = hexRgb(hex);
  const t = Math.round(clamp((depth - 900) / 3400, 0, 0.78) * 12) / 12;
  const fr = lerp(r, 238, t), fg = lerp(g, 150, t), fb = lerp(b, 112, t);
  return `rgb(${fr | 0},${fg | 0},${fb | 0})`;
}

export function makeCamera(plane, width, height) {
  const dir = headingVector(plane.headingDeg);
  const pitch = plane.pitchDeg * 0.5 * Math.PI / 180;
  const forward = {
    x: dir.x * Math.cos(pitch), y: Math.sin(pitch) - 0.17, z: dir.z * Math.cos(pitch),
  };
  const fl = Math.hypot(forward.x, forward.y, forward.z);
  forward.x /= fl; forward.y /= fl; forward.z /= fl;
  const right = { x: Math.cos(plane.headingDeg * Math.PI / 180), y: 0, z: -Math.sin(plane.headingDeg * Math.PI / 180) };
  const up = {
    x: forward.y * right.z - forward.z * right.y,
    y: forward.z * right.x - forward.x * right.z,
    z: forward.x * right.y - forward.y * right.x,
  };
  const cam = { x: plane.x - dir.x * 64, y: plane.y + 15, z: plane.z - dir.z * 64 };
  const focal = height * 0.92;
  function project(p) {
    const dx = p.x - cam.x, dy = p.y - cam.y, dz = p.z - cam.z;
    const cz = dx * forward.x + dy * forward.y + dz * forward.z;
    if (cz < 6) return null;
    const cx = dx * right.x + dy * right.y + dz * right.z;
    const cy = dx * up.x + dy * up.y + dz * up.z;
    return { x: width / 2 + cx / cz * focal, y: height / 2 - cy / cz * focal, depth: cz, scale: focal / cz };
  }
  return { cam, forward, right, up, project };
}

function polygon(ctx, points, fill) {
  if (points.some((p) => !p)) return false;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  return true;
}

function drawSky(ctx, width, height, plane, time) {
  // Banded dusk sky: flat poster colours, one style with the patchwork below.
  const bands = ['#241448', '#38205a', '#5b2a63', '#8a3a5e', '#c65a4e', '#e07a4e', '#f2a65a', '#f7c873'];
  bands.forEach((colour, i) => {
    ctx.fillStyle = colour;
    const y0 = Math.floor(height * Math.pow(i / bands.length, 1.25));
    const y1 = Math.floor(height * Math.pow((i + 1) / bands.length, 1.25));
    ctx.fillRect(0, y0, width, y1 - y0 + 1);
  });
  ctx.fillStyle = '#7a4a52'; ctx.fillRect(0, height * 0.82, width, height * 0.18);
  // Early stars in the violet band.
  ctx.fillStyle = 'rgba(255,240,210,0.8)';
  for (let i = 0; i < 48; i++) {
    const sx = cellHash(i, 900) * width;
    const sy = cellHash(i, 901) * height * 0.3;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 0.7 + i));
    ctx.globalAlpha = tw * (1 - sy / (height * 0.34));
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Sun low in the west-northwest; it slides across the canopy as you turn.
  let rel = ((330 - plane.headingDeg + 540) % 360) - 180;
  if (Math.abs(rel) < 95) {
    const sx = width / 2 + Math.tan(rel * Math.PI / 180) * height * 0.92;
    const sy = height * 0.5 + plane.pitchDeg * 4;
    for (const [radius, alpha] of [[300, 0.1], [210, 0.14], [140, 0.2], [88, 0.3]]) {
      ctx.beginPath(); ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,170,90,${alpha})`; ctx.fill();
    }
    ctx.beginPath(); ctx.arc(sx, sy, 42, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe9b0'; ctx.fill();
  }
}

function drawClouds(ctx, camera, time) {
  const sorted = CLOUDS.map((c) => ({ c, p: camera.project(c) }))
    .filter((o) => o.p && o.p.depth < 5200)
    .sort((a, b) => b.p.depth - a.p.depth);
  for (const { c, p } of sorted) {
    const w = c.s * p.scale, h = w * 0.24;
    if (w < 14) continue;
    ctx.fillStyle = 'rgba(255,183,140,0.34)';
    for (let i = 0; i < 5; i++) {
      const ox = (i - 2) * w * 0.24;
      const oy = Math.sin(i * 2.1 + c.x) * h * 0.25;
      ctx.beginPath();
      ctx.ellipse(p.x + ox + Math.sin(time * 0.05 + c.z) * 4, p.y + oy, w * (0.3 - Math.abs(i - 2) * 0.045), h * (0.75 - Math.abs(i - 2) * 0.13), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(120,70,110,0.22)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + h * 0.42, w * 0.52, h * 0.4, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawTerrain(ctx, camera, plane) {
  const step = 210, range = 2900;
  const baseX = Math.round(plane.x / step) * step;
  const baseZ = Math.round(plane.z / step) * step;
  const cells = [];
  for (let gx = -range; gx < range; gx += step) {
    for (let gz = -range; gz < range; gz += step) {
      const x = baseX + gx, z = baseZ + gz;
      const corners = [
        { x, y: terrainHeight(x, z), z },
        { x: x + step, y: terrainHeight(x + step, z), z },
        { x: x + step, y: terrainHeight(x + step, z + step), z: z + step },
        { x, y: terrainHeight(x, z + step), z: z + step },
      ];
      const projected = corners.map((c) => camera.project(c));
      if (projected.some((p) => !p)) continue;
      const depth = projected.reduce((sum, p) => sum + p.depth, 0) / 4;
      if (depth > 4600) continue;
      const midH = corners.reduce((sum, c) => sum + c.y, 0) / 4;
      cells.push({ projected, depth, wx: x, wz: z, colour: terrainColour(x + step / 2, z + step / 2, midH) });
    }
  }
  cells.sort((a, b) => b.depth - a.depth);
  for (const cell of cells) {
    polygon(ctx, cell.projected, fogged(cell.colour, cell.depth));
    // Sea glints catch the sunset in scattered cells.
    if (cell.colour === '#1d5f7a' && cellHash(cell.wx / 210, cell.wz / 210) > 0.72) {
      const cx = cell.projected.reduce((s, p) => s + p.x, 0) / 4;
      const cy = cell.projected.reduce((s, p) => s + p.y, 0) / 4;
      ctx.strokeStyle = 'rgba(255,190,110,0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - 16, cy); ctx.lineTo(cx + 16, cy); ctx.stroke();
    }
  }
}

function drawRunway(ctx, camera, time) {
  const hw = RUNWAY.halfWidth, hl = RUNWAY.halfLength, y = RUNWAY.elevation + 1.2;
  const farCorner = camera.project({ x: 0, y, z: hl });
  if (!farCorner || farCorner.depth > 5600) return;
  for (let z = -hl; z < hl; z += 92) {
    const seg = [
      { x: -hw, y, z }, { x: hw, y, z },
      { x: hw, y, z: z + 92 }, { x: -hw, y, z: z + 92 },
    ].map((pt) => camera.project(pt));
    if (seg.some((pt) => !pt)) continue;
    const segDepth = seg.reduce((sum, pt) => sum + pt.depth, 0) / 4;
    polygon(ctx, seg, fogged('#3d3a44', segDepth));
  }
  const at = (x, z) => camera.project({ x, y: y + 0.6, z });
  // Threshold piano keys and centreline dashes.
  ctx.fillStyle = 'rgba(255,246,224,0.95)';
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    polygon(ctx, [at(i * 8 - 2.4, -hl + 18), at(i * 8 + 2.4, -hl + 18),
      at(i * 8 + 2.4, -hl + 86), at(i * 8 - 2.4, -hl + 86)], 'rgba(255,246,224,0.95)');
    polygon(ctx, [at(i * 8 - 2.4, hl - 86), at(i * 8 + 2.4, hl - 86),
      at(i * 8 + 2.4, hl - 18), at(i * 8 - 2.4, hl - 18)], 'rgba(255,246,224,0.9)');
  }
  for (let z = -hl + 130; z < hl - 110; z += 92) {
    polygon(ctx, [at(-2, z), at(2, z), at(2, z + 44), at(-2, z + 44)], 'rgba(255,246,224,0.9)');
  }
  // Edge lights and a sequenced approach-light rabbit south of the threshold.
  for (let z = -hl; z <= hl; z += 92) {
    for (const side of [-1, 1]) {
      const p = at(side * (hw + 7), z);
      if (!p) continue;
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(90 / p.depth, 1.4, 4.5), 0, Math.PI * 2);
      ctx.fillStyle = '#ffd98a'; ctx.fill();
    }
  }
  for (let i = 1; i <= 9; i++) {
    const p = at(0, -hl - i * 72);
    if (!p) continue;
    const flash = (Math.floor(time * 2.4) % 9) === (9 - i);
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(150 / p.depth, 1.6, 6), 0, Math.PI * 2);
    ctx.fillStyle = flash ? '#ffffff' : 'rgba(255,220,150,0.75)'; ctx.fill();
  }
  // PAPI boxes beside the touchdown zone: two white, two red on glidepath.
  for (let i = 0; i < 4; i++) {
    const p = at(-hw - 26 - i * 13, -hl + 210);
    if (!p) continue;
    ctx.fillStyle = i < 2 ? '#fff6e0' : '#ff4a3d';
    const s = clamp(260 / p.depth, 2, 9);
    ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s * 0.72);
  }
}

function drawBuildingsAndTrees(ctx, camera) {
  const items = [];
  for (const b of BUILDINGS) items.push({ kind: 'building', ...b, base: terrainHeight(b.x, b.z) });
  for (const t of PINES) items.push({ kind: 'pine', ...t, base: t.h });
  const drawn = items.map((item) => ({ item, p: camera.project({ x: item.x, y: item.base, z: item.z }) }))
    .filter((o) => o.p && o.p.depth < 3400)
    .sort((a, b) => b.p.depth - a.p.depth);
  for (const { item, p } of drawn) {
    if (item.kind === 'pine') {
      const h = 34 * item.s * p.scale, w = 13 * item.s * p.scale;
      if (h < 3) continue;
      ctx.fillStyle = fogged('#2f5b38', p.depth);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - h); ctx.lineTo(p.x - w, p.y); ctx.lineTo(p.x + w, p.y);
      ctx.closePath(); ctx.fill();
    } else {
      const w = item.w * p.scale, h = item.h * p.scale;
      if (w < 3) continue;
      ctx.fillStyle = fogged(item.warm > 0.5 ? '#a97e5f' : '#8d6a58', p.depth);
      ctx.fillRect(p.x - w / 2, p.y - h, w, h);
      ctx.fillStyle = fogged('#5d4038', p.depth);
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.62, p.y - h); ctx.lineTo(p.x, p.y - h - w * 0.17);
      ctx.lineTo(p.x + w * 0.62, p.y - h); ctx.closePath(); ctx.fill();
      if (p.depth < 1500) { // lit windows come on at dusk
        ctx.fillStyle = 'rgba(255,214,130,0.95)';
        const cols = Math.max(1, Math.floor(w / 11)), rows = Math.max(1, Math.floor(h / 13));
        for (let cx = 0; cx < cols; cx++) for (let ry = 0; ry < rows; ry++) {
          if (cellHash(cx * 13 + (item.x | 0), ry * 7 + (item.z | 0)) > 0.45) {
            ctx.fillRect(p.x - w / 2 + 4 + cx * 11, p.y - h + 5 + ry * 13, 4, 5);
          }
        }
      }
    }
  }
}

function drawLandmarks(ctx, camera, time) {
  // Lighthouse with a slow rotating beam over the harbour mouth.
  const lhBase = terrainHeight(LIGHTHOUSE.x, LIGHTHOUSE.z);
  const base = camera.project({ x: LIGHTHOUSE.x, y: lhBase, z: LIGHTHOUSE.z });
  const top = camera.project({ x: LIGHTHOUSE.x, y: lhBase + 74, z: LIGHTHOUSE.z });
  if (base && top && base.depth < 4200) {
    const w = clamp(15 * base.scale, 3, 26);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#f3ead8' : '#c94f42';
      const y0 = lerp(base.y, top.y, i / 4), y1 = lerp(base.y, top.y, (i + 1) / 4);
      ctx.fillRect(base.x - w / 2, y1, w, y0 - y1);
    }
    const beamAngle = time * 0.45;
    const beamEnd = camera.project({
      x: LIGHTHOUSE.x + Math.sin(beamAngle) * 620, y: lhBase + 66,
      z: LIGHTHOUSE.z + Math.cos(beamAngle) * 620,
    });
    if (beamEnd) {
      ctx.strokeStyle = 'rgba(255,238,170,0.4)';
      ctx.lineWidth = clamp(9 * base.scale, 2, 12);
      ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(beamEnd.x, beamEnd.y); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(top.x, top.y, clamp(7 * base.scale, 2, 9), 0, Math.PI * 2);
    ctx.fillStyle = '#fff3c4'; ctx.fill();
  }
  for (const turbine of TURBINES) {
    const ground = terrainHeight(turbine.x, turbine.z);
    const foot = camera.project({ x: turbine.x, y: ground, z: turbine.z });
    const hub = camera.project({ x: turbine.x, y: ground + 88, z: turbine.z });
    if (!foot || !hub || foot.depth > 4200) continue;
    ctx.strokeStyle = fogged('#e8e2d4', foot.depth);
    ctx.lineWidth = clamp(4 * foot.scale, 1, 5);
    ctx.beginPath(); ctx.moveTo(foot.x, foot.y); ctx.lineTo(hub.x, hub.y); ctx.stroke();
    const blade = 42 * hub.scale;
    ctx.lineWidth = clamp(3 * foot.scale, 1, 4);
    for (let i = 0; i < 3; i++) {
      const a = time * 1.7 + i * Math.PI * 2 / 3 + turbine.x;
      ctx.beginPath(); ctx.moveTo(hub.x, hub.y);
      ctx.lineTo(hub.x + Math.cos(a) * blade, hub.y + Math.sin(a) * blade); ctx.stroke();
    }
  }
}

function ringFrame(ring, previous) {
  let nx = ring.x - previous.x, nz = ring.z - previous.z;
  const len = Math.hypot(nx, nz) || 1; nx /= len; nz /= len;
  return { side: { x: nz, z: -nx }, normal: { x: nx, z: nz } };
}

function drawRings(ctx, camera, state, time) {
  const { mission, ringIndex, plane } = state;
  const order = mission.rings.map((ring, index) => {
    const prev = index === 0 ? mission.start : mission.rings[index - 1];
    const centre = camera.project(ring);
    return { ring, index, prev, centre };
  }).filter((o) => o.centre && o.centre.depth < 5600)
    .sort((a, b) => b.centre.depth - a.centre.depth);

  for (const { ring, index, prev, centre } of order) {
    const { side } = ringFrame(ring, prev);
    const points = [];
    for (let i = 0; i <= 36; i++) {
      const a = i / 36 * Math.PI * 2;
      const p = camera.project({
        x: ring.x + side.x * Math.cos(a) * ring.radius,
        y: ring.y + Math.sin(a) * ring.radius,
        z: ring.z + side.z * Math.cos(a) * ring.radius,
      });
      points.push(p);
    }
    if (points.some((p) => !p)) continue;
    const active = index === ringIndex;
    const passed = index < ringIndex;
    const pulse = active ? 0.75 + 0.25 * Math.sin(time * 5) : 1;
    ctx.beginPath();
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = passed ? 'rgba(110,230,160,0.4)'
      : active ? `rgba(255,190,64,${pulse})` : 'rgba(96,220,220,0.55)';
    ctx.lineWidth = clamp((active ? 560 : 380) / centre.depth, 2, 13);
    ctx.shadowColor = active ? 'rgba(255,170,40,0.9)' : 'transparent';
    ctx.shadowBlur = active ? 18 : 0;
    ctx.stroke(); ctx.shadowBlur = 0;
    // Segment lights around the hoop so it reads as built, not drawn.
    for (let i = 0; i < 12; i++) {
      const p = points[i * 3];
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(120 / centre.depth, 1.4, 5), 0, Math.PI * 2);
      ctx.fillStyle = passed ? '#7fe8a8' : active ? '#ffe29a' : '#a8f0ee'; ctx.fill();
    }
    if (active && state.mode !== 'title') {
      // Light pillar to the ground plus a distance tag: the goal is unmissable.
      const foot = camera.project({ x: ring.x, y: terrainHeight(ring.x, ring.z), z: ring.z });
      if (foot) {
        ctx.strokeStyle = 'rgba(255,190,80,0.35)'; ctx.lineWidth = 3;
        ctx.setLineDash([8, 10]);
        ctx.beginPath(); ctx.moveTo(centre.x, centre.y); ctx.lineTo(foot.x, foot.y); ctx.stroke();
        ctx.setLineDash([]);
      }
      const dist = Math.round(Math.hypot(plane.x - ring.x, plane.z - ring.z));
      ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(20,12,30,0.72)';
      const label = `RING ${index + 1} · ${dist} m`;
      const w = ctx.measureText(label).width + 18;
      ctx.beginPath(); ctx.roundRect(centre.x - w / 2, centre.y - ring.radius * centre.scale - 38, w, 24, 7); ctx.fill();
      ctx.fillStyle = '#ffd98a'; ctx.fillText(label, centre.x, centre.y - ring.radius * centre.scale - 21);
    }
  }
}

function drawParticles(ctx, camera, particles) {
  for (const particle of particles) {
    const p = camera.project(particle);
    if (!p) continue;
    ctx.globalAlpha = clamp(particle.life, 0, 1) * 0.75;
    ctx.beginPath();
    ctx.arc(p.x, p.y, clamp(particle.size * p.scale, 1, 9), 0, Math.PI * 2);
    ctx.fillStyle = particle.colour; ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawWorld(ctx, width, height, state, time) {
  drawSky(ctx, width, height, state.plane, time);
  const camera = makeCamera(state.plane, width, height);
  drawClouds(ctx, camera, time);
  drawTerrain(ctx, camera, state.plane);
  drawRunway(ctx, camera, time);
  drawBuildingsAndTrees(ctx, camera);
  drawLandmarks(ctx, camera, time);
  drawRings(ctx, camera, state, time);
  drawParticles(ctx, camera, state.particles);
  const planeScreen = camera.project(state.plane);
  return planeScreen || { x: width / 2, y: height * 0.68, depth: 64, scale: 10 };
}
