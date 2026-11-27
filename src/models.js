import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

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
  ico = new T.IcosahedronGeometry(1, 1);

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
export function roundedBlock(g, c, p, size, radius = 0.06) {
  const geo = new RoundedBoxGeometry(...size, 2, radius);
  const m = new T.Mesh(geo, c?.isMaterial ? c : mat(c));
  m.position.set(...p);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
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

// Attach gentle vertex wind sway while keeping one compiled shader key across foliage clones.
export function withWindSway(material, windUniform, strength = 0.055) {
  material.customProgramCacheKey = () => `diorama-wind-${strength.toFixed(3)}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\nuniform float uWindTime;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float swayAmt = smoothstep(0.65, 2.8, position.y) * ${strength.toFixed(4)};
        transformed.x += sin(uWindTime * 1.45 + position.y * 1.3 + position.z * 0.9) * swayAmt;
        transformed.z += cos(uWindTime * 1.15 + position.x * 1.1) * swayAmt * 0.65;`,
      );
  };
  return material;
}

// Sculpted clay/felt diorama puff with organic noise and vertical vertex-color shading (darker underside -> sunlit crown).
export function displacedIco(radius = 1, detail = 2, squashY = 0.84, seed = 1) {
  const base = new T.IcosahedronGeometry(radius, detail);
  const geo = base.index ? base.toNonIndexed() : base;
  if (base !== geo) base.dispose();
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len,
      ny = y / len,
      nz = z / len;
    const lobe =
      1 +
      0.08 * Math.sin(nx * 3.7 + seed) * Math.cos(nz * 3.1 - seed) +
      0.05 * Math.cos(ny * 4.3 + nx * 2.1 + seed * 1.9);
    pos.setXYZ(i, x * lobe, y * lobe * squashY, z * lobe);
    const shade = 0.82 + 0.3 * Math.max(0, Math.min(1, ny * 0.5 + 0.52));
    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade;
    colors[i * 3 + 2] = Math.min(1.06, shade * 1.01);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildTrunkMesh(trunkMat, height, baseR, topR, lean = 0.08, branches = []) {
  const parts = [];
  const curve = new T.CatmullRomCurve3([
    new T.Vector3(0, 0, 0),
    new T.Vector3(lean * 0.4, height * 0.48, lean * 0.2),
    new T.Vector3(lean, height, -lean * 0.25),
  ]);
  const stem = new T.TubeGeometry(curve, 7, (baseR + topR) * 0.5, 7, false);
  const sp = stem.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const t = Math.max(0, Math.min(1, sp.getY(i) / Math.max(0.1, height)));
    const flare = t < 0.16 ? 1 + (0.16 - t) * 2.2 : 1 - t * 0.38;
    const cx = lean * t,
      cz = -lean * 0.25 * t;
    sp.setX(i, cx + (sp.getX(i) - cx) * flare);
    sp.setZ(i, cz + (sp.getZ(i) - cz) * flare);
  }
  stem.computeVertexNormals();
  parts.push(stem.toNonIndexed());
  stem.dispose();

  for (const [start, end, r] of branches) {
    const bc = new T.CatmullRomCurve3([
      new T.Vector3(...start),
      new T.Vector3((start[0] + end[0]) * 0.5, (start[1] + end[1]) * 0.5 + 0.06, (start[2] + end[2]) * 0.5),
      new T.Vector3(...end),
    ]);
    const bg = new T.TubeGeometry(bc, 5, r, 6, false);
    parts.push(bg.toNonIndexed());
    bg.dispose();
  }
  parts.forEach((g) => g.deleteAttribute("uv"));
  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  const m = new T.Mesh(merged, trunkMat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

const pineCanopyCache = new Map();
function getPineCanopyGeometry(variant = 0) {
  if (pineCanopyCache.has(variant)) return pineCanopyCache.get(variant);
  const parts = [];
  for (let i = 0; i < 4; i++) {
    const r = 0.86 - i * 0.14;
    const h = 1.15 - i * 0.1;
    const cone = new T.ConeGeometry(r, h, 9, 3);
    const pos = cone.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k),
        y = pos.getY(k),
        z = pos.getZ(k);
      const a = Math.atan2(z, x);
      const u = Math.max(0, Math.min(1, y / h + 0.5));
      const scallop = 1 + 0.09 * Math.sin(a * 5 + i * 1.4 + variant) * (1 - u);
      const sag = (1 - u) * -0.06;
      pos.setXYZ(k, x * scallop, y + sag, z * scallop);
      const shade = 0.8 + 0.3 * u + i * 0.03;
      cols[k * 3] = shade;
      cols[k * 3 + 1] = shade;
      cols[k * 3 + 2] = Math.min(1.06, shade * 1.02);
    }
    cone.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
    cone.translate(0, 1.08 + i * 0.52, 0);
    cone.computeVertexNormals();
    const ni = cone.toNonIndexed();
    ni.deleteAttribute("uv");
    parts.push(ni);
    cone.dispose();
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  pineCanopyCache.set(variant, merged);
  return merged;
}

const broadleafCache = new Map();
function getBroadleafCanopyGeometry(variant = 0) {
  if (broadleafCache.has(variant)) return broadleafCache.get(variant);
  const offsets =
    variant === 0
      ? [
          [0, 2.24, 0, 0.88],
          [-0.42, 1.98, 0.24, 0.66],
          [0.4, 2.02, -0.22, 0.64],
          [0.05, 1.96, 0.38, 0.56],
        ]
      : [
          [0.06, 2.28, -0.04, 0.84],
          [-0.36, 2.04, -0.22, 0.68],
          [0.38, 1.98, 0.26, 0.62],
          [0, 2.48, 0.08, 0.54],
        ];
  const parts = offsets.map(([ox, oy, oz, rad], idx) => {
    const p = displacedIco(rad, 2, 0.82, variant * 5 + idx * 1.7);
    p.translate(ox, oy, oz);
    p.deleteAttribute("uv");
    return p;
  });
  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  broadleafCache.set(variant, merged);
  return merged;
}

export function pine(g, x, y, z, s = 1, leafMat, trunkMat, variant = 0) {
  const t = group(g, [x, y, z]);
  t.scale.setScalar(s);
  t.rotation.y = (variant * 2.1 + x * 0.7) % (Math.PI * 2);
  t.add(buildTrunkMesh(trunkMat, 2.45, 0.11, 0.045, 0.04));
  const canopy = new T.Mesh(getPineCanopyGeometry(variant % 2), leafMat);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  t.add(canopy);
  t.userData.canopy = canopy;
  return t;
}

export function roundTree(g, x, y, z, s = 1, leafMats, trunkMat, variant = 0) {
  const t = group(g, [x, y, z]);
  t.scale.setScalar(s);
  t.rotation.y = (variant * 1.7 + z * 0.9) % (Math.PI * 2);
  t.add(
    buildTrunkMesh(trunkMat, 1.88, 0.14, 0.075, 0.08, [
      [
        [0.03, 1.05, 0],
        [-0.38, 1.88, 0.2],
        0.06,
      ],
      [
        [0.03, 1.15, 0],
        [0.36, 1.92, -0.18],
        0.055,
      ],
    ]),
  );
  const matChoice = Array.isArray(leafMats) ? leafMats[variant % leafMats.length] : leafMats;
  const canopy = new T.Mesh(getBroadleafCanopyGeometry(variant % 2), matChoice);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  t.add(canopy);
  t.userData.canopy = canopy;
  return t;
}

export function blossomTree(g, x, y, z, s = 1, leafMat, trunkMat, variant = 0) {
  const t = group(g, [x, y, z]);
  t.scale.setScalar(s);
  t.rotation.y = (variant * 2.4 + x) % (Math.PI * 2);
  t.add(
    buildTrunkMesh(trunkMat, 1.72, 0.12, 0.06, 0.11, [
      [
        [0.04, 0.95, 0],
        [-0.42, 1.75, 0.22],
        0.05,
      ],
      [
        [0.05, 1.1, 0],
        [0.44, 1.8, -0.15],
        0.05,
      ],
    ]),
  );
  const canopy = new T.Mesh(getBroadleafCanopyGeometry((variant + 1) % 2), leafMat);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  t.add(canopy);
  t.userData.canopy = canopy;
  return t;
}

export function hangingVine(parent, start, end, radius, trunkMat, leafMat, seed = 1) {
  const A = new T.Vector3(...start),
    B = new T.Vector3(...end);
  const mid1 = A.clone().lerp(B, 0.35).add(new T.Vector3(Math.sin(seed) * 0.24, 0, Math.cos(seed) * 0.24));
  const mid2 = A.clone().lerp(B, 0.72).add(new T.Vector3(-Math.cos(seed * 2) * 0.2, 0, Math.sin(seed * 2) * 0.2));
  const geo = new T.TubeGeometry(new T.CatmullRomCurve3([A, mid1, mid2, B]), 10, radius, 5, false);
  const m = new T.Mesh(geo, trunkMat);
  m.castShadow = false;
  parent.add(m);
  if (leafMat) {
    for (const pt of [mid1, mid2]) {
      const puff = new T.Mesh(displacedIco(radius * 2.6, 1, 0.8, seed), leafMat);
      puff.position.copy(pt);
      puff.castShadow = false;
      parent.add(puff);
    }
  }
  return m;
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
