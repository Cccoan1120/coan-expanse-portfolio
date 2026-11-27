// Terrain for the Curious Isle: a floating island above a sea of clouds.
// Pure math (no three.js) so navigation tests and the renderer share one
// authoritative height field.
export const TAU = Math.PI * 2;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

// Asymmetric leaf/heart diorama silhouette with south & north-east capes and a SE cove,
// keeping the entire northern mountain trail safely inside walkable boundaries [12.0, 14.45].
export function outlineRadius(angle) {
  const southCape = 0.65 * Math.exp(-Math.pow(Math.sin((angle - 1.48) * 0.5), 2) * 14);
  const eastCape = 0.72 * Math.exp(-Math.pow(Math.sin((angle - 0.1) * 0.5), 2) * 16);
  const northHeadland = 0.82 * Math.exp(-Math.pow(Math.sin((angle + 1.32) * 0.5), 2) * 12);
  const seCove = -0.88 * Math.exp(-Math.pow(Math.sin((angle - 0.78) * 0.5), 2) * 18);
  const base =
    13.05 +
    0.45 * Math.sin(3 * angle + 0.6) +
    0.32 * Math.sin(5 * angle + 1.7) +
    0.18 * Math.sin(7 * angle + 0.4);
  return Math.max(11.95, Math.min(14.45, base + southCape + eastCape + northHeadland + seCove));
}
export const MAX_RADIUS = 14.6;
export const EDGE_MARGIN = 1.6;
export const MAX_SLOPE = 0.78;

// Landforms. North is -z (behind the island from the default camera).
export const PEAK = { x: 1.0, z: -7.4, top: 4.8, flat: 2.15, base: 5.2 };
export const PLATEAU = { x: -0.6, z: -0.5, r: 2.6, height: 0.72 };
export const POOL = { x: 8.6, z: -2.4, r: 1.05 };
export const CLIFF = { x: -9.4, z: -2.6, r: 2.1 };

// A spiral trail climbs from the meadow east of the peak up to the summit.
const TRAIL_START_ANGLE = 1.12,
  TRAIL_TURNS = 1.08,
  TRAIL_OUTER = 5.4,
  TRAIL_INNER = 1.55,
  TRAIL_SAMPLES = 180;
export const TRAIL_HALF_WIDTH = 0.62;
const TRAIL_BLEND = 1.2;

function baseHeight(x, z) {
  const r = Math.hypot(x, z),
    u = Math.min(1.05, r / outlineRadius(Math.atan2(z, x)));
  let y = 0.32 + 0.96 * (1 - u * u * u);
  y +=
    0.15 * Math.sin(x * 0.55 + 0.4) * Math.cos(z * 0.48) +
    0.06 * Math.sin(x * 1.3 + z * 0.9);
  const dpl = Math.hypot(x - PLATEAU.x, z - PLATEAU.z);
  y += PLATEAU.height * (1 - smoothstep(PLATEAU.r, PLATEAU.r + 1.6, dpl));
  const dx = x - PEAK.x,
    dz = z - PEAK.z,
    dp = Math.hypot(dx, dz);
  const mountain = 1 - smoothstep(PEAK.flat, PEAK.base, dp);
  // 3 subtle geological alpine ledges + gentle ridge modulation away from the spiral trail.
  const ridges =
    0.24 * Math.sin(Math.atan2(dz, dx) * 5 + 0.7) * mountain * (1 - mountain) * 4;
  const stepWave = Math.sin(mountain * Math.PI * 6) * 0.11 * mountain * (1 - mountain);
  y += PEAK.top * mountain + ridges + stepWave;
  const dpo = Math.hypot(x - POOL.x, z - POOL.z);
  y -= 0.28 * (1 - smoothstep(POOL.r * 0.6, POOL.r + 0.5, dpo));
  return y;
}

function buildTrail() {
  const points = [];
  for (let i = 0; i <= TRAIL_SAMPLES; i++) {
    const s = i / TRAIL_SAMPLES,
      a = TRAIL_START_ANGLE - s * TRAIL_TURNS * TAU,
      r = TRAIL_OUTER - s * (TRAIL_OUTER - TRAIL_INNER),
      x = PEAK.x + Math.cos(a) * r,
      z = PEAK.z + Math.sin(a) * r;
    points.push({ x, z, s });
  }
  const y0 = baseHeight(points[0].x, points[0].z),
    y1 = baseHeight(points.at(-1).x, points.at(-1).z);
  for (const p of points)
    p.y = y0 + (y1 - y0) * (p.s * 0.85 + smoothstep(0, 1, p.s) * 0.15);
  return points;
}
export const TRAIL = buildTrail();
const trailBox = { r: TRAIL_OUTER + TRAIL_BLEND + 0.4 };

// Nearest point on the trail polyline: distance and interpolated trail height.
export function trailInfo(x, z) {
  if (Math.hypot(x - PEAK.x, z - PEAK.z) > trailBox.r)
    return { d: Infinity, y: 0, s: 0 };
  let best = Infinity,
    by = 0,
    bs = 0;
  for (let i = 0; i < TRAIL.length - 1; i++) {
    const a = TRAIL[i],
      b = TRAIL[i + 1],
      ex = b.x - a.x,
      ez = b.z - a.z,
      len2 = ex * ex + ez * ez,
      t = clamp01(((x - a.x) * ex + (z - a.z) * ez) / len2),
      px = a.x + ex * t,
      pz = a.z + ez * t,
      d = Math.hypot(x - px, z - pz);
    if (d < best) {
      best = d;
      by = a.y + (b.y - a.y) * t;
      bs = a.s + (b.s - a.s) * t;
    }
  }
  return { d: best, y: by, s: bs };
}

export function rawGroundHeight(x, z) {
  const base = baseHeight(x, z),
    trail = trailInfo(x, z);
  if (trail.d >= TRAIL_BLEND) return base;
  const w = 1 - smoothstep(TRAIL_HALF_WIDTH, TRAIL_BLEND, trail.d);
  return base + (trail.y + 0.04 - base) * w;
}

// Cached grid: heights plus walkability, shared by rendering and navigation.
const CELL = 0.1,
  HALF = 16,
  N = Math.round((HALF * 2) / CELL) + 1;
let heights = null,
  walkable = null;
function ensureGrid() {
  if (heights) return;
  heights = new Float32Array(N * N);
  walkable = new Uint8Array(N * N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++)
      heights[j * N + i] = rawGroundHeight(-HALF + i * CELL, -HALF + j * CELL);
  for (let j = 1; j < N - 1; j++)
    for (let i = 1; i < N - 1; i++) {
      const x = -HALF + i * CELL,
        z = -HALF + j * CELL,
        r = Math.hypot(x, z);
      if (r > outlineRadius(Math.atan2(z, x)) - EDGE_MARGIN) continue;
      if (Math.hypot(x - POOL.x, z - POOL.z) < POOL.r + 0.25) continue;
      if (Math.hypot(x - CLIFF.x, z - CLIFF.z) < CLIFF.r) continue;
      const gx = (heights[j * N + i + 1] - heights[j * N + i - 1]) / (2 * CELL),
        gz = (heights[(j + 1) * N + i] - heights[(j - 1) * N + i]) / (2 * CELL);
      if (Math.hypot(gx, gz) > MAX_SLOPE) continue;
      walkable[j * N + i] = 1;
    }
}

export function groundHeight(x, z) {
  ensureGrid();
  const fx = (x + HALF) / CELL,
    fz = (z + HALF) / CELL;
  if (fx < 0 || fz < 0 || fx >= N - 1 || fz >= N - 1) return rawGroundHeight(x, z);
  const i = Math.floor(fx),
    j = Math.floor(fz),
    tx = fx - i,
    tz = fz - j,
    a = heights[j * N + i],
    b = heights[j * N + i + 1],
    c = heights[(j + 1) * N + i],
    d = heights[(j + 1) * N + i + 1];
  return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
}

export function terrainWalkable(x, z) {
  ensureGrid();
  const i = Math.round((x + HALF) / CELL),
    j = Math.round((z + HALF) / CELL);
  if (i < 0 || j < 0 || i >= N || j >= N) return false;
  return walkable[j * N + i] === 1;
}

export function slopeAt(x, z) {
  const e = 0.12;
  return Math.hypot(
    (groundHeight(x + e, z) - groundHeight(x - e, z)) / (2 * e),
    (groundHeight(x, z + e) - groundHeight(x, z - e)) / (2 * e),
  );
}

// 0..1 how "mountain" a point is; used for vegetation and colouring.
export function mountainWeight(x, z) {
  return 1 - smoothstep(PEAK.flat, PEAK.base + 0.6, Math.hypot(x - PEAK.x, z - PEAK.z));
}

export function maxWalkRadiusAt(x, z) {
  return outlineRadius(Math.atan2(z, x)) - EDGE_MARGIN;
}

export const SUMMIT = { x: PEAK.x, z: PEAK.z };
