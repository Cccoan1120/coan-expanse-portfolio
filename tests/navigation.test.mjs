import { test } from "node:test";
import assert from "node:assert/strict";
import { categories, themes, profile } from "../src/content.js";
import {
  SPAWN,
  findRoute,
  clearSegment,
  isWalkable,
  slideStep,
  portalAt,
  clampToIsland,
  CAMERA_LIMITS,
  maxWalkRadiusAt,
} from "../src/navigation.js";
import { buildObstacleMap } from "../src/island.js";
import { PEAK, TRAIL, groundHeight, slopeAt, trailInfo } from "../src/terrain.js";

const { obstacles } = buildObstacleMap();

test("All camps (including summit via mountain trail) can be reached from spawn and each other without crossing obstacles", () => {
  const starts = [SPAWN, ...categories.map((c) => c.arrival)];
  for (const start of starts)
    for (const c of categories) {
      const path = findRoute(start, c.arrival, obstacles);
      assert.ok(path.length, `${start} -> ${c.id}`);
      let previous = start;
      for (const p of path) {
        assert.ok(
          clearSegment(previous, p, obstacles),
          `Blocked segment toward ${c.id}`,
        );
        assert.ok(Math.hypot(...p) <= maxWalkRadiusAt(p[0], p[1]) + 0.05);
        previous = p;
      }
      assert.equal(portalAt(path.at(-1), categories), categories.indexOf(c));
    }
});

test("Climbing from meadow to the summit climbs in elevation and follows the mountain trail", () => {
  const summitCamp = categories[2];
  const path = findRoute(SPAWN, summitCamp.arrival, obstacles);
  assert.ok(path.length > 3);
  const startY = groundHeight(...SPAWN);
  const endY = groundHeight(...path.at(-1));
  assert.ok(endY - startY > 3.5, `Expected summit climb > 3.5, got ${(endY - startY).toFixed(2)}`);
  const onTrailCount = path.filter((p) => trailInfo(p[0], p[1]).d < 1.1).length;
  assert.ok(onTrailCount >= 3, `Expected route to use the mountain trail, got ${onTrailCount} trail points`);
});

test("Steep flanks of the mountain and western cliff cannot be walked through", () => {
  // Check that at least some flanks around the peak exceed MAX_SLOPE and are unwalkable.
  let blockedFlank = 0;
  for (let a = 0; a < Math.PI * 2; a += 0.25) {
    const x = PEAK.x + Math.cos(a) * 3.4;
    const z = PEAK.z + Math.sin(a) * 3.4;
    if (trailInfo(x, z).d > 1.2 && slopeAt(x, z) > 0.78) {
      assert.equal(isWalkable([x, z], obstacles), false);
      blockedFlank++;
    }
  }
  assert.ok(blockedFlank > 0, "Expected steep mountain flanks to block direct climbing");
  // Entire spiral trail stays walkable end to end.
  for (const p of TRAIL) {
    assert.ok(slopeAt(p.x, p.z) <= 0.78);
  }
});

test("Repeated manual movement cannot leave irregular coastline or enter obstacles", () => {
  for (let a = 0; a < Math.PI * 2; a += 0.3) {
    let position = SPAWN;
    for (let i = 0; i < 400; i++) {
      position = slideStep(
        position,
        [Math.cos(a) * 0.1, Math.sin(a) * 0.1],
        obstacles,
      );
      assert.ok(isWalkable(position, obstacles));
      assert.ok(Math.hypot(...position) <= maxWalkRadiusAt(position[0], position[1]) + 0.05);
    }
  }
  const clamped = clampToIsland([100, 100]);
  assert.ok(
    Math.abs(Math.hypot(...clamped) - maxWalkRadiusAt(clamped[0], clamped[1])) < 0.001,
  );
});

test("Empty space does not trigger content, arrivals trigger the matching category", () => {
  assert.equal(portalAt(SPAWN, categories), -1);
  categories.forEach((c, i) =>
    assert.equal(portalAt(c.arrival, categories), i),
  );
});

test("A click inside a landmark resolves to accessible nearby ground", () => {
  for (const c of categories) {
    const path = findRoute(SPAWN, c.position, obstacles);
    assert.ok(path.length);
    assert.ok(isWalkable(path.at(-1), obstacles));
  }
});

test("Configured modules and all three time-of-day themes are available", () => {
  assert.ok([3, 4].includes(categories.length));
  assert.equal(new Set(categories.map((c) => c.id)).size, categories.length);
  assert.deepEqual(Object.keys(themes), ["dawn", "dusk", "night"]);
  assert.ok(profile.name && profile.title);
  assert.ok(CAMERA_LIMITS.minDistance < CAMERA_LIMITS.maxDistance);
});
