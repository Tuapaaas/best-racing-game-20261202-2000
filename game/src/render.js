// Cinder Coast Grand Prix — render.js
// Everything the camera sees: the beach and the sea, the asphalt loop with
// its kerbs and checkered start line, the skid marks and sparks a drift
// leaves behind, and six cars told apart by silhouette as well as colour.
// The world is drawn in world coordinates under a camera that follows the
// player; the HUD lives in hud.js and stays off the road.

import { TRACK_WIDTH, TRACK_HALF, WORLD_WIDTH, WORLD_HEIGHT } from './track.js';
import { mulberry32 } from './rivals.js';

const SAND = '#e7d6a4';
const SAND_DARK = '#dcc98f';
const SEA = '#2a7f9e';
const SEA_DEEP = '#1f6f8f';
const ASPHALT = '#3d424d';
const ASPHALT_EDGE = '#f5f0dc';
const KERB_RED = '#d23b2e';
const KERB_WHITE = '#f5f0dc';

/** Scatter the beach decorations once, from a fixed seed: palms, tyre stacks and the grandstand. */
export function buildScenery(track, seed) {
  const random = mulberry32(seed);
  const palms = [];
  const tyres = [];
  for (let i = 0; i < 90; i += 1) {
    const x = 60 + random() * (WORLD_WIDTH - 120);
    const y = 60 + random() * (WORLD_HEIGHT - 120);
    // Keep decorations off the asphalt.
    let clear = true;
    for (let s = 0; s < track.points.length; s += 24) {
      const p = track.points[s];
      if (Math.hypot(p.x - x, p.y - y) < TRACK_HALF + 55) {
        clear = false;
        break;
      }
    }
    if (!clear) continue;
    if (y > 1520) continue; // the sea owns the far south
    if (random() < 0.55) palms.push({ x, y, lean: random() * 0.6 - 0.3, size: 0.8 + random() * 0.5 });
    else tyres.push({ x, y, r: 12 + random() * 6 });
  }
  const speckles = [];
  for (let i = 0; i < 500; i += 1) {
    speckles.push({ x: random() * WORLD_WIDTH, y: random() * WORLD_HEIGHT, r: 1 + random() * 2.2 });
  }
  return { palms, tyres, speckles };
}

/** The world behind the track: sand, speckles, the sea along the south edge. */
export function drawGround(ctx, camera, scenery) {
  ctx.fillStyle = SAND;
  ctx.fillRect(camera.x, camera.y, camera.w, camera.h);
  ctx.fillStyle = SAND_DARK;
  for (const s of scenery.speckles) {
    if (s.x < camera.x - 5 || s.x > camera.x + camera.w + 5 || s.y < camera.y - 5 || s.y > camera.y + camera.h + 5) continue;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // The sea: a deep band along the south shore with rolling wave lines.
  const seaTop = 1560;
  if (camera.y + camera.h > seaTop) {
    ctx.fillStyle = SEA;
    ctx.fillRect(camera.x, seaTop, camera.w, camera.y + camera.h - seaTop);
    ctx.fillStyle = SEA_DEEP;
    for (let i = 0; i < 3; i += 1) {
      const y = seaTop + 26 + i * 34;
      if (y < camera.y || y > camera.y + camera.h) continue;
      ctx.beginPath();
      for (let x = camera.x - 40; x <= camera.x + camera.w + 40; x += 20) {
        const wy = y + Math.sin((x + i * 130) * 0.012) * 5;
        if (x === camera.x - 40) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.stroke();
    }
    // The wet sand where the waves break.
    ctx.fillStyle = '#cbb37e';
    ctx.fillRect(camera.x, seaTop - 8, camera.w, 10);
  }
}

/** The asphalt loop, its edge lines, kerbs on the corners and the start line. */
export function drawTrack(ctx, track, camera) {
  const pts = track.points;
  const n = pts.length;
  // Kerbs first, under the asphalt edge: red/white blocks where the line turns.
  ctx.lineCap = 'butt';
  for (let i = 0; i < n; i += 3) {
    const p = pts[i];
    if (p.curvature < 0.045) continue;
    const red = Math.floor(i / 3) % 2 === 0;
    ctx.strokeStyle = red ? KERB_RED : KERB_WHITE;
    ctx.lineWidth = 14;
    ctx.beginPath();
    const a = pts[i];
    const b = pts[(i + 3) % n];
    ctx.moveTo(a.x + a.nx * (TRACK_HALF + 2), a.y + a.ny * (TRACK_HALF + 2));
    ctx.lineTo(b.x + b.nx * (TRACK_HALF + 2), b.y + b.ny * (TRACK_HALF + 2));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(a.x - a.nx * (TRACK_HALF + 2), a.y - a.ny * (TRACK_HALF + 2));
    ctx.lineTo(b.x - b.nx * (TRACK_HALF + 2), b.y - b.ny * (TRACK_HALF + 2));
    ctx.stroke();
  }
  // Asphalt.
  ctx.strokeStyle = ASPHALT;
  ctx.lineWidth = TRACK_WIDTH;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i <= n; i += 1) ctx.lineTo(pts[i % n].x, pts[i % n].y);
  ctx.stroke();
  // Edge lines.
  ctx.strokeStyle = ASPHALT_EDGE;
  ctx.lineWidth = 3;
  for (const side of [1, -1]) {
    ctx.beginPath();
    for (let i = 0; i <= n; i += 1) {
      const p = pts[i % n];
      const x = p.x + p.nx * side * (TRACK_HALF - 5);
      const y = p.y + p.ny * side * (TRACK_HALF - 5);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Centre dashes.
  ctx.strokeStyle = 'rgba(245,240,220,0.5)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i <= n; i += 1) ctx.lineTo(pts[i % n].x, pts[i % n].y);
  ctx.stroke();
  ctx.setLineDash([]);
  // The checkered start/finish line across the asphalt at sample 0.
  const s = pts[0];
  const rows = 2;
  const cols = 8;
  const cellW = TRACK_WIDTH / cols;
  const cellH = 12;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const across = -TRACK_HALF + c * cellW;
      const along = r * cellH - rows * cellH;
      const cx = s.x + s.nx * (across + cellW / 2) + s.tx * along;
      const cy = s.y + s.ny * (across + cellW / 2) + s.ty * along;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.atan2(s.ty, s.tx));
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.fillRect(-cellW / 2, -cellH / 2, cellW + 1, cellH + 1);
      ctx.restore();
    }
  }
}

/** Tyre stacks and palm trees, drawn over the sand. */
export function drawScenery(ctx, scenery) {
  for (const t of scenery.tyres) {
    ctx.fillStyle = '#22242a';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a3d47';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of scenery.palms) {
    ctx.strokeStyle = '#7a5a33';
    ctx.lineWidth = 5 * p.size;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.lean * 22, p.y - 30 * p.size);
    ctx.stroke();
    ctx.fillStyle = '#4e9a3d';
    for (let f = 0; f < 5; f += 1) {
      const a = (f / 5) * Math.PI * 2 + p.lean;
      ctx.beginPath();
      ctx.ellipse(p.x + p.lean * 22 + Math.cos(a) * 13 * p.size, p.y - 30 * p.size + Math.sin(a) * 9 * p.size, 15 * p.size, 5 * p.size, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The grandstand beside the start straight, north of the line.
  ctx.fillStyle = '#5b606b';
  ctx.fillRect(880, 1180, 320, 90);
  ctx.fillStyle = '#e8e2cc';
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 14; col += 1) {
      ctx.fillStyle = ['#d23b2e', '#facc15', '#22d3ee', '#a3e635'][(row + col) % 4];
      ctx.fillRect(892 + col * 22, 1192 + row * 20, 16, 14);
    }
  }
  ctx.fillStyle = '#2c2f36';
  ctx.fillRect(880, 1180, 320, 10);
}

/** The skid marks, smoke and sparks a race leaves on the road. */
export function drawMarks(ctx, marks, particles) {
  for (const m of marks) {
    ctx.strokeStyle = `rgba(20,18,16,${m.alpha})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }
  for (const p of particles) {
    if (p.kind === 'smoke') {
      ctx.fillStyle = `rgba(220,220,215,${p.alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(255,${140 + Math.floor(p.alpha * 80)},40,${p.alpha})`;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
  }
}

/** One car, drawn from above: shadow, body by silhouette, cockpit, number. */
export function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(2, 4, 24, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  const body = car.body;
  const len = body === 'long' ? 52 : body === 'dart' ? 44 : 48;
  const wid = body === 'wide' ? 30 : body === 'boxy' ? 28 : 26;
  const halfL = len / 2;
  const halfW = wid / 2;
  // Wheels.
  ctx.fillStyle = '#141414';
  const wheelX = halfL - 10;
  for (const [wx, wy] of [[wheelX, -halfW - 2], [wheelX, halfW - 2], [-wheelX, -halfW - 2], [-wheelX, halfW - 2]]) {
    ctx.fillRect(wx - 6, wy - 3, 12, 6);
  }
  // Body: a rounded nose, straight sides, a tail that says which car it is.
  ctx.fillStyle = car.color;
  ctx.beginPath();
  ctx.moveTo(halfL, 0);
  ctx.quadraticCurveTo(halfL - 4, -halfW, halfL - 16, -halfW);
  ctx.lineTo(-halfL + (body === 'boxy' ? 2 : 10), -halfW);
  if (body === 'boxy') ctx.lineTo(-halfL, -halfW + 4);
  ctx.lineTo(-halfL, halfW - (body === 'boxy' ? 4 : 0));
  ctx.lineTo(-halfL + (body === 'boxy' ? 2 : 10), halfW);
  ctx.lineTo(halfL - 16, halfW);
  ctx.quadraticCurveTo(halfL - 4, halfW, halfL, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Nose stripe in the accent colour.
  ctx.fillStyle = car.accent;
  ctx.fillRect(halfL - 18, -3, 14, 6);
  // Cockpit and roof: shape differs per silhouette.
  ctx.fillStyle = '#1d2733';
  if (body === 'sleek' || body === 'dart') {
    ctx.beginPath();
    ctx.ellipse(-2, 0, 11, halfW - 7, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (body === 'boxy') {
    ctx.fillRect(-14, -halfW + 5, 20, wid - 10);
  } else if (body === 'long') {
    ctx.beginPath();
    ctx.ellipse(-8, 0, 13, halfW - 8, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(-4, 0, 10, halfW - 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Spoiler for the racy silhouettes.
  if (body === 'sleek' || body === 'dart' || body === 'coupe') {
    ctx.fillStyle = car.accent;
    ctx.fillRect(-halfL - 2, -halfW + 1, 5, wid - 2);
  }
  // Race number on the roof.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.number), -4, 0);
  ctx.restore();
}

/** Speed lines at the screen edges when the player is flat out. */
export function drawSpeedLines(ctx, speed01, width, height, random) {
  if (speed01 < 0.62) return;
  const alpha = (speed01 - 0.62) * 0.9;
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 10; i += 1) {
    const edge = i % 2 === 0 ? 0 : width;
    const y = random() * height;
    const len = 40 + random() * 90;
    ctx.beginPath();
    ctx.moveTo(edge === 0 ? 8 : width - 8, y);
    ctx.lineTo(edge === 0 ? 8 + len : width - 8 - len, y);
    ctx.stroke();
  }
}
