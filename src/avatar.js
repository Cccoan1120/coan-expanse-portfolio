import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Geometry is rebuilt from the user's chosen character illustration. The
// existing movement rig and ground footprint remain compatible with the island.
const sphere = new T.SphereGeometry(1, 32, 24);
const material = (color, options = {}) => new T.MeshPhysicalMaterial({ color, roughness: 0.45, ...options });
const palette = {
  skin: material("#f4c19e", { roughness: 0.43, clearcoat: 0.25 }),
  ear: material("#e7a783", { roughness: 0.5 }),
  jacket: material("#24202a", { roughness: 0.26, metalness: 0.08, clearcoat: 0.9 }),
  rib: material("#242027", { roughness: 0.75 }),
  hoodie: material("#1a171f", { roughness: 0.8 }),
  trousers: material("#302a36", { roughness: 0.4, clearcoat: 0.3 }),
  hair: material("#211b22", { roughness: 0.25, clearcoat: 0.85 }),
  silver: material("#c4c9cf", { metalness: 0.35, roughness: 0.2 }),
  rubber: material("#3c3942", { roughness: 0.5 }),
  amber: material("#e76d00", { transparent: true, opacity: 0.74, depthWrite: false, roughness: 0.13, clearcoat: 1 }),
  glint: material("#fff2cb", { transparent: true, opacity: 0.55, roughness: 0.1 }),
  eye: material("#40291d", { roughness: 0.28 }),
  white: material("#fff8e9"),
  mouth: material("#ac6448"),
  gold: material("#ffd419", { roughness: 0.25, metalness: 0.15, clearcoat: 0.8 }),
  blue: material("#81b9fa", { roughness: 0.28, clearcoat: 0.7 }),
  blueLight: material("#bcddff", { roughness: 0.4 }),
  pink: material("#f1a8b3"),
  boot: material("#bc8b50", { roughness: 0.9, clearcoat: 0.02 }),
  bootPanel: material("#af7b41", { roughness: 0.86 }),
  bootCollar: material("#423126", { roughness: 0.78 }),
  bootLace: material("#805930", { roughness: 0.9 }),
  bootBrass: material("#a68a53", { roughness: 0.38, metalness: 0.45 }),
  welt: material("#c69a62", { roughness: 0.85 }),
  sole: material("#987246", { roughness: 0.9 }),
};

function group(parent, position = [0, 0, 0]) {
  const object = new T.Group();
  object.position.set(...position);
  parent?.add(object);
  return object;
}
function mesh(parent, geometry, mat, position = [0, 0, 0], scale = [1, 1, 1]) {
  const object = new T.Mesh(geometry, mat);
  object.position.set(...position);
  object.scale.set(...scale);
  object.castShadow = !mat.transparent;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}
const ball = (parent, mat, position, scale) => mesh(parent, sphere, mat, position, scale);
const rounded = (parent, mat, position, size, radius = 0.05) =>
  mesh(parent, new RoundedBoxGeometry(...size, 3, radius), mat, position);
function tube(parent, mat, points, radius = 0.012) {
  const curve = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)));
  return mesh(parent, new T.TubeGeometry(curve, 20, radius, 8, false), mat);
}
function roundedRectangle(w, h, radius) {
  const shape = new T.Shape();
  shape.moveTo(-w + radius, -h);
  shape.lineTo(w - radius, -h);
  shape.quadraticCurveTo(w, -h, w, -h + radius);
  shape.lineTo(w, h - radius);
  shape.quadraticCurveTo(w, h, w - radius, h);
  shape.lineTo(-w + radius, h);
  shape.quadraticCurveTo(-w, h, -w, h - radius);
  shape.lineTo(-w, -h + radius);
  shape.quadraticCurveTo(-w, -h, -w + radius, -h);
  return shape;
}

// Merge static details within each joint; all limbs still animate separately.
// There are no texture attributes to retain on these procedural toy materials.
function finishPart(part) {
  part.updateWorldMatrix(true, true);
  const inverse = part.matrixWorld.clone().invert(), batches = new Map();
  part.traverse(object => {
    if (!object.isMesh) return;
    const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
    geometry.deleteAttribute("uv");
    geometry.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, object.matrixWorld));
    if (!batches.has(object.material)) batches.set(object.material, []);
    batches.get(object.material).push(geometry);
  });
  part.clear();
  for (const [mat, geometries] of batches) {
    const combined = mergeGeometries(geometries, false);
    if (!combined) throw new Error("Could not build avatar geometry");
    mesh(part, combined, mat);
    geometries.forEach(geometry => geometry.dispose());
  }
}

function hairLock(parent, points, width = 0.10, depth = 0.045) {
  const curve = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)));
  const steps = 14, sides = 8, frames = curve.computeFrenetFrames(steps, false);
  const vertices = [], indices = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, center = curve.getPointAt(t);
    const taper = (0.65 + Math.sin(Math.PI * t) * 0.55) * Math.pow(1 - t, 0.65) + 0.006;
    for (let j = 0; j < sides; j++) {
      const angle = j / sides * Math.PI * 2;
      const vertex = center.clone()
        .addScaledVector(frames.normals[i], Math.cos(angle) * width * taper)
        .addScaledVector(frames.binormals[i], Math.sin(angle) * depth * taper);
      vertices.push(vertex.x, vertex.y, vertex.z);
      if (i < steps) {
        const a = i * sides + j, b = i * sides + (j + 1) % sides;
        indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  mesh(parent, geometry, palette.hair);
}

function makeHair(head) {
  const cap = new T.SphereGeometry(1, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.64);
  const vertices = cap.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i);
    const front = Math.max(0, z / (Math.hypot(x, z) || 1));
    const lift = front * Math.pow((1 - y) / 1.426, 2.7) * 0.28;
    vertices.setXYZ(i, x * 0.529, y * 0.45 + 0.16 + lift, z * 0.443 - 0.035);
  }
  cap.computeVertexNormals();
  mesh(head, cap, palette.hair);
  // Swept, pointed locks provide the layered silhouette of the reference.
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * Math.PI * 2 + layer * 0.22;
      const front = Math.max(0, Math.cos(a));
      const point = (radius, y, offset = 0) => [Math.sin(a + offset) * radius, y, Math.cos(a + offset) * radius - 0.035];
      hairLock(head, [
        point(layer ? 0.19 : 0.34, layer ? 0.56 : 0.41),
        point(layer ? 0.33 : 0.49, layer ? 0.65 : 0.42, -0.12),
        point(layer ? 0.47 : 0.55, layer ? 0.53 : 0.25, -0.22),
        point(layer ? 0.49 : 0.52, (layer ? 0.35 : 0.04) + front * 0.22, -0.29),
      ], layer ? 0.105 : 0.083, layer ? 0.057 : 0.044);
    }
  }
  hairLock(head, [[-0.08, 0.48, 0.12], [-0.13, 0.55, 0.34], [-0.23, 0.43, 0.44], [-0.26, 0.26, 0.38]], 0.12, 0.055);
  hairLock(head, [[0.05, 0.49, 0.13], [0.20, 0.54, 0.34], [0.29, 0.40, 0.44], [0.28, 0.27, 0.38]], 0.12, 0.055);
  hairLock(head, [[0, 0.5, -0.1], [-0.08, 0.69, -0.08], [-0.22, 0.77, -0.10], [-0.27, 0.72, -0.12]], 0.095, 0.055);
  hairLock(head, [[0.04, 0.51, -0.12], [0.20, 0.67, -0.12], [0.33, 0.70, -0.07], [0.34, 0.63, -0.02]], 0.09, 0.05);

  const star = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.058 : 0.119;
    if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  star.closePath();
  const starClip = mesh(head, new T.ExtrudeGeometry(star, { depth: 0.025, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: 0.012, bevelThickness: 0.012 }), palette.gold, [-0.35, 0.44, 0.35]);
  starClip.rotation.set(0, -0.2, 0.12);

  const bunny = group(head, [0.35, 0.43, 0.375]);
  bunny.rotation.set(0, 0.18, -0.24);
  ball(bunny, palette.blue, [0, 0, 0], [0.095, 0.077, 0.045]);
  for (const side of [-1, 1]) {
    const ear = ball(bunny, palette.blue, [side * 0.041, 0.10, -0.002], [0.030, 0.081, 0.029]);
    ear.rotation.z = side * -0.14;
    const inner = ball(bunny, palette.blueLight, [side * 0.041, 0.106, 0.023], [0.015, 0.057, 0.006]);
    inner.rotation.z = side * -0.14;
    ball(bunny, palette.eye, [side * 0.033, 0.008, 0.043], [0.009, 0.012, 0.005]);
    ball(bunny, palette.pink, [side * 0.055, -0.018, 0.040], [0.013, 0.009, 0.004]);
  }
  ball(bunny, palette.eye, [0, -0.010, 0.046], [0.008, 0.007, 0.004]);
  tube(bunny, palette.eye, [[-0.016, -0.022, 0.044], [0, -0.028, 0.046], [0.016, -0.022, 0.044]], 0.0035);
}

function makeGoggles(head) {
  const shape = roundedRectangle(0.204, 0.142, 0.062);
  const outline = shape.getSpacedPoints(80).slice(0, -1);
  const curve = new T.CatmullRomCurve3(outline.map(p => new T.Vector3(p.x, p.y, -0.018 * (p.x / 0.204) ** 2)), true);
  const glassVertices = [0, 0, 0.026], indices = [];
  for (const p of outline) glassVertices.push(p.x, p.y, -0.018 * (p.x / 0.204) ** 2);
  for (let i = 0; i < outline.length; i++) indices.push(0, i + 1, (i + 1) % outline.length + 1);
  const glass = new T.BufferGeometry();
  glass.setAttribute("position", new T.Float32BufferAttribute(glassVertices, 3));
  glass.setIndex(indices);
  glass.computeVertexNormals();
  for (const side of [-1, 1]) {
    const lens = group(head, [side * 0.229, 0.016, 0.446]);
    lens.rotation.set(0, side * 0.12, side * 0.075);
    mesh(lens, new T.TubeGeometry(curve, 80, 0.025, 8, true), palette.rubber, [0, 0, -0.009]);
    mesh(lens, new T.TubeGeometry(curve, 80, 0.022, 8, true), palette.silver);
    mesh(lens, glass, palette.amber);
    tube(lens, palette.glint, [[-0.13, 0.080, 0.009], [-0.09, 0.105, 0.013], [-0.037, 0.11, 0.014]], 0.006);
    tube(head, palette.silver, [[side * 0.435, 0.08, 0.40], [side * 0.515, 0.095, 0.23], [side * 0.515, 0.06, 0.005]], 0.022);
  }
  tube(head, palette.silver, [[-0.039, 0.095, 0.455], [0, 0.075, 0.473], [0.039, 0.095, 0.455]], 0.025);
}

function makeBoot(leg) {
  // Rounded wheat nubuck upper, a padded dark collar and a shaped rubber sole
  // follow the proportions of a classic six-inch work boot.
  const sections = new T.CatmullRomCurve3([
    new T.Vector3(0.002, -1.016, -0.173),
    new T.Vector3(0.125, -0.900, -0.140),
    new T.Vector3(0.152, -0.868, -0.060),
    new T.Vector3(0.165, -0.887, 0.040),
    new T.Vector3(0.174, -0.922, 0.160),
    new T.Vector3(0.162, -0.936, 0.267),
    new T.Vector3(0.115, -0.959, 0.325),
    new T.Vector3(0.002, -1.031, 0.350),
  ]);
  const positions = [], indices = [], rows = 36, columns = 20;
  for (let i = 0; i <= rows; i++) {
    const section = sections.getPoint(i / rows);
    for (let j = 0; j <= columns; j++) {
      const a = j / columns * Math.PI;
      positions.push(
        Math.max(0.001, section.x) * Math.cos(a),
        -1.052 + (section.y + 1.052) * Math.sin(a) ** 0.75,
        section.z,
      );
      if (i < rows && j < columns) {
        const p = i * (columns + 1) + j, next = p + columns + 1;
        indices.push(p, p + 1, next, p + 1, next + 1, next);
      }
    }
  }
  const upper = new T.BufferGeometry();
  upper.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  upper.setIndex(indices);
  upper.computeVertexNormals();
  mesh(leg, upper, palette.boot);

  const shaftProfile = [
    [0.13, -1.01], [0.148, -0.94], [0.143, -0.84],
    [0.140, -0.755], [0.130, -0.723],
  ].map(([radius, y]) => new T.Vector2(radius, y));
  mesh(leg, new T.LatheGeometry(shaftProfile, 28), palette.boot, [0, 0, -0.047], [1, 1, 0.91]);
  const collar = mesh(leg, new T.TorusGeometry(0.130, 0.025, 10, 32), palette.bootCollar, [0, -0.735, -0.047]);
  collar.rotation.x = Math.PI / 2;
  collar.scale.y = 0.91;
  const tongue = rounded(leg, palette.bootPanel, [0, -0.830, 0.125], [0.128, 0.25, 0.027], 0.020);
  tongue.rotation.x = -0.20;
  rounded(leg, palette.bootPanel, [0, -0.871, -0.184], [0.048, 0.21, 0.016], 0.008);
  for (const side of [-1, 1]) {
    tube(leg, palette.bootPanel, [[side * 0.117, -0.770, -0.108], [side * 0.143, -0.879, -0.08], [side * 0.147, -1.016, -0.02]], 0.004);
    for (let row = 0; row < 4; row++) {
      const y = -0.753 - row * 0.044, z = 0.121 + row * 0.010;
      const eyelet = mesh(leg, new T.TorusGeometry(0.011, 0.0035, 6, 6), palette.bootBrass, [side * 0.077, y, z]);
      eyelet.rotation.x = -0.20;
    }
  }
  for (let row = 0; row < 3; row++) {
    const y = -0.756 - row * 0.044, z = 0.131 + row * 0.010;
    tube(leg, palette.bootLace, [[-0.073, y, z], [0, y - 0.022, z + 0.015], [0.073, y - 0.044, z + 0.01]], 0.004);
    tube(leg, palette.bootLace, [[0.073, y, z], [0, y - 0.022, z + 0.017], [-0.073, y - 0.044, z + 0.01]], 0.004);
  }
  tube(leg, palette.bootLace, [[-0.02, -0.892, 0.17], [-0.047, -0.907, 0.184], [-0.019, -0.913, 0.177], [0, -0.898, 0.175], [0.047, -0.904, 0.182], [0.026, -0.918, 0.18]], 0.004);

  const footprint = new T.Shape();
  footprint.moveTo(-0.115, -0.165);
  footprint.bezierCurveTo(-0.155, -0.16, -0.174, -0.11, -0.177, -0.02);
  footprint.bezierCurveTo(-0.18, 0.10, -0.192, 0.27, -0.14, 0.34);
  footprint.bezierCurveTo(-0.09, 0.388, 0.09, 0.388, 0.14, 0.34);
  footprint.bezierCurveTo(0.192, 0.27, 0.18, 0.10, 0.177, -0.02);
  footprint.bezierCurveTo(0.174, -0.11, 0.155, -0.16, 0.115, -0.165);
  footprint.quadraticCurveTo(0, -0.19, -0.115, -0.165);
  footprint.closePath();
  const sole = mesh(leg, new T.ExtrudeGeometry(footprint, { depth: 0.064, curveSegments: 12, steps: 1, bevelEnabled: true, bevelSegments: 2, bevelThickness: 0.007, bevelSize: 0.007 }), palette.sole, [0, -1.046, 0]);
  sole.rotation.x = Math.PI / 2;
  const welt = mesh(leg, new T.ExtrudeGeometry(footprint, { depth: 0.013, curveSegments: 12, steps: 1, bevelEnabled: true, bevelSegments: 2, bevelThickness: 0.003, bevelSize: 0.003 }), palette.welt, [0, -1.038, 0], [0.99, 0.99, 1]);
  welt.rotation.x = Math.PI / 2;
  rounded(leg, palette.sole, [0, -1.126, -0.074], [0.29, 0.032, 0.16], 0.012);
  for (const z of [0.125, 0.22, 0.315]) {
    for (const x of [-0.112, 0, 0.112])
      rounded(leg, palette.sole, [x, -1.128, z], [0.065, 0.025, 0.062], 0.006);
  }
}

export function makeHiker() {
  const root = new T.Group(), body = group(root, [0, 1.23, 0]);
  root.name = "Coan — cloud toy";
  const legs = [], arms = [];
  for (const side of [-1, 1]) {
    const leg = group(root, [side * 0.185, 1.17, 0]);
    const trouserProfile = [
      [0, -0.87], [0.13, -0.87], [0.16, -0.84], [0.155, -0.78],
      [0.182, -0.71], [0.17, -0.60], [0.154, -0.49], [0.18, -0.29],
      [0.175, -0.12], [0.145, 0.01], [0, 0.01],
    ].map(([r, y]) => new T.Vector2(r, y));
    mesh(leg, new T.LatheGeometry(trouserProfile, 24), palette.trousers);
    rounded(leg, palette.trousers, [side * 0.17, -0.34, 0.015], [0.10, 0.28, 0.25], 0.035);
    rounded(leg, palette.jacket, [side * 0.18, -0.23, 0.024], [0.10, 0.075, 0.275], 0.018);
    ball(leg, palette.rubber, [side * 0.235, -0.235, 0.05], [0.009, 0.018, 0.018]);
    tube(leg, palette.trousers, [[-0.12, -0.73, 0.14], [0.02, -0.77, 0.19], [0.13, -0.73, 0.145]], 0.024);
    makeBoot(leg);
    finishPart(leg);
    legs.push(leg);
  }
  // Glossy bomber over a matte hoodie, with a real hood on the back.
  rounded(body, palette.jacket, [0, 0.20, 0], [0.74, 0.75, 0.47], 0.15);
  rounded(body, palette.rib, [0, -0.13, 0.004], [0.68, 0.11, 0.43], 0.04);
  ball(body, palette.hoodie, [0, 0.52, -0.09], [0.34, 0.255, 0.25]);
  ball(body, palette.skin, [0, 0.60, 0.025], [0.12, 0.14, 0.115]);
  rounded(body, palette.hoodie, [0, 0.19, 0.247], [0.25, 0.59, 0.026], 0.02);
  for (const side of [-1, 1]) {
    tube(body, palette.jacket, [[side * 0.28, 0.59, -0.09], [side * 0.29, 0.53, 0.10], [side * 0.13, 0.43, 0.24]], 0.075);
    tube(body, palette.silver, [[side * 0.16, 0.45, 0.255], [side * 0.19, 0.18, 0.253], [side * 0.145, -0.16, 0.237]], 0.009);
    rounded(body, palette.silver, [side * 0.146, -0.145, 0.252], [0.021, 0.055, 0.014], 0.006);
    tube(body, palette.rib, [[side * 0.075, 0.46, 0.28], [side * 0.10, 0.33, 0.28], [side * 0.09, 0.19, 0.285]], 0.012);
    rounded(body, palette.silver, [side * 0.09, 0.18, 0.285], [0.022, 0.046, 0.023], 0.005);
    tube(body, palette.rubber, [[side * 0.22, -0.04, 0.223], [side * 0.28, 0.09, 0.215]], 0.011);
  }
  tube(body, palette.rib, [[-0.10, 0.04, 0.267], [0, 0.017, 0.268], [0.10, 0.04, 0.267]], 0.007);
  finishPart(body);
  for (const side of [-1, 1]) {
    const arm = group(body, [side * 0.40, 0.43, 0]);
    const upper = ball(arm, palette.jacket, [side * 0.035, -0.17, 0.005], [0.15, 0.27, 0.155]);
    upper.rotation.z = side * 0.15;
    const forearm = ball(arm, palette.jacket, [side * 0.04, -0.36, 0.08], [0.142, 0.22, 0.15]);
    forearm.rotation.x = -0.28;
    const cuff = rounded(arm, palette.rib, [side * 0.018, -0.49, 0.15], [0.22, 0.09, 0.22], 0.028);
    cuff.rotation.x = -0.25;
    ball(arm, palette.skin, [side * -0.005, -0.54, 0.16], [0.10, 0.12, 0.105]);
    if (side === 1) {
      rounded(arm, palette.trousers, [0.166, -0.14, 0.015], [0.04, 0.20, 0.14], 0.015);
      tube(arm, palette.silver, [[0.19, -0.08, 0.022], [0.19, -0.21, 0.022]], 0.007);
      rounded(arm, palette.silver, [0.195, -0.08, 0.024], [0.012, 0.028, 0.025], 0.004);
    }
    finishPart(arm);
    arms.push(arm);
  }
  const head = group(body, [0, 1.07, 0.015]);
  head.scale.setScalar(0.84);
  ball(head, palette.skin, [0, 0, 0], [0.51, 0.53, 0.435]);
  for (const side of [-1, 1]) {
    ball(head, palette.skin, [side * 0.49, -0.02, 0.015], [0.10, 0.145, 0.095]);
    ball(head, palette.ear, [side * 0.523, -0.015, 0.077], [0.038, 0.082, 0.021]);
    ball(head, palette.white, [side * 0.20, 0.025, 0.388], [0.12, 0.105, 0.028]);
    ball(head, palette.eye, [side * 0.19, 0.02, 0.413], [0.057, 0.071, 0.014]);
    ball(head, palette.white, [side * 0.177, 0.052, 0.429], [0.014, 0.020, 0.005]);
    tube(head, palette.hair, [[side * 0.095, 0.205, 0.384], [side * 0.205, 0.238, 0.352], [side * 0.32, 0.208, 0.304]], 0.025);
  }
  ball(head, palette.skin, [0, -0.093, 0.433], [0.060, 0.073, 0.060]);
  tube(head, palette.mouth, [[-0.108, -0.232, 0.389], [0, -0.248, 0.410], [0.111, -0.218, 0.386]], 0.011);
  makeHair(head);
  makeGoggles(head);
  finishPart(head);
  root.userData = { body, head, legs, arms };
  return root;
}

export const HIKER_ACTION_DURATION = Object.freeze({ wave: 1.5, jump: 0.8 });

// Returns a ground-relative height; the scene remains responsible for position.
export function animateHiker(root, time, speed, reduced = false, action = null) {
  const { body, head, legs, arms } = root.userData;
  const walk = reduced ? 0 : speed, phase = time * 9;
  legs[0].rotation.x = Math.sin(phase) * 0.48 * walk;
  legs[1].rotation.x = -Math.sin(phase) * 0.48 * walk;
  arms[0].rotation.x = -Math.sin(phase) * 0.36 * walk;
  arms[1].rotation.x = Math.sin(phase) * 0.36 * walk;
  body.position.y = 1.23 + Math.abs(Math.sin(phase)) * 0.055 * walk;
  arms.forEach(arm => { arm.rotation.z = 0; });
  head.rotation.z = 0;
  if (!action || !Object.hasOwn(HIKER_ACTION_DURATION, action.type)) return 0;
  const progress = Math.max(0, Math.min(1, action.elapsed / HIKER_ACTION_DURATION[action.type]));
  if (progress >= 1) return 0;
  const envelope = Math.min(1, progress / 0.18, (1 - progress) / 0.2);
  const ease = reduced ? 1 : envelope * envelope * (3 - 2 * envelope);
  if (action.type === 'wave' || reduced) {
    // Reduced motion keeps a quiet raised-hand greeting, without oscillation.
    arms[1].rotation.x = -0.18 * ease;
    arms[1].rotation.z = (2.25 + (reduced ? 0 : Math.sin(progress * Math.PI * 8) * 0.22)) * ease;
    head.rotation.z = reduced ? 0 : -0.07 * ease;
    return 0;
  }
  const flight = Math.max(0, Math.min(1, (progress - 0.15) / 0.7));
  const height = 4 * flight * (1 - flight) * 0.72;
  arms[0].rotation.z = -height * 0.65;
  arms[1].rotation.z = height * 0.65;
  body.position.y -= progress < 0.15 ? Math.sin(progress / 0.15 * Math.PI) * 0.07 : 0;
  return height;
}
