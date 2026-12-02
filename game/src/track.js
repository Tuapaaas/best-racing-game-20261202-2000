// Cinder Coast Grand Prix — track.js
// The coastal loop: its shape, the racing line, the checkpoints and the
// off-track test. Everything here is computed from one closed Catmull-Rom
// spline through sixteen control points, so the track has one memorable
// shape: a long start straight along the beach, a tight hairpin at the east
// end, a chicane across the north side and a sweeping west curve home.

export const TRACK_WIDTH = 140;
export const TRACK_HALF = TRACK_WIDTH / 2;
export const WORLD_WIDTH = 2600;
export const WORLD_HEIGHT = 1800;
export const TOTAL_LAPS = 3;

// The loop's control points (world pixels, y grows downward). The start
// straight runs along the bottom, beside the sea; the hairpin bites at the
// far east end; the chicane kinks across the north side.
const CONTROL_POINTS = [
  [420, 1400], [950, 1410], [1500, 1400], [2020, 1380],
  [2320, 1260], [2400, 1010], [2260, 800], [2020, 700],
  [1860, 860], [1700, 640], [1400, 540], [1000, 520],
  [660, 600], [400, 820], [300, 1100], [330, 1300],
];

const SAMPLES_PER_SEGMENT = 48;
const START_ANCHOR = { x: 650, y: 1405 };

/** One Catmull-Rom sample between p1 and p2, with p0 and p3 as neighbours. */
function catmullRomPoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    y: 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  };
}

/** Wrap an index into the sample ring. */
function wrap(track, i) {
  const n = track.points.length;
  return ((i % n) + n) % n;
}

/**
 * Build the track: sample the spline, rotate the ring so sample 0 is the
 * start/finish line on the beach straight, then measure tangents, normals,
 * curvature and the distance along the loop of every sample.
 */
export function buildTrack() {
  const count = CONTROL_POINTS.length;
  const raw = [];
  for (let i = 0; i < count; i += 1) {
    const p0 = CONTROL_POINTS[(i - 1 + count) % count];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % count];
    const p3 = CONTROL_POINTS[(i + 2) % count];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      raw.push(catmullRomPoint(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  // Rotate so the start line sits on the beach straight.
  let startIndex = 0;
  let best = Infinity;
  for (let i = 0; i < raw.length; i += 1) {
    const d = (raw[i].x - START_ANCHOR.x) ** 2 + (raw[i].y - START_ANCHOR.y) ** 2;
    if (d < best) {
      best = d;
      startIndex = i;
    }
  }
  const points = [];
  for (let i = 0; i < raw.length; i += 1) {
    const p = raw[(startIndex + i) % raw.length];
    points.push({ x: p.x, y: p.y, tx: 0, ty: 0, nx: 0, ny: 0, curvature: 0, along: 0 });
  }
  const track = { points, width: TRACK_WIDTH, length: 0, hairpinIndex: 0 };
  const n = points.length;
  let length = 0;
  let maxCurvature = 0;
  for (let i = 0; i < n; i += 1) {
    const prev = points[(i - 1 + n) % n];
    const cur = points[i];
    const next = points[(i + 1) % n];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    cur.tx = dx / len;
    cur.ty = dy / len;
    cur.nx = -cur.ty;
    cur.ny = cur.tx;
    cur.along = length;
    const ahead = points[(i + 4) % n];
    const angleNow = Math.atan2(cur.ty, cur.tx);
    const angleAhead = Math.atan2(ahead.y - cur.y, ahead.x - cur.x);
    let turn = angleAhead - angleNow;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    cur.curvature = Math.abs(turn);
    if (cur.curvature > maxCurvature) {
      maxCurvature = cur.curvature;
      track.hairpinIndex = i;
    }
    length += Math.hypot(next.x - cur.x, next.y - cur.y);
  }
  track.length = length;
  return track;
}

/** The sample nearest (x, y), searched in a window around a hint index. */
export function nearestSample(track, x, y, hint, window = 16) {
  const n = track.points.length;
  let bestIndex = hint;
  let bestDist = Infinity;
  for (let k = -window; k <= window; k += 1) {
    const i = wrap(track, hint + k);
    const p = track.points[i];
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bestDist) {
      bestDist = d;
      bestIndex = i;
    }
  }
  return { index: bestIndex, distance: Math.sqrt(bestDist) };
}

/** A point on the centreline at a distance along the loop, with its tangent. */
export function pointAlong(track, distance) {
  const n = track.points.length;
  let d = ((distance % track.length) + track.length) % track.length;
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (track.points[mid].along <= d) lo = mid;
    else hi = mid - 1;
  }
  const a = track.points[lo];
  const b = track.points[(lo + 1) % n];
  const span = (b.along - a.along + track.length) % track.length || 1;
  const t = Math.min(1, Math.max(0, (d - a.along) / span));
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    tx: a.tx,
    ty: a.ty,
    nx: a.nx,
    ny: a.ny,
    index: lo,
  };
}

/** How far along the loop a sample index sits. */
export function alongOf(track, index) {
  return track.points[wrap(track, index)].along;
}

/**
 * Advance a car's progress: given its last nearest sample, find the new one
 * and return how far along the loop it moved (negative when it went back).
 * The step is clamped to a few samples: a car covers at most about one
 * sample per 1/60 s step at full speed, so a bigger jump can only mean the
 * search found the wrong arm of the loop where it folds close on itself
 * (the chicane, the hairpin) — and an unclamped jump would cross lap lines
 * the car never drove over. The search window keeps a car that spun off
 * from jumping across the map.
 */
export function advanceProgress(track, hint, x, y) {
  const found = nearestSample(track, x, y, hint);
  const n = track.points.length;
  let step = found.index - hint;
  if (step > n / 2) step -= n;
  if (step < -n / 2) step += n;
  step = Math.max(-4, Math.min(4, step));
  return { index: wrap(track, hint + step), distance: found.distance, delta: step * (track.length / n) };
}

/** True when (x, y) is off the asphalt, given its distance to the centreline. */
export function isOffTrack(distanceToCentre) {
  return distanceToCentre > TRACK_HALF - 6;
}

/** The grid slots: two columns, staggered rows behind the start line. */
export function gridSlot(track, slot) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  const back = 55 + row * 62;
  const base = pointAlong(track, -back);
  return {
    x: base.x + base.nx * side * 34,
    y: base.y + base.ny * side * 34,
    angle: Math.atan2(base.ty, base.tx),
  };
}
