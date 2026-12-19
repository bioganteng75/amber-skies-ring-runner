// The player's aircraft, drawn from directly astern: a cream-and-crimson
// low-wing tourer with a spinning prop blur ahead of the cowling, lit nav
// lights, a glinting canopy and control surfaces that answer the stick.
import { clamp } from './terrain.js';

export function drawAircraft(ctx, screen, plane, time, shake = 0) {
  const scale = clamp(screen.scale / 10, 0.62, 1.25);
  const x = screen.x + (shake ? Math.sin(time * 47) * shake : 0);
  const y = clamp(screen.y, 330, 585) + (shake ? Math.cos(time * 53) * shake * 0.7 : 0);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(plane.bankDeg * Math.PI / 180 * 0.92);
  ctx.scale(scale, scale * 0.66);
  // Pitch shows as the nose rising/falling against the horizon line.
  const noseLift = -plane.pitchDeg * 1.15;

  // Soft shadow blob of warm light under the airframe (sunset bounce).
  ctx.fillStyle = 'rgba(60,20,40,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 58, 150, 20, 0, 0, Math.PI * 2); ctx.fill();

  // Main wing: tapered, cream top with crimson tips and aileron split lines.
  const wing = ctx.createLinearGradient(-215, 0, 215, 0);
  wing.addColorStop(0, '#a8323e'); wing.addColorStop(0.14, '#f2dfba');
  wing.addColorStop(0.5, '#f8ecd0'); wing.addColorStop(0.86, '#f2dfba');
  wing.addColorStop(1, '#a8323e');
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-218, 16 + noseLift * 0.25);
  ctx.quadraticCurveTo(-120, -6 + noseLift * 0.4, -34, -2);
  ctx.lineTo(34, -2);
  ctx.quadraticCurveTo(120, -6 + noseLift * 0.4, 218, 16 + noseLift * 0.25);
  ctx.quadraticCurveTo(120, 26, 30, 24);
  ctx.lineTo(-30, 24);
  ctx.quadraticCurveTo(-120, 26, -218, 16 + noseLift * 0.25);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,40,40,0.45)'; ctx.lineWidth = 2; ctx.stroke();
  // Ailerons deflect with bank input so the pilot sees the command bite.
  const aileron = clamp(plane.bankDeg / 56, -1, 1) * 9;
  ctx.fillStyle = '#d9c49a';
  ctx.beginPath();
  ctx.moveTo(-205, 17); ctx.lineTo(-120, 23); ctx.lineTo(-120, 23 + aileron); ctx.lineTo(-205, 17 - aileron * 0.4);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(205, 17); ctx.lineTo(120, 23); ctx.lineTo(120, 23 - aileron); ctx.lineTo(205, 17 + aileron * 0.4);
  ctx.closePath(); ctx.fill();
  // Wing walk stripes and fuel caps.
  ctx.fillStyle = 'rgba(70,45,40,0.55)';
  ctx.fillRect(-86, 2, 34, 17); ctx.fillRect(52, 2, 34, 17);
  ctx.beginPath(); ctx.arc(-132, 10, 6, 0, Math.PI * 2); ctx.arc(132, 10, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#8a6a4a'; ctx.fill();

  // Navigation lights: red port, green starboard, white tail strobe.
  const strobe = (time % 1.15) < 0.07;
  navLight(ctx, -218, 15, '#ff3b30');
  navLight(ctx, 218, 15, '#2fe673');
  if (strobe) navLight(ctx, 0, 74, '#ffffff');

  // Fuselage spine running away from the viewer toward the cowling.
  const body = ctx.createLinearGradient(0, -78, 0, 78);
  body.addColorStop(0, '#f8ecd0'); body.addColorStop(0.55, '#eed9ae'); body.addColorStop(1, '#c9a877');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-25, 66);
  ctx.quadraticCurveTo(-34, 6, -21, -44 + noseLift);
  ctx.quadraticCurveTo(-12, -72 + noseLift, 0, -74 + noseLift);
  ctx.quadraticCurveTo(12, -72 + noseLift, 21, -44 + noseLift);
  ctx.quadraticCurveTo(34, 6, 25, 66);
  ctx.quadraticCurveTo(0, 78, -25, 66);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,40,40,0.4)'; ctx.stroke();
  // Crimson cheatline along the spine.
  ctx.fillStyle = '#b03a44';
  ctx.beginPath();
  ctx.moveTo(-7, 68); ctx.quadraticCurveTo(-11, 0, -6, -52 + noseLift);
  ctx.lineTo(6, -52 + noseLift); ctx.quadraticCurveTo(11, 0, 7, 68);
  ctx.quadraticCurveTo(0, 74, -7, 68); ctx.closePath(); ctx.fill();

  // Canopy with a sunset glint and the pilot's helmet silhouette inside.
  const canopy = ctx.createLinearGradient(-18, -60, 18, -6);
  canopy.addColorStop(0, '#ffe2ae'); canopy.addColorStop(0.35, '#7fb6c9');
  canopy.addColorStop(0.75, '#2c4a66'); canopy.addColorStop(1, '#1c2f47');
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.moveTo(-17, -4);
  ctx.quadraticCurveTo(-19, -44 + noseLift, 0, -50 + noseLift);
  ctx.quadraticCurveTo(19, -44 + noseLift, 17, -4);
  ctx.quadraticCurveTo(0, 4, -17, -4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(38,28,36,0.9)';
  ctx.beginPath(); ctx.arc(0, -24 + noseLift * 0.8, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f4e3c0';
  ctx.beginPath(); ctx.arc(0, -27 + noseLift * 0.8, 9.5, Math.PI, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-11, -42 + noseLift); ctx.quadraticCurveTo(-4, -48 + noseLift, 6, -46 + noseLift); ctx.stroke();

  // Cowling and spinning propeller blur ahead of the nose.
  ctx.fillStyle = '#a8323e';
  ctx.beginPath(); ctx.ellipse(0, -66 + noseLift, 17, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(0, -72 + noseLift);
  ctx.rotate(time * (14 + plane.throttle * 46));
  ctx.fillStyle = 'rgba(240,230,210,0.20)';
  ctx.beginPath(); ctx.ellipse(0, 0, 66, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 0, 9, 66, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(60,40,40,0.5)';
  ctx.beginPath(); ctx.ellipse(0, 0, 58, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, -72 + noseLift, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#e8d9b8'; ctx.fill();

  // Tailplane and fin, closest to the camera, with registration stripes.
  ctx.fillStyle = '#f2dfba';
  ctx.beginPath();
  ctx.moveTo(-92, 62); ctx.quadraticCurveTo(-40, 50, 0, 52);
  ctx.quadraticCurveTo(40, 50, 92, 62); ctx.quadraticCurveTo(40, 74, 0, 73);
  ctx.quadraticCurveTo(-40, 74, -92, 62); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,40,40,0.45)'; ctx.stroke();
  ctx.fillStyle = '#a8323e';
  ctx.beginPath();
  ctx.moveTo(-4, 70); ctx.quadraticCurveTo(-7, 26, 0, 8);
  ctx.quadraticCurveTo(10, 24, 12, 70); ctx.quadraticCurveTo(4, 76, -4, 70);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffe9c4';
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
  ctx.save(); ctx.translate(3, 52); ctx.rotate(Math.PI / 2); ctx.fillText('AMBR', 0, 4); ctx.restore();

  // Exhaust shimmer and boost flame.
  if (plane.boost) {
    const flame = ctx.createRadialGradient(0, 84, 2, 0, 84, 46);
    flame.addColorStop(0, 'rgba(255,240,190,0.95)');
    flame.addColorStop(0.4, 'rgba(255,150,60,0.75)');
    flame.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath(); ctx.ellipse(0, 92, 17, 34 + Math.sin(time * 40) * 6, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function navLight(ctx, x, y, colour) {
  const glow = ctx.createRadialGradient(x, y, 1, x, y, 26);
  glow.addColorStop(0, colour); glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff'; ctx.fill();
}
