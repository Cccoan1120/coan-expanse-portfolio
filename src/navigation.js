// Free navigation on an irregular, sloped floating island with a mountain trail.
import {
  EDGE_MARGIN,
  TRAIL_HALF_WIDTH,
  maxWalkRadiusAt,
  outlineRadius,
  terrainWalkable,
  trailInfo,
} from "./terrain.js";

export const WALK_RADIUS = 13.2 - EDGE_MARGIN;
export const PLAYER_RADIUS = 0.36;
export const SPAWN = [0, 7.6];
export const PORTAL_RADIUS = 1.65;
export const CAMERA_LIMITS = {
  minDistance: 21,
  maxDistance: 50,
  minPolar: Math.PI * 0.12,
  maxPolar: Math.PI * 0.43,
};

export function clampToIsland(p, margin = EDGE_MARGIN) {
  const d = Math.hypot(p[0], p[1]);
  if (d < 1e-6) return [0, 0];
  const limit = outlineRadius(Math.atan2(p[1], p[0])) - margin;
  return d > limit ? [(p[0] / d) * limit, (p[1] / d) * limit] : [p[0], p[1]];
}

export function isWalkable(p, obstacles = [], padding = PLAYER_RADIUS) {
  return (
    terrainWalkable(p[0], p[1]) &&
    obstacles.every((o) => Math.hypot(p[0] - o.x, p[1] - o.z) > o.r + padding)
  );
}

export function clearSegment(a, b, obstacles = []) {
  const distance = Math.hypot(b[0] - a[0], b[1] - a[1]),
    n = Math.max(1, Math.ceil(distance / 0.15));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (
      !isWalkable(
        [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
        obstacles,
      )
    )
      return false;
  }
  return true;
}

export function nearestWalkable(p, obstacles = []) {
  const clamped = clampToIsland(p);
  if (isWalkable(clamped, obstacles)) return clamped;
  for (let r = 0.2; r < 5.5; r += 0.2)
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2,
        q = clampToIsland([
          clamped[0] + Math.cos(a) * r,
          clamped[1] + Math.sin(a) * r,
        ]);
      if (isWalkable(q, obstacles)) return q;
    }
  return null;
}

export function findRoute(start, destination, obstacles = []) {
  const end = nearestWalkable(destination, obstacles);
  if (!end) return [];
  if (
    clearSegment(start, end, obstacles) &&
    Math.hypot(end[0] - start[0], end[1] - start[1]) < 4.5
  )
    return [end];
  const step = 0.42,
    toCell = (p) => [Math.round(p[0] / step), Math.round(p[1] / step)],
    fromCell = (p) => [p[0] * step, p[1] * step],
    key = (p) => `${p[0]},${p[1]}`;
  const startCell = toCell(start),
    endCell = toCell(end),
    endKey = key(endCell);
  const open = [{ p: startCell, g: 0, f: 0 }],
    best = new Map([[key(startCell), 0]]),
    previous = new Map(),
    closed = new Set();
  let found = null,
    tries = 0;
  while (open.length && tries++ < 12000) {
    open.sort((a, b) => a.f - b.f);
    const cur = open.shift(),
      ck = key(cur.p);
    if (closed.has(ck)) continue;
    closed.add(ck);
    if (
      ck === endKey ||
      (Math.hypot(cur.p[0] - endCell[0], cur.p[1] - endCell[1]) <= 1.2 &&
        clearSegment(fromCell(cur.p), end, obstacles))
    ) {
      found = cur.p;
      break;
    }
    const curWorld = fromCell(cur.p);
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        if (!dx && !dz) continue;
        const n = [cur.p[0] + dx, cur.p[1] + dz],
          nk = key(n);
        if (closed.has(nk)) continue;
        const nextWorld = fromCell(n);
        if (!clearSegment(curWorld, nextWorld, obstacles)) continue;
        // Prefer stepping along the mountain trail when climbing.
        const onTrail = trailInfo(nextWorld[0], nextWorld[1]).d < TRAIL_HALF_WIDTH + 0.35;
        const moveCost = Math.hypot(dx, dz) * (onTrail ? 0.72 : 1);
        const g = cur.g + moveCost;
        if (g >= (best.get(nk) ?? Infinity)) continue;
        best.set(nk, g);
        previous.set(nk, cur.p);
        open.push({
          p: n,
          g,
          f: g + Math.hypot(n[0] - endCell[0], n[1] - endCell[1]) * 0.72,
        });
      }
  }
  if (!found) {
    return clearSegment(start, end, obstacles) ? [end] : [];
  }
  const raw = [end];
  let cur = found;
  while (key(cur) !== key(startCell)) {
    raw.unshift(fromCell(cur));
    cur = previous.get(key(cur));
    if (!cur) return [];
  }
  raw.unshift(start);
  const smooth = [];
  let i = 0;
  while (i < raw.length - 1) {
    let j = Math.min(raw.length - 1, i + 6);
    while (j > i + 1 && !clearSegment(raw[i], raw[j], obstacles)) j--;
    smooth.push(raw[j]);
    i = j;
  }
  return smooth;
}

export function slideStep(position, delta, obstacles = []) {
  const end = clampToIsland([position[0] + delta[0], position[1] + delta[1]]);
  if (clearSegment(position, end, obstacles)) return end;
  const x = clampToIsland([position[0] + delta[0], position[1]]);
  if (clearSegment(position, x, obstacles)) return x;
  const z = clampToIsland([position[0], position[1] + delta[1]]);
  return clearSegment(position, z, obstacles) ? z : position;
}

export function portalAt(position, sites) {
  return sites.findIndex(
    (s) =>
      Math.hypot(position[0] - s.arrival[0], position[1] - s.arrival[1]) <
      PORTAL_RADIUS,
  );
}

export { maxWalkRadiusAt };
