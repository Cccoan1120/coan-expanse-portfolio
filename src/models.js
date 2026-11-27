import * as T from "three";

const materials = new Map();
export function mat(color, options = {}) {
  const key = JSON.stringify([color, options]);
  if (!materials.has(key))
    materials.set(
      key,
      new T.MeshStandardMaterial({ color, roughness: 0.86, ...options }),
    );
  return materials.get(key);
}

const sphere = new T.SphereGeometry(1, 14, 10),
  box = new T.BoxGeometry(1, 1, 1),
  cylinder = new T.CylinderGeometry(1, 1, 1, 10),
  ico = new T.IcosahedronGeometry(1, 0);

export function mesh(g, geo, color, p = [0, 0, 0], s = [1, 1, 1]) {
  const m = new T.Mesh(geo, color?.isMaterial ? color : mat(color));
  m.position.set(...p);
  m.scale.set(...s);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
export const ball = (g, c, p, s) => mesh(g, sphere, c, p, s);
export const block = (g, c, p, s) => mesh(g, box, c, p, s);
export const cyl = (g, c, p, s) => mesh(g, cylinder, c, p, s);
export const rock = (g, c, p, s) => mesh(g, ico, c, p, s);
export function capsule(g, c, p, s) {
  return mesh(g, new T.CapsuleGeometry(0.5, 1, 5, 10), c, p, s);
}
export function rod(g, c, a, b, r = 0.045) {
  const A = new T.Vector3(...a),
    B = new T.Vector3(...b),
    m = cyl(g, c, A.clone().add(B).multiplyScalar(0.5).toArray(), [
      r,
      A.distanceTo(B),
      r,
    ]);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.sub(A).normalize());
  return m;
}
export function torus(g, c, p, r = 0.4, tube = 0.04) {
  return mesh(g, new T.TorusGeometry(r, tube, 8, 32), c, p);
}
export function group(parent, p = [0, 0, 0]) {
  const g = new T.Group();
  g.position.set(...p);
  parent?.add(g);
  return g;
}

export { makeHiker, animateHiker } from "./avatar.js";

export function pine(g, x, y, z, s = 1, leafMat, trunkMat) {
  const t = group(g, [x, y, z]);
  rod(t, trunkMat, [0, 0, 0], [0, 2.75 * s, 0], 0.095 * s);
  for (let i = 0; i < 4; i++) {
    const m = mesh(
      t,
      new T.ConeGeometry(1, 1, 7),
      leafMat,
      [0, (1.05 + i * 0.54) * s, 0],
      [(0.78 - i * 0.13) * s, 1.32 * s, (0.78 - i * 0.13) * s],
    );
    m.rotation.y = i * 0.9;
  }
  return t;
}

export function roundTree(g, x, y, z, s = 1, leafMats, trunkMat) {
  const t = group(g, [x, y, z]);
  rod(t, trunkMat, [0, 0, 0], [0, 2.05 * s, 0], 0.13 * s);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.35;
    rod(
      t,
      trunkMat,
      [0, 0.95 * s, 0],
      [Math.cos(a) * 0.52 * s, 1.9 * s, Math.sin(a) * 0.52 * s],
      0.08 * s,
    );
    ball(
      t,
      leafMats[i % leafMats.length],
      [Math.cos(a) * 0.4 * s, (2.0 + i * 0.16) * s, Math.sin(a) * 0.4 * s],
      [0.76 * s, 0.78 * s, 0.72 * s],
    );
  }
  return t;
}

export function cloudCluster(g, cloudMat, scale = 1, seed = 0) {
  const c = group(g);
  const puffs = [
    [0, 0, 0, 1.35, 0.72, 1.05],
    [-1.05, -0.1, 0.2, 0.95, 0.58, 0.85],
    [1.08, -0.08, -0.15, 1.02, 0.62, 0.9],
    [0.35, 0.28, 0.25, 0.82, 0.55, 0.78],
    [-0.45, 0.22, -0.3, 0.75, 0.48, 0.72],
  ];
  puffs.forEach(([x, y, z, sx, sy, sz], i) => {
    const jitter = Math.sin(seed * 3.1 + i * 1.7) * 0.12;
    const m = ball(
      c,
      cloudMat,
      [x * scale, (y + jitter) * scale, z * scale],
      [sx * scale, sy * scale, sz * scale],
    );
    m.castShadow = false;
    m.receiveShadow = false;
  });
  return c;
}

export function trailPost(g, x, y, z, lanternMat, trunkMat) {
  const p = group(g, [x, y, z]);
  rod(p, trunkMat, [0, 0, 0], [0, 0.62, 0], 0.036);
  rod(p, trunkMat, [0, 0.56, 0], [0.16, 0.58, 0], 0.02);
  const bulb = cyl(p, lanternMat, [0.15, 0.48, 0], [0.06, 0.11, 0.06]);
  bulb.castShadow = false;
  cyl(p, "#554b45", [0.15, 0.55, 0], [0.085, 0.03, 0.085]);
  return p;
}

export function climbingCliff(g, x, y, z, cliffMat) {
  const c = group(g, [x, y, z]);
  c.rotation.y = 0.35;
  const slabs = [
    [[0, 1.5, 0], [1.65, 2.25, 1.35], [0.08, 0.2, -0.12]],
    [[-0.65, 0.95, 0.75], [1.15, 1.55, 1.05], [-0.1, 0.5, 0.14]],
    [[0.45, 0.8, -0.85], [1.25, 1.35, 1.0], [0.12, -0.4, 0.05]],
    [[0.2, 2.65, -0.15], [0.95, 1.05, 0.85], [-0.08, 0.6, 0.1]],
  ];
  for (const [pos, sc, rot] of slabs) {
    const m = rock(c, cliffMat, pos, sc);
    m.rotation.set(...rot);
  }
  // Miniature colorful climbing holds on the inward-facing face.
  const holdColors = ["#e26d5a", "#f2c14e", "#4ea8de", "#52b788", "#e88d67"];
  const holds = [
    [1.18, 0.55, 0.35],
    [1.26, 0.92, -0.15],
    [1.12, 1.28, 0.42],
    [1.24, 1.65, 0.05],
    [1.16, 2.02, -0.28],
    [1.06, 2.38, 0.14],
    [0.92, 2.75, -0.05],
    [0.95, 1.05, 0.72],
    [1.05, 1.52, -0.58],
  ];
  holds.forEach((pos, i) => {
    const h = ball(c, holdColors[i % holdColors.length], pos, [0.09, 0.065, 0.09]);
    h.castShadow = false;
  });
  return c;
}

export function lantern(g, x, y, z, glowMat) {
  cyl(g, "#c89752", [x, y, z], [0.18, 0.08, 0.18]);
  const glass = cyl(
    g,
    glowMat || mat("#fff2b0", { emissive: "#ffcf6f", emissiveIntensity: 0.7 }),
    [x, y + 0.19, z],
    [0.12, 0.3, 0.12],
  );
  glass.castShadow = false;
  cyl(g, "#c89752", [x, y + 0.37, z], [0.17, 0.06, 0.17]);
  return torus(g, "#9c7848", [x, y + 0.5, z], 0.1, 0.017);
}

// Temporary camp props for Stage 1 (replaced in Stage 2 by the 5 bespoke personal landmarks).
function campTent(g, glowMat) {
  const geo = new T.ConeGeometry(1.45, 1.65, 4, 1, false);
  geo.rotateY(Math.PI / 4);
  mesh(g, geo, "#dba178", [0, 0.85, 0], [1.2, 1, 1]);
  const door = new T.Shape();
  door.moveTo(-0.62, 0);
  door.lineTo(0.62, 0);
  door.lineTo(0, 1.18);
  door.closePath();
  mesh(g, new T.ShapeGeometry(door), "#304e48", [0, 0.1, 1.02]);
  block(g, "#e7c28c", [0, 0.04, 1.32], [1.2, 0.06, 0.65]);
  lantern(g, 1.35, 0.08, 0.35, glowMat);
}

function campDesk(g, glowMat) {
  cyl(g, "#bb9771", [0, 0.65, 0], [0.95, 0.12, 0.68]);
  for (const a of [0, 2.1, 4.2])
    rod(g, "#8b7256", [0, 0.6, 0], [Math.cos(a) * 0.7, 0, Math.sin(a) * 0.5], 0.055);
  block(g, "#394452", [0, 0.74, 0.05], [0.7, 0.05, 0.45]);
  const screen = block(g, glowMat, [0, 0.98, -0.16], [0.68, 0.44, 0.04]);
  screen.rotation.x = -0.16;
  lantern(g, 0.7, 0.74, 0.25, glowMat);
}

function campSummit(g, glowMat) {
  // Simple summit cairn + telescope placeholder for Stage 1.
  rock(g, "#8c8d8a", [-0.25, 0.32, -0.15], [0.65, 0.45, 0.55]);
  rod(g, "#746455", [0.2, 0, 0.1], [0.2, 1.35, 0.1], 0.045);
  const scope = cyl(g, "#d4b782", [0.2, 1.42, 0.1], [0.13, 0.85, 0.13]);
  scope.rotation.z = 0.82;
  scope.rotation.y = 0.35;
  lantern(g, -0.6, 0.1, 0.45, glowMat);
}

function campRadio(g, glowMat) {
  block(g, "#c79e72", [0, 0.75, 0], [1.45, 1.45, 1.25]);
  const roof = new T.ConeGeometry(1.28, 0.85, 4);
  roof.rotateY(Math.PI / 4);
  mesh(g, roof, "#6d7d74", [0, 1.88, 0], [1.1, 1, 0.95]);
  rod(g, "#606b73", [0.45, 1.9, -0.25], [0.45, 2.95, -0.25], 0.03);
  ball(g, glowMat, [0.45, 3.0, -0.25], [0.09, 0.09, 0.09]);
  lantern(g, -0.88, 0.08, 0.5, glowMat);
}

export function landmark(index, glowMat) {
  const g = new T.Group();
  if (index === 0) campTent(g, glowMat);
  else if (index === 1) campDesk(g, glowMat);
  else if (index === 2) campSummit(g, glowMat);
  else campRadio(g, glowMat);
  return g;
}
