import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";

const TARGET_HEIGHT = 2.38;
const modelAssets = new Map();

function loadCoanGlbAsset() {
  const smallScreen = window.matchMedia("(max-width: 700px), (pointer: coarse)").matches;
  const url = smallScreen ? "/assets/coan-mobile.glb" : "/assets/coan.glb";
  if (!modelAssets.has(url)) {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    modelAssets.set(url, loader.loadAsync(url).catch((err) => {
      console.warn(`Could not load ${url}, keeping procedural fallback:`, err);
      return null;
    }));
  }
  return modelAssets.get(url);
}

const _tmpAxis = new T.Vector3();
const _tmpQuat = new T.Quaternion();
const _tmpParentQuat = new T.Quaternion();
const _tmpRootQuat = new T.Quaternion();

// Rotate a bone around an axis defined in character root space (independent of Mixamo local bone roll).
function applyModelSpaceDelta(root, bone, ax, ay, az, angle) {
  if (!bone || !bone.parent || Math.abs(angle) < 1e-4) return;
  root.getWorldQuaternion(_tmpRootQuat);
  bone.parent.getWorldQuaternion(_tmpParentQuat);
  _tmpAxis
    .set(ax, ay, az)
    .normalize()
    .applyQuaternion(_tmpRootQuat)
    .applyQuaternion(_tmpParentQuat.invert())
    .normalize();
  _tmpQuat.setFromAxisAngle(_tmpAxis, angle);
  bone.quaternion.premultiply(_tmpQuat);
}

// High-craft Q-version Coan Chen sculpted to match the 4-view COAN turnaround sheet:
// - Vertex-faded two-zone short hair (seamless charcoal-to-buzz fade on sides/nape + broad tapered matte locks & wispy parted bangs)
// - Wide, shallow rounded-rectangular half-rim glasses (thin silver wire + subtle gunmetal brow edge)
// - Custom lofted open sky-blue pinstripe overshirt with curved shirttail hem, folded collar, placket buttons, chest pocket, and cuffed sleeves with forearm gathers
// - Stone-washed straight-leg indigo jeans with subtle folds & stitched back pockets
// - Clean off-white low-top sneakers with laces
// - Toggleable cowboy hat & radio headphones preserved for island interactions.

function makeCanvasTex(width, height, draw, repeat = [1, 1]) {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d"), width, height);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  return tex;
}

const pinstripeTex = makeCanvasTex(
  256,
  256,
  (ctx, w, h) => {
    // Crisp soft sky-blue cotton oxford with delicate vertical white pinstripes.
    ctx.fillStyle = "#a7c0df";
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) {
      ctx.fillStyle = "#eaf1fa";
      ctx.fillRect(x, 0, 2, h);
      ctx.fillStyle = "#95b1d5";
      ctx.fillRect(x + 4, 0, 1, h);
    }
    ctx.fillStyle = "rgba(255,255,255,0.05)";
    for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
  },
  [3.6, 1.4],
);

const sleeveStripeTex = makeCanvasTex(
  256,
  256,
  (ctx, w, h) => {
    ctx.fillStyle = "#a7c0df";
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 10) {
      ctx.fillStyle = "#eaf1fa";
      ctx.fillRect(x, 0, 2.5, h);
      ctx.fillStyle = "#95b1d5";
      ctx.fillRect(x + 5, 0, 1.5, h);
    }
  },
  [2.2, 1.2],
);

const denimTex = makeCanvasTex(
  256,
  256,
  (ctx, w, h) => {
    // Authentic vintage stone-washed blue-grey denim with thigh fade & subtle diagonal twill.
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#4c5d73");
    grad.addColorStop(0.32, "#63758c");
    grad.addColorStop(0.62, "#77879b");
    grad.addColorStop(0.88, "#5d6f86");
    grad.addColorStop(1, "#4e6077");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // Warm soft stone-wash highlight across the front thigh/knee.
    const wash = ctx.createRadialGradient(w * 0.5, h * 0.48, 10, w * 0.5, h * 0.48, w * 0.46);
    wash.addColorStop(0, "rgba(222, 217, 204, 0.34)");
    wash.addColorStop(1, "rgba(222, 217, 204, 0)");
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, w, h);
    // Subtle denim weave & whiskering lines.
    for (let y = 0; y < h; y += 2) {
      ctx.fillStyle = y % 4 === 0 ? "rgba(255,255,255,0.05)" : "rgba(20,30,45,0.08)";
      ctx.fillRect(0, y, w, 1);
    }
    ctx.strokeStyle = "rgba(40, 52, 68, 0.22)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.04, 0);
    ctx.lineTo(w * 0.04, h);
    ctx.stroke();
  },
  [1, 1],
);

const sphere = new T.SphereGeometry(1, 30, 22);
const material = (color, options = {}) =>
  new T.MeshPhysicalMaterial({ color, roughness: 0.58, ...options });

const palette = {
  skin: material("#f4c7ac", { roughness: 0.54, clearcoat: 0.03 }),
  skinShadow: material("#e3ab8b", { roughness: 0.62 }),
  blush: material("#eda89c", { roughness: 0.72 }),
  // Matte soft charcoal hair — zero plastic helmet shine!
  hair: material("#272529", { roughness: 0.88, clearcoat: 0 }),
  hairSoft: material("#323036", { roughness: 0.9, clearcoat: 0 }),
  hairVertex: new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0,
  }),
  eyebrow: material("#2f2a2c", { roughness: 0.8 }),
  eye: material("#2d1f18", { roughness: 0.22, clearcoat: 0.35 }),
  white: material("#fffcf7", { roughness: 0.42 }),
  mouth: material("#bd7260", { roughness: 0.62 }),
  // Slim metallic browline glasses matching COAN turnaround sheet.
  browBar: material("#454850", { metalness: 0.42, roughness: 0.34 }),
  wireSilver: material("#b7bec7", { metalness: 0.78, roughness: 0.22 }),
  lens: material("#eef6ff", {
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    roughness: 0.08,
    clearcoat: 1,
  }),
  // Fabrics.
  shirt: new T.MeshStandardMaterial({
    color: pinstripeTex ? "#ffffff" : "#a7c0df",
    map: pinstripeTex,
    roughness: 0.84,
    side: T.DoubleSide,
  }),
  sleeve: new T.MeshStandardMaterial({
    color: sleeveStripeTex ? "#ffffff" : "#a7c0df",
    map: sleeveStripeTex,
    roughness: 0.84,
  }),
  shirtSolid: material("#9eb8d8", { roughness: 0.84 }),
  shirtButton: material("#f7f9fc", { roughness: 0.38 }),
  tee: material("#f7f6f2", { roughness: 0.88 }),
  denim: new T.MeshStandardMaterial({
    color: denimTex ? "#ffffff" : "#62748b",
    map: denimTex,
    roughness: 0.9,
  }),
  denimStitch: material("#b5a287", { roughness: 0.86 }),
  denimDark: material("#4c5d73", { roughness: 0.9 }),
  sneaker: material("#f3efe8", { roughness: 0.58, clearcoat: 0.06 }),
  sneakerSole: material("#e5dfd5", { roughness: 0.84 }),
  sneakerLace: material("#fbf9f5", { roughness: 0.8 }),
  // Toggleable accessories.
  hat: material("#bc8b57", { roughness: 0.86 }),
  hatBand: material("#4c3222", { roughness: 0.65 }),
  hatBuckle: material("#dfb96b", { metalness: 0.65, roughness: 0.28 }),
  headphone: material("#2c3846", { roughness: 0.42, clearcoat: 0.3 }),
  headphonePad: material("#d99a62", { roughness: 0.72 }),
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

function tube(parent, mat, points, radius = 0.012, closed = false) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)), closed);
  return mesh(parent, new T.TubeGeometry(curve, closed ? 48 : 16, radius, 8, closed), mat);
}

// Merge meshes by material while keeping UVs on textured meshes & vertex colors on hair base.
function finishPart(part) {
  part.updateWorldMatrix(true, true);
  const inverse = part.matrixWorld.clone().invert(),
    batches = new Map();
  part.traverse((object) => {
    if (!object.isMesh) return;
    const geometry = object.geometry.index
      ? object.geometry.toNonIndexed()
      : object.geometry.clone();
    geometry.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, object.matrixWorld));
    if (!batches.has(object.material)) batches.set(object.material, []);
    batches.get(object.material).push(geometry);
  });
  part.clear();
  for (const [mat, geometries] of batches) {
    const keepUv = Boolean(mat.map) && geometries.every((g) => Boolean(g.attributes.uv));
    if (!keepUv) geometries.forEach((g) => g.deleteAttribute("uv"));
    const keepColor =
      Boolean(mat.vertexColors) && geometries.every((g) => Boolean(g.attributes.color));
    if (!keepColor) geometries.forEach((g) => g.deleteAttribute("color"));
    const combined = mergeGeometries(geometries, false);
    if (!combined) throw new Error("Could not build avatar geometry");
    mesh(part, combined, mat);
    geometries.forEach((geometry) => geometry.dispose());
  }
}

// Broad, soft, flat-tapered leaf-like hair lock (looks like sculpted clay/vinyl strands, not worms!).
function hairLeaf(parent, points, width = 0.095, thickness = 0.026, mat = palette.hair) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  const steps = 10,
    sides = 8,
    frames = curve.computeFrenetFrames(steps, false);
  const vertices = [],
    indices = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      center = curve.getPointAt(t);
    // Broad base & middle tapering smoothly to a crisp pointed hair tip.
    const wProfile = Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.92 + (1 - t) * 0.25;
    const dProfile = Math.pow(1 - t, 0.65) * 0.85 + 0.15;
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const v = center
        .clone()
        .addScaledVector(frames.normals[i], Math.cos(a) * width * wProfile)
        .addScaledVector(frames.binormals[i], Math.sin(a) * thickness * dProfile);
      vertices.push(v.x, v.y, v.z);
      if (i < steps) {
        const p = i * sides + j,
          q = i * sides + ((j + 1) % sides);
        indices.push(p, q, p + sides, q, q + sides, p + sides);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  mesh(parent, geo, mat);
}

// Build a seamless, continuous sculpted hair base with vertex-colored fade on sides/nape
// + layered flat-tapered locks fanning naturally across the crown and into wispy parted bangs!
function makeHair(head) {
  const baseGeo = new T.SphereGeometry(1, 44, 30, 0, Math.PI * 2, 0, Math.PI * 0.74);
  const bp = baseGeo.attributes.position;
  const colors = new Float32Array(bp.count * 3);
  const cTop = new T.Color("#252328");
  const cMid = new T.Color("#333036");
  const cFade = new T.Color("#695b54"); // subtle warm skin-blended buzz fade right at the lower hairline!
  const tmp = new T.Color();

  for (let i = 0; i < bp.count; i++) {
    const ux = bp.getX(i),
      uy = bp.getY(i),
      uz = bp.getZ(i);
    const horiz = Math.hypot(ux, uz) || 1;
    const front = Math.max(0, uz / horiz);
    const back = Math.max(0, -uz / horiz);
    const side = Math.abs(ux) / horiz;

    // Sculpt anatomical hairline:
    // - High & recessed across forehead (so bangs frame warm forehead skin cleanly!)
    // - Clean triangular taper above ears & smoothly descending to back nape.
    const frontLift = Math.pow(front, 1.25) * Math.max(0, 0.72 - uy) * 0.44;
    const earCut = Math.pow(side, 2.2) * Math.max(0, 0.38 - uy) * 0.16;
    const napeLow = back * Math.max(0, 0.35 - uy) * 0.14;

    // Slight plush volume on upper crown, hugging skin tightly on lower faded sides & nape!
    const upperWeight = Math.max(0, Math.min(1, (uy - 0.18) / 0.42));
    const radBoost = 1.0 + upperWeight * 0.08;
    const frontRecess = front > 0.4 && uy < 0.45 ? 0.94 : 1.0;

    const x = ux * 0.486 * radBoost;
    const y = uy * 0.52 * (0.98 + upperWeight * 0.05) + 0.08 + frontLift + earCut - napeLow;
    const z = uz * 0.448 * radBoost * frontRecess - 0.02;
    bp.setXYZ(i, x, y, z);

    // Smooth vertex color fade: dark charcoal crown -> soft buzz-grey mid-side -> warm skin-blended fade edge!
    const fadeT = Math.max(0, Math.min(1, (uy - -0.25) / 0.52));
    if (fadeT < 0.35) tmp.copy(cFade).lerp(cMid, fadeT / 0.35);
    else tmp.copy(cMid).lerp(cTop, (fadeT - 0.35) / 0.65);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  baseGeo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  baseGeo.computeVertexNormals();
  mesh(head, baseGeo, palette.hairVertex);
  // Seal the crown whorl so no gap ever shows at the top center from behind.
  ball(head, palette.hair, [0, 0.55, -0.025], [0.26, 0.14, 0.24]);

  // Subtle sideburn tips right in front of each ear (matching SIDE & 3/4 views).
  for (const s of [-1, 1]) {
    hairLeaf(
      head,
      [
        [s * 0.46, 0.24, 0.11],
        [s * 0.485, 0.12, 0.12],
        [s * 0.475, 0.01, 0.105],
      ],
      0.048,
      0.018,
      palette.hairSoft,
    );
  }

  // Dense layered crown & back feather locks hugging the sculpted volume seamlessly!
  const layers = [
    // Lower skirt of soft outward-feathering locks around sides & back (blends crown into faded nape!).
    { count: 20, r0: 0.3, r1: 0.49, r2: 0.535, y0: 0.48, y1: 0.38, y2: 0.21, w: 0.088, d: 0.026, skipFront: 0.55 },
    // Mid crown textured locks
    { count: 16, r0: 0.18, r1: 0.41, r2: 0.53, y0: 0.57, y1: 0.52, y2: 0.36, w: 0.095, d: 0.028, skipFront: 0.78 },
    // Upper crown feathery volume
    { count: 12, r0: 0.06, r1: 0.26, r2: 0.42, y0: 0.62, y1: 0.63, y2: 0.51, w: 0.092, d: 0.028, skipFront: 1.1 },
  ];
  layers.forEach((L, lIdx) => {
    for (let i = 0; i < L.count; i++) {
      const a = (i / L.count) * Math.PI * 2 + lIdx * 0.27;
      const cos = Math.cos(a),
        sin = Math.sin(a);
      if (cos > L.skipFront) continue;
      // Gently angle locks along natural hair flow (sweeping slightly outward & downward).
      const swirl = sin * 0.06;
      const j = Math.sin(i * 3.1 + lIdx * 2.3) * 0.025;
      const liftFront = Math.max(0, cos) * 0.06;
      hairLeaf(
        head,
        [
          [sin * L.r0, L.y0 + liftFront, cos * L.r0 - 0.025],
          [sin * L.r1 + swirl * 0.5, L.y1 + liftFront + j, cos * L.r1 - 0.025],
          [sin * L.r2 + swirl, L.y2 + liftFront + j, cos * L.r2 - 0.025],
        ],
        L.w,
        L.d,
        (i + lIdx) % 3 === 0 ? palette.hairSoft : palette.hair,
      );
    }
  });

  // Natural soft parted bangs along the upper forehead (high forehead, clean gap above eyebrows!).
  const bangLocks = [
    // Left side of slight center-left part (sweeping gently left)
    [[-0.04, 0.58, 0.18], [-0.12, 0.5, 0.38], [-0.19, 0.36, 0.44], [-0.22, 0.275, 0.425]],
    [[-0.1, 0.56, 0.18], [-0.21, 0.48, 0.36], [-0.3, 0.35, 0.41], [-0.33, 0.255, 0.38]],
    [[-0.2, 0.53, 0.15], [-0.33, 0.44, 0.32], [-0.42, 0.31, 0.34], [-0.45, 0.22, 0.3]],
    // Right side of part (sweeping gently right)
    [[0.02, 0.58, 0.19], [0.09, 0.5, 0.39], [0.15, 0.36, 0.445], [0.18, 0.275, 0.425]],
    [[0.1, 0.56, 0.18], [0.21, 0.48, 0.365], [0.29, 0.35, 0.41], [0.33, 0.255, 0.38]],
    [[0.2, 0.53, 0.15], [0.33, 0.44, 0.32], [0.42, 0.31, 0.34], [0.45, 0.22, 0.3]],
    // Delicate airy center wisps framing the natural part
    [[-0.02, 0.58, 0.23], [-0.05, 0.49, 0.41], [-0.08, 0.35, 0.45], [-0.09, 0.295, 0.44]],
    [[0.03, 0.58, 0.23], [0.05, 0.49, 0.41], [0.07, 0.36, 0.45], [0.08, 0.3, 0.44]],
  ];
  bangLocks.forEach((pts, i) =>
    hairLeaf(head, pts, i >= 6 ? 0.054 : 0.078, 0.024, i % 2 ? palette.hairSoft : palette.hair),
  );
}

// Wide, shallow rounded-rectangular glasses matching the exact silhouette in the COAN sheet!
function roundedRectLensPoints(w, h, r, segments = 40) {
  const pts = [];
  const corners = [
    [w - r, h - r, 0, Math.PI / 2],
    [-w + r, h - r, Math.PI / 2, Math.PI],
    [-w + r, -h + r, Math.PI, Math.PI * 1.5],
    [w - r, -h + r, Math.PI * 1.5, Math.PI * 2],
  ];
  const perCorner = Math.max(4, Math.floor(segments / 4));
  for (const [cx, cy, a0, a1] of corners) {
    for (let i = 0; i < perCorner; i++) {
      const a = a0 + (i / perCorner) * (a1 - a0);
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      // Subtle gentle wrap curvature hugging the cheek.
      const z = -0.012 * (x / w) ** 2;
      pts.push([x, y, z]);
    }
  }
  return pts;
}

function makeGlasses(head) {
  const w = 0.162,
    h = 0.114,
    r = 0.044;
  const outline = roundedRectLensPoints(w, h, r, 44);
  // Flat translucent lens polygon.
  const lensVerts = [0, 0, 0.002],
    lensIdx = [];
  for (const p of outline) lensVerts.push(p[0], p[1], p[2]);
  for (let i = 0; i < outline.length; i++)
    lensIdx.push(0, i + 1, ((i + 1) % outline.length) + 1);
  const lensGeo = new T.BufferGeometry();
  lensGeo.setAttribute("position", new T.Float32BufferAttribute(lensVerts, 3));
  lensGeo.setIndex(lensIdx);
  lensGeo.computeVertexNormals();

  // Top brow bar accent (flat horizontal top edge + upper corners, slim & refined!).
  const topBrow = [
    [-w + 0.012, h - 0.022, -0.008],
    [-w * 0.55, h + 0.002, 0.002],
    [0, h + 0.004, 0.004],
    [w * 0.55, h + 0.002, 0.002],
    [w - 0.012, h - 0.022, -0.008],
  ];

  for (const side of [-1, 1]) {
    const g = group(head, [side * 0.212, -0.012, 0.434]);
    g.rotation.y = side * 0.085;
    // Delicate thin silver lower & full metal rim.
    tube(g, palette.wireSilver, outline, 0.0075, true);
    // Subtle slim dark gunmetal upper browline bar (NOT thick cartoon black!).
    tube(g, palette.browBar, topBrow, 0.0105, false);
    mesh(g, lensGeo, palette.lens);
    // Straight slim gunmetal temple curving cleanly over the ear.
    tube(
      head,
      palette.browBar,
      [
        [side * 0.372, 0.048, 0.415],
        [side * 0.492, 0.052, 0.22],
        [side * 0.502, 0.022, 0.01],
        [side * 0.482, -0.058, -0.095],
      ],
      0.0095,
    );
  }
  // Delicate silver nose bridge.
  tube(
    head,
    palette.wireSilver,
    [
      [-0.048, 0.044, 0.44],
      [0, 0.056, 0.452],
      [0.048, 0.044, 0.44],
    ],
    0.0085,
  );
}

// Custom lofted cloth shell for the open sky-blue pinstripe overshirt!
// Smoothly drapes from sloped shoulders -> subtle A-line flare -> curved shirttail hem,
// with a natural open front framing the white tee and subtle vertical pleats on the back!
function buildOvershirtShell() {
  const cols = 42,
    rows = 16;
  const openHalfAngle = 0.31; // Open front gap framing the white crew tee (~0.18 wide).
  const verts = [],
    uvs = [],
    indices = [];

  for (let r = 0; r <= rows; r++) {
    const v = r / rows; // 0 = bottom hem, 1 = shoulder/neck top
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      // Sweep around from left front placket (+openHalfAngle) -> left side -> back (PI) -> right side -> right front placket (2PI - openHalfAngle).
      const a = openHalfAngle + u * (Math.PI * 2 - openHalfAngle * 2);
      const sin = Math.sin(a),
        cos = Math.cos(a);

      // Curved shirttail hem: dips lower in front (+z) and back (-z), rises gracefully at side seams (|x| near 1)!
      const sideFactor = sin * sin;
      const yBottom = -0.265 + sideFactor * 0.095;
      const yTop = 0.535 - sideFactor * 0.055; // Gentle natural shoulder slope!
      const y = yBottom + (yTop - yBottom) * v;

      // Natural tailored torso cross-section: slimmer chest tapering gently into shoulder & soft A-line hem flare!
      const flare = (1 - v) * 0.068;
      const shoulderPinch = Math.pow(Math.max(0, (v - 0.78) / 0.22), 1.6) * 0.085;
      // Subtle vertical cloth drape ripples on back & sides!
      const backWeight = Math.max(0, -cos);
      const pleat = backWeight * Math.sin(a * 6) * 0.009 * (1 - v * 0.65);

      const rx = (0.342 + flare - shoulderPinch) * (1 + pleat);
      const rz = (0.226 + flare * 0.78 - shoulderPinch * 0.6) * (1 + pleat);

      const x = sin * rx;
      const z = cos * rz;
      verts.push(x, y, z);
      uvs.push(u * 1.8, v);
    }
  }
  const stride = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c,
        b = a + 1,
        d = (r + 1) * stride + c,
        e = d + 1;
      indices.push(a, b, d, b, e, d);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted continuous sleeve with smooth upper-arm drape, subtle forearm fullness, and gathered cuff!
function buildSleeveGeometry() {
  const profile = [
    [0.0, -0.52],
    [0.078, -0.52], // Wrist cuff bottom
    [0.082, -0.45], // Wrist cuff top
    [0.104, -0.42], // Soft shirt fabric gather puff right above cuff!
    [0.106, -0.28], // Forearm drape
    [0.11, -0.1], // Upper sleeve
    [0.104, 0.02], // Shoulder seam
    [0.0, 0.05],
  ].map(([r, y]) => new T.Vector2(r, y));
  return new T.LatheGeometry(profile, 22);
}

function makeCowboyHat(head) {
  const hat = group(head, [0, 0.55, -0.02]);
  hat.rotation.x = -0.08;
  hat.name = "cowboy-hat";
  const brimGeo = new T.CylinderGeometry(0.84, 0.88, 0.055, 32, 1, false);
  const bp = brimGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i),
      y = bp.getY(i),
      z = bp.getZ(i);
    const curl =
      Math.pow(Math.abs(x) / 0.86, 2) * 0.24 -
      Math.pow(Math.abs(z) / 0.86, 2) * 0.06;
    bp.setXYZ(i, x * 0.92, y + curl, z * 1.06);
  }
  brimGeo.computeVertexNormals();
  mesh(hat, brimGeo, palette.hat, [0, 0, 0]);
  const crown = mesh(hat, new T.CylinderGeometry(0.36, 0.47, 0.42, 24), palette.hat, [0, 0.22, -0.01]);
  crown.scale.set(0.95, 1, 1.12);
  const band = mesh(hat, new T.CylinderGeometry(0.46, 0.48, 0.09, 24), palette.hatBand, [0, 0.06, -0.01]);
  band.scale.set(0.96, 1, 1.13);
  rounded(hat, palette.hatBuckle, [0.44, 0.06, 0.02], [0.04, 0.08, 0.09], 0.012);
  hat.visible = false;
  return hat;
}

function makeHeadphones(head) {
  const hp = group(head, [0, 0.02, 0]);
  hp.name = "headphones";
  const arc = mesh(hp, new T.TorusGeometry(0.56, 0.036, 10, 28, Math.PI), palette.headphone, [0, 0.07, 0]);
  arc.scale.set(1.02, 1.08, 1);
  for (const side of [-1, 1]) {
    const cup = mesh(hp, new T.CylinderGeometry(0.16, 0.16, 0.09, 18), palette.headphone, [side * 0.56, 0.0, 0.01]);
    cup.rotation.z = Math.PI / 2;
    const pad = mesh(hp, new T.TorusGeometry(0.13, 0.045, 8, 20), palette.headphonePad, [side * 0.51, 0.0, 0.01]);
    pad.rotation.y = Math.PI / 2;
  }
  hp.visible = false;
  return hp;
}

function makeHeadlamp(head) {
  const hl = group(head, [0, 0.14, 0.01]);
  hl.name = "headlamp";
  const strap = mesh(hl, new T.TorusGeometry(0.47, 0.026, 8, 28), "#2c3b44", [0, 0, 0]);
  strap.rotation.x = Math.PI / 2;
  strap.scale.set(0.97, 1.04, 1);
  strap.castShadow = false;
  const housing = rounded(hl, "#efe8d9", [0, 0.005, 0.475], [0.18, 0.11, 0.11], 0.025);
  housing.castShadow = false;
  const bezel = rounded(hl, "#2c3b44", [0, 0.005, 0.518], [0.15, 0.085, 0.032], 0.014);
  bezel.castShadow = false;
  const lensMat = new T.MeshStandardMaterial({
    color: "#fff4cc",
    emissive: "#ffcb6b",
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const lens = mesh(hl, new T.CylinderGeometry(0.036, 0.036, 0.024, 16), lensMat, [0, 0.005, 0.532]);
  lens.rotation.x = Math.PI / 2;
  lens.castShadow = false;
  hl.visible = false;
  return hl;
}

function makeSneaker(leg) {
  // Clean off-white low-top leather sneaker with rounded toe, flat cupsole & 3 neat laces.
  rounded(leg, palette.sneaker, [0, -0.96, 0.068], [0.275, 0.155, 0.445], 0.072);
  mesh(leg, new T.CylinderGeometry(0.13, 0.142, 0.11, 18), palette.sneaker, [0, -0.87, -0.042]);
  const tongue = rounded(leg, palette.sneaker, [0, -0.88, 0.09], [0.118, 0.1, 0.05], 0.02);
  tongue.rotation.x = -0.32;
  for (let row = 0; row < 3; row++) {
    rounded(
      leg,
      palette.sneakerLace,
      [0, -0.885 - row * 0.022, 0.105 + row * 0.045],
      [0.135, 0.016, 0.02],
      0.007,
    );
  }
  rounded(leg, palette.sneakerSole, [0, -1.06, 0.068], [0.295, 0.082, 0.468], 0.03);
}

export function makeHiker({ deferModel = false } = {}) {
  const root = new T.Group(),
    fallback = group(root, [0, 0, 0]),
    body = group(fallback, [0, 1.23, 0]);
  root.name = "Coan Chen — 3D Character";
  const legs = [],
    arms = [];

  // 1. Relaxed straight-leg stone-washed jeans (with subtle drape creases & ankle hem) + white sneakers!
  for (const side of [-1, 1]) {
    const leg = group(fallback, [side * 0.162, 1.15, 0]);
    ball(leg, palette.denim, [0, -0.02, 0], [0.165, 0.165, 0.165]);
    const jeanProfile = [
      [0, -0.89],
      [0.162, -0.89],
      [0.172, -0.83], // Subtle natural hem stack crease over sneaker
      [0.165, -0.72],
      [0.17, -0.52],
      [0.174, -0.26],
      [0.17, -0.04],
      [0, -0.04],
    ].map(([r, y]) => new T.Vector2(r, y));
    mesh(leg, new T.LatheGeometry(jeanProfile, 24), palette.denim);
    const hem = mesh(leg, new T.TorusGeometry(0.164, 0.01, 6, 22), palette.denimDark, [0, -0.87, 0]);
    hem.rotation.x = Math.PI / 2;
    // Pentagonal stitched denim back pockets positioned cleanly under the curved shirt hem!
    rounded(leg, palette.denimDark, [0, -0.18, -0.168], [0.165, 0.165, 0.018], 0.01);
    tube(
      leg,
      palette.denimStitch,
      [
        [-0.068, -0.125, -0.179],
        [0, -0.158, -0.179],
        [0.068, -0.125, -0.179],
      ],
      0.005,
    );
    makeSneaker(leg);
    finishPart(leg);
    legs.push(leg);
  }

  // 2. Torso: jeans waist + crisp white crew-neck tee + custom lofted open pinstripe overshirt!
  rounded(body, palette.denim, [0, -0.19, 0], [0.6, 0.28, 0.39], 0.11);
  tube(body, palette.denimDark, [[0, -0.11, 0.198], [0, -0.26, 0.198]], 0.007);

  // Inner white crew-neck T-shirt (draping cleanly inside the open shirt).
  const teeProfile = [
    [0, -0.19],
    [0.295, -0.19],
    [0.3, 0.16],
    [0.29, 0.44],
    [0.21, 0.54],
    [0, 0.54],
  ].map(([r, y]) => new T.Vector2(r, y));
  const teeMesh = mesh(body, new T.LatheGeometry(teeProfile, 26), palette.tee, [0, 0, 0.005], [0.98, 1, 0.67]);
  teeMesh.castShadow = true;
  const crewNeck = mesh(body, new T.TorusGeometry(0.15, 0.022, 8, 22), palette.tee, [0, 0.535, 0.025]);
  crewNeck.rotation.x = Math.PI / 2 + 0.14;
  // Warm smooth neck connecting head cleanly to shoulders.
  mesh(body, new T.CylinderGeometry(0.125, 0.142, 0.28, 20), palette.skin, [0, 0.66, 0.012]);

  // Custom continuous lofted open sky-blue pinstripe overshirt!
  mesh(body, buildOvershirtShell(), palette.shirt);

  // Crisp stitched front placket edges + 4 tiny white buttons on viewer-left placket!
  for (const side of [-1, 1]) {
    const px = side * 0.104;
    const placket = rounded(body, palette.shirtSolid, [px, 0.14, 0.218], [0.026, 0.76, 0.018], 0.006);
    placket.rotation.y = side * 0.18;
  }
  for (let b = 0; b < 4; b++) {
    ball(body, palette.shirtButton, [-0.104, 0.4 - b * 0.165, 0.232], [0.015, 0.015, 0.008]);
  }
  // Left chest patch pocket (sitting flush on the curved front shirt panel).
  const pocket = rounded(body, palette.shirt, [0.212, 0.24, 0.196], [0.148, 0.168, 0.018], 0.012);
  pocket.rotation.y = 0.44;
  const pocketHem = rounded(body, palette.shirtSolid, [0.215, 0.318, 0.202], [0.144, 0.014, 0.01], 0.004);
  pocketHem.rotation.y = 0.44;

  // Back yoke horizontal seam line across upper back.
  tube(
    body,
    palette.shirtSolid,
    [
      [-0.27, 0.39, -0.145],
      [-0.14, 0.405, -0.212],
      [0, 0.41, -0.228],
      [0.14, 0.405, -0.212],
      [0.27, 0.39, -0.145],
    ],
    0.008,
  );

  // Folded turned-down pointed shirt collar framing the neck naturally!
  const collarRing = mesh(
    body,
    new T.TorusGeometry(0.192, 0.042, 10, 26, Math.PI * 1.42),
    palette.shirt,
    [0, 0.545, -0.005],
  );
  collarRing.rotation.x = Math.PI / 2 + 0.08;
  collarRing.rotation.z = -Math.PI * 0.21;
  for (const side of [-1, 1]) {
    const lapel = rounded(body, palette.shirt, [side * 0.148, 0.52, 0.162], [0.135, 0.1, 0.026], 0.012);
    lapel.rotation.set(0.36, side * 0.44, side * -0.46);
  }
  finishPart(body);

  // 3. Arms: continuous sculpted sleeves with natural drape, cuff gathers, tiny cuff button & delicate open hands!
  const sleeveGeo = buildSleeveGeometry();
  for (const side of [-1, 1]) {
    const arm = group(body, [side * 0.292, 0.425, 0.0]);
    // Smooth sloped shoulder joint tucked seamlessly into the shirt shoulder!
    ball(arm, palette.sleeve, [0, 0.0, 0], [0.098, 0.092, 0.098]);
    const sleeveGroup = group(arm, [0, 0, 0]);
    sleeveGroup.rotation.z = side * 0.3;
    sleeveGroup.rotation.x = -0.05;
    mesh(sleeveGroup, sleeveGeo, palette.sleeve);
    // Crisp buttoned cuff ring + tiny white button on outer wrist.
    mesh(
      sleeveGroup,
      new T.CylinderGeometry(0.084, 0.08, 0.078, 18),
      palette.shirtSolid,
      [0, -0.495, 0],
    );
    ball(sleeveGroup, palette.shirtButton, [side * 0.084, -0.495, -0.012], [0.014, 0.014, 0.012]);

    // Delicate open-fingered hand extending smoothly out of the cuff.
    const hand = group(sleeveGroup, [0, -0.575, 0.006]);
    hand.rotation.z = side * -0.08;
    rounded(hand, palette.skin, [0, -0.018, 0], [0.118, 0.128, 0.074], 0.036);
    const thumb = mesh(
      hand,
      new T.CapsuleGeometry(0.022, 0.048, 5, 10),
      palette.skin,
      [side * -0.064, -0.028, 0.028],
    );
    thumb.rotation.z = side * -0.58;
    for (let f = 0; f < 4; f++) {
      const fx = (f - 1.5) * 0.026;
      const len = f === 1 || f === 2 ? 0.052 : 0.042;
      mesh(hand, new T.CapsuleGeometry(0.016, len, 4, 8), palette.skin, [fx, -0.095, 0.004]);
    }
    finishPart(arm);
    arms.push(arm);
  }
  sleeveGeo.dispose();

  // 4. Head: faithful 2.5-head chibi likeness with warm forehead, thin rectangular glasses & seamless hair!
  const head = group(body, [0, 1.125, 0.012]);
  head.scale.setScalar(0.92);
  const headBase = group(head);
  const headGeo = new T.SphereGeometry(1, 40, 28);
  const hp = headGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i),
      y = hp.getY(i),
      z = hp.getZ(i);
    const cheek = y < 0.05 && y > -0.62 ? 1 + Math.sin(((y + 0.62) / 0.67) * Math.PI) * 0.04 : 1;
    const chin = y < -0.52 ? 1 - (-0.52 - y) * 0.2 : 1;
    hp.setXYZ(i, x * 0.478 * cheek * chin, y * 0.545, z * 0.436 * cheek);
  }
  headGeo.computeVertexNormals();
  mesh(headBase, headGeo, palette.skin);

  for (const side of [-1, 1]) {
    // Ears positioned slightly lower & tucked behind temples.
    ball(headBase, palette.skin, [side * 0.475, -0.05, -0.015], [0.082, 0.125, 0.072]);
    ball(headBase, palette.skinShadow, [side * 0.498, -0.045, 0.036], [0.028, 0.064, 0.018]);
    ball(headBase, palette.blush, [side * 0.26, -0.132, 0.366], [0.07, 0.04, 0.015]);
    // Calm, friendly almond eyes.
    ball(headBase, palette.white, [side * 0.192, -0.016, 0.398], [0.088, 0.062, 0.02]);
    ball(headBase, palette.eye, [side * 0.188, -0.018, 0.416], [0.048, 0.052, 0.014]);
    ball(headBase, palette.white, [side * 0.172, 0.002, 0.429], [0.014, 0.015, 0.005]);
    tube(
      headBase,
      palette.hair,
      [
        [side * 0.118, 0.014, 0.41],
        [side * 0.192, 0.044, 0.405],
        [side * 0.272, 0.014, 0.378],
      ],
      0.012,
    );
    // Expressive straight-arched eyebrows sitting clearly above the slim rectangular glasses!
    tube(
      headBase,
      palette.eyebrow,
      [
        [side * 0.095, 0.146, 0.402],
        [side * 0.2, 0.166, 0.38],
        [side * 0.305, 0.144, 0.335],
      ],
      0.02,
    );
  }
  // Cute sculpted nose & calm closed-lip smile.
  ball(headBase, palette.skin, [0, -0.114, 0.44], [0.042, 0.05, 0.048]);
  tube(
    headBase,
    palette.mouth,
    [
      [-0.098, -0.232, 0.394],
      [0, -0.246, 0.412],
      [0.098, -0.228, 0.392],
    ],
    0.011,
  );
  makeHair(headBase);
  makeGlasses(headBase);
  finishPart(headBase);

  const hat = makeCowboyHat(head);
  const headphones = makeHeadphones(head);
  const headlamp = makeHeadlamp(head);
  root.userData = {
    body,
    head,
    legs,
    arms,
    hat,
    headphones,
    headlamp,
    fallback,
    glb: null,
    ready: Promise.resolve(false),
  };

  let modelRequested = false;
  root.userData.loadModel = () => {
    if (modelRequested || typeof window === "undefined") return root.userData.ready;
    modelRequested = true;
    root.userData.ready = loadCoanGlbAsset().then((gltf) => {
      if (!gltf) return false;
      const model = SkeletonUtils.clone(gltf.scene);
      model.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(model);
      const size = box.getSize(new T.Vector3());
      const scale = size.y > 0.1 ? TARGET_HEIGHT / size.y : 1.33;
      const modelWrap = new T.Group();
      modelWrap.name = "coan-glb";
      model.scale.setScalar(scale);
      model.position.set(0, -box.min.y * scale, 0);
      model.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (!m) return;
          // Keep skin & cotton fabrics softly matte under outdoor island lighting.
          if (typeof m.roughness === "number") m.roughness = Math.max(m.roughness, 0.52);
          if (typeof m.metalness === "number") m.metalness = Math.min(m.metalness, 0.15);
          m.needsUpdate = true;
        });
      });
      modelWrap.add(model);

      const bones = {};
      model.traverse((obj) => {
        if (obj.isBone && obj.name) bones[obj.name] = obj;
      });

      // Attach toggleable cowboy hat, radio headphones & night headlamp onto the rigged Head bone!
      let glbHat = null;
      let glbHeadphones = null;
      let glbHeadlamp = null;
      if (bones.Head) {
        glbHat = makeCowboyHat(bones.Head);
        glbHat.position.set(0, 0.365, -0.02);
        glbHat.rotation.set(-0.05, 0, 0);
        glbHat.scale.setScalar(0.42);
        glbHat.visible = Boolean(root.userData.hat?.visible);

        glbHeadphones = makeHeadphones(bones.Head);
        glbHeadphones.position.set(0, 0.195, -0.01);
        glbHeadphones.scale.setScalar(0.42);
        glbHeadphones.visible = Boolean(root.userData.headphones?.visible);

        glbHeadlamp = makeHeadlamp(bones.Head);
        glbHeadlamp.position.set(0, 0.295, 0.015);
        glbHeadlamp.scale.set(0.64, 0.62, 0.82);
        glbHeadlamp.visible = Boolean(root.userData.headlamp?.visible);
      }

      const mixer = new T.AnimationMixer(model);
      const clipByName = Object.fromEntries(gltf.animations.map((c) => [c.name, c]));
      const actions = {};
      if (clipByName.walk) {
        actions.walk = mixer.clipAction(clipByName.walk);
        actions.walk.setLoop(T.LoopRepeat, Infinity);
      }
      if (clipByName.sit) {
        actions.sit = mixer.clipAction(clipByName.sit);
        actions.sit.setLoop(T.LoopRepeat, Infinity);
      }
      for (const [key, clipName] of [
        ["wave", "salute"],
        ["jump", "jump"],
        ["sad", "sad"],
        ["hiphop", "hiphop"],
        ["stretch", "stretch"],
        ["dance", "dance"],
      ]) {
        if (clipByName[clipName]) {
          actions[key] = mixer.clipAction(clipByName[clipName]);
          actions[key].setLoop(T.LoopOnce, 1);
          actions[key].clampWhenFinished = true;
        }
      }

      // Capture the clean upright standing rest pose directly from 静止/base_basic_pbr.glb
      // across all 52 bones before any animation plays!
      const idlePose = Object.values(bones).map((bone) => ({
        bone,
        pos: bone.position.clone(),
        quat: bone.quaternion.clone(),
      }));

      root.add(modelWrap);
      fallback.visible = false;
      root.userData.glb = {
        modelWrap,
        model,
        mixer,
        actions,
        bones,
        idlePose,
        hat: glbHat,
        headphones: glbHeadphones,
        headlamp: glbHeadlamp,
        activeClip: null,
        lastMocapElapsed: null,
      };
      return true;
    });
    return root.userData.ready;
  };
  if (!deferModel) root.userData.loadModel();

  return root;
}

export function setHikerHat(root, visible) {
  const show = Boolean(visible);
  if (root?.userData?.hat) root.userData.hat.visible = show;
  if (root?.userData?.glb?.hat) root.userData.glb.hat.visible = show;
}

export function setHikerHeadphones(root, visible) {
  const show = Boolean(visible);
  if (root?.userData?.headphones) root.userData.headphones.visible = show;
  if (root?.userData?.glb?.headphones) root.userData.glb.headphones.visible = show;
}

export function setHikerHeadlamp(root, visible) {
  const show = Boolean(visible);
  if (root?.userData?.headlamp) root.userData.headlamp.visible = show;
  if (root?.userData?.glb?.headlamp) root.userData.glb.headlamp.visible = show;
}

export const HIKER_ACTION_DURATION = Object.freeze({
  wave: 2.83,
  jump: 2.02,
  sad: 2.8,
  hiphop: 13.77,
  sit: Infinity,
  stretch: 8.87,
  dance: 15.2,
  glasses: 1.15,
  typing: 2.2,
  bow: 1.6,
  stargaze: 2.6,
  listen: 2.4,
});

const MOCAP_ACTIONS = new Set([
  "wave",
  "jump",
  "sad",
  "hiphop",
  "sit",
  "stretch",
  "dance",
]);

function switchGlbClip(glb, name, fade = 0.2, timeScale = 1) {
  if (!glb.actions[name] || glb.activeClip === name) return;
  const prev = glb.activeClip ? glb.actions[glb.activeClip] : null;
  const next = glb.actions[name];
  if (fade <= 0 || !prev || prev === next) {
    glb.mixer.stopAllAction();
    next.reset().setEffectiveTimeScale(timeScale).setEffectiveWeight(1).play();
  } else {
    next.reset().setEffectiveTimeScale(timeScale).setEffectiveWeight(1).play();
    prev.crossFadeTo(next, fade, false);
  }
  glb.activeClip = name;
}

function restoreIdlePose(glb) {
  for (const entry of glb.idlePose) {
    entry.bone.position.copy(entry.pos);
    entry.bone.quaternion.copy(entry.quat);
  }
}

function animateGlbRig(
  root,
  glb,
  time,
  speed,
  reduced,
  action,
  { idleTime = 0, slope = 0, onAir = false, dt = null },
) {
  const { mixer, actions, bones } = glb;
  if (glb.headphones) glb.headphones.visible = onAir || action?.type === "listen";
  if (glb.hat) glb.hat.visible = Boolean(root.userData.hat?.visible);

  const isSit = action?.type === "sit" && Boolean(actions.sit);
  const isMocapAction =
    isSit ||
    (!reduced && action && MOCAP_ACTIONS.has(action.type) && Boolean(actions[action.type]));
  const isWalking = !reduced && !isMocapAction && speed > 0.05;
  const instant = reduced || dt === null;

  // Always start from the clean full-skeleton standing snapshot so no additive rotation
  // or resampled missing track can EVER accumulate across frames!
  restoreIdlePose(glb);

  if (isMocapAction) {
    const key = action.type;
    const rate = key === "jump" ? 1.2 : 1;
    const restarted =
      glb.activeClip === key &&
      typeof glb.lastMocapElapsed === "number" &&
      action.elapsed < glb.lastMocapElapsed - 0.1;
    if (glb.activeClip !== key || restarted) {
      if (restarted) glb.activeClip = null;
      switchGlbClip(glb, key, instant ? 0 : 0.18, rate);
    }
    glb.lastMocapElapsed = action.elapsed;
    if (instant) {
      const act = actions[key];
      const dur = act.getClip().duration;
      act.time =
        key === "sit"
          ? reduced
            ? 0.4
            : (action.elapsed * rate) % dur
          : Math.min(action.elapsed * rate, dur - 0.01);
      mixer.update(0);
    } else {
      actions[key].setEffectiveTimeScale(rate);
      mixer.update(dt);
    }
  } else {
    glb.lastMocapElapsed = null;
    if (isWalking && actions.walk) {
      if (glb.activeClip !== "walk") {
        switchGlbClip(glb, "walk", instant ? 0 : 0.14);
      }
      if (instant) {
        actions.walk.time = (time * 1.15) % actions.walk.getClip().duration;
        mixer.update(0);
      } else {
        mixer.update(dt * (0.9 + speed * 0.45));
      }
    } else {
      if (glb.activeClip) {
        mixer.stopAllAction();
        glb.activeClip = null;
      }
      // Subtle organic breathing on the clean standing pose.
      if (!reduced && bones.Spine1) {
        const breath = Math.sin(idleTime * 1.9);
        bones.Spine1.rotation.x += breath * 0.018;
      }
    }
  }

  // Refresh world matrices from base pose/mixer output before applying additive model-space pose overlays!
  root.updateMatrixWorld(true);

  if (!isMocapAction && !action && !reduced && speed < 0.05 && idleTime > 1.5 && bones.Head) {
    applyModelSpaceDelta(root, bones.Head, 0, 1, 0, Math.sin(idleTime * 0.65) * 0.14);
  }
  if (isWalking && slope > 0.2 && bones.Spine1) {
    applyModelSpaceDelta(root, bones.Spine1, 1, 0, 0, Math.min(0.18, slope * 0.3) * speed);
  }

  // Reduced-motion static greeting uses clean salute frame if available.
  if (reduced && (action?.type === "wave" || action?.type === "jump") && actions.wave) {
    switchGlbClip(glb, "wave", 0);
    actions.wave.time = 1.35;
    mixer.update(0);
    return;
  }

  if (!action || isMocapAction || !Object.hasOwn(HIKER_ACTION_DURATION, action.type)) return;
  const dur = HIKER_ACTION_DURATION[action.type];
  const progress = Number.isFinite(dur) ? Math.max(0, Math.min(1, action.elapsed / dur)) : 0.5;
  if (progress >= 1) return;
  const envelope = Math.min(1, progress / 0.18, (1 - progress) / 0.2);
  const ease = reduced ? 1 : envelope * envelope * (3 - 2 * envelope);

  if (action.type === "glasses") {
    applyModelSpaceDelta(root, bones.RightArm, -1, 0, 0, 0.95 * ease);
    applyModelSpaceDelta(root, bones.RightArm, 0, 0, -1, 0.3 * ease);
    root.updateMatrixWorld(true);
    applyModelSpaceDelta(root, bones.RightForeArm, -1, 0, 0, 1.15 * ease);
    applyModelSpaceDelta(root, bones.Head, -1, 0, 0, 0.06 * ease);
  } else if (action.type === "typing") {
    const tap = reduced ? 0 : Math.sin(progress * Math.PI * 16) * 0.12;
    applyModelSpaceDelta(root, bones.LeftArm, -1, 0, 0, (0.72 + tap) * ease);
    applyModelSpaceDelta(root, bones.RightArm, -1, 0, 0, (0.72 - tap) * ease);
    root.updateMatrixWorld(true);
    applyModelSpaceDelta(root, bones.LeftForeArm, -1, 0, 0, (0.85 - tap) * ease);
    applyModelSpaceDelta(root, bones.RightForeArm, -1, 0, 0, (0.85 + tap) * ease);
    applyModelSpaceDelta(root, bones.Head, 1, 0, 0, 0.16 * ease);
  } else if (action.type === "bow") {
    applyModelSpaceDelta(root, bones.Spine1, 1, 0, 0, 0.34 * ease);
    applyModelSpaceDelta(root, bones.Head, 1, 0, 0, 0.14 * ease);
  } else if (action.type === "stargaze") {
    applyModelSpaceDelta(root, bones.Head, -1, 0, 0, 0.34 * ease);
    if (!reduced) {
      applyModelSpaceDelta(root, bones.Head, 0, 1, 0, Math.sin(progress * Math.PI * 2) * 0.22 * ease);
    }
  } else if (action.type === "listen") {
    const groove = reduced ? 0 : Math.sin(progress * Math.PI * 6);
    applyModelSpaceDelta(root, bones.Head, 0, 0, 1, groove * 0.12 * ease);
    applyModelSpaceDelta(root, bones.Spine1, 0, 0, 1, groove * 0.05 * ease);
  }
}

export function animateHiker(
  root,
  time,
  speed,
  reduced = false,
  action = null,
  { idleTime = 0, slope = 0, onAir = false, dt = null } = {},
) {
  const { body, head, legs, arms, headphones, glb } = root.userData;
  const walk = reduced ? 0 : speed,
    phase = time * 9;
  legs[0].rotation.x = Math.sin(phase) * 0.44 * walk;
  legs[1].rotation.x = -Math.sin(phase) * 0.44 * walk;
  arms[0].rotation.x = -Math.sin(phase) * 0.34 * walk;
  arms[1].rotation.x = Math.sin(phase) * 0.34 * walk;
  body.position.y = 1.23 + Math.abs(Math.sin(phase)) * 0.05 * walk;
  body.rotation.x =
    !reduced && walk > 0.1 && slope > 0.2 ? Math.min(0.24, slope * 0.38) * walk : 0;
  arms.forEach((arm) => {
    arm.rotation.z = 0;
  });
  head.rotation.set(0, 0, 0);
  if (headphones) headphones.visible = onAir || action?.type === "listen";

  if (!action && !reduced && speed < 0.05 && idleTime > 1.5) {
    head.rotation.y = Math.sin(idleTime * 0.65) * 0.15;
    body.position.y = 1.23 + Math.sin(idleTime * 1.8) * 0.011;
  }

  let jumpHeight = 0;
  if (action && Object.hasOwn(HIKER_ACTION_DURATION, action.type)) {
    const dur = HIKER_ACTION_DURATION[action.type];
    const progress = Number.isFinite(dur)
      ? Math.max(0, Math.min(1, action.elapsed / dur))
      : 0.5;
    if (progress < 1) {
      const envelope = Number.isFinite(dur)
        ? Math.min(1, progress / 0.18, (1 - progress) / 0.2)
        : 1;
      const ease = reduced ? 1 : envelope * envelope * (3 - 2 * envelope);

      if (action.type === "wave" || (reduced && action.type === "jump")) {
        arms[1].rotation.x = -0.2 * ease;
        arms[1].rotation.z =
          (2.25 + (reduced ? 0 : Math.sin(progress * Math.PI * 8) * 0.2)) * ease;
        head.rotation.z = reduced ? 0 : -0.07 * ease;
      } else if (action.type === "jump") {
        const flight = Math.max(0, Math.min(1, (progress - 0.15) / 0.7));
        const arc = 4 * flight * (1 - flight);
        // GLB jump already has mocap crouch + hop in Hips.Y; add gentle airborne lift while keeping Node fallback exact.
        jumpHeight = glb ? arc * 0.26 : arc * 0.72;
        arms[0].rotation.z = -jumpHeight * 0.65;
        arms[1].rotation.z = jumpHeight * 0.65;
        body.position.y -=
          progress < 0.15 ? Math.sin((progress / 0.15) * Math.PI) * 0.07 : 0;
      } else if (action.type === "sad") {
        head.rotation.x = 0.28 * ease;
        body.rotation.x = 0.12 * ease;
        head.rotation.z = (reduced ? 0 : Math.sin(progress * Math.PI * 4) * 0.08) * ease;
      } else if (action.type === "sit") {
        legs[0].rotation.x = -1.35;
        legs[1].rotation.x = -1.35;
        body.position.y = 0.88;
      } else if (action.type === "stretch") {
        const sway = reduced ? 0 : Math.sin(progress * Math.PI * 4);
        arms[0].rotation.z = (-0.5 + sway * 0.35) * ease;
        arms[1].rotation.z = (0.5 + sway * 0.35) * ease;
        head.rotation.z = sway * 0.12 * ease;
      } else if (action.type === "dance" || action.type === "hiphop") {
        const beat = reduced ? 0 : Math.sin(progress * Math.PI * 16);
        arms[0].rotation.z = (-0.8 + beat * 0.45) * ease;
        arms[1].rotation.z = (0.8 - beat * 0.45) * ease;
        body.position.y = 1.23 + Math.abs(beat) * 0.06 * ease;
        head.rotation.z = beat * 0.12 * ease;
      } else if (action.type === "glasses") {
        arms[1].rotation.x = -1.72 * ease;
        arms[1].rotation.z = -0.35 * ease;
        head.rotation.x = -0.07 * ease;
        head.rotation.z = -0.05 * ease;
      } else if (action.type === "typing") {
        const tap = reduced ? 0 : Math.sin(progress * Math.PI * 16) * 0.15;
        arms[0].rotation.x = (-1.12 + tap) * ease;
        arms[1].rotation.x = (-1.12 - tap) * ease;
        arms[0].rotation.z = 0.24 * ease;
        arms[1].rotation.z = -0.24 * ease;
        head.rotation.x = 0.14 * ease;
      } else if (action.type === "bow") {
        body.rotation.x = 0.4 * ease;
        arms[0].rotation.z = -0.45 * ease;
        arms[1].rotation.z = 0.45 * ease;
        head.rotation.x = 0.14 * ease;
      } else if (action.type === "stargaze") {
        head.rotation.x = -0.4 * ease;
        head.rotation.y = reduced ? 0 : Math.sin(progress * Math.PI * 2) * 0.22 * ease;
        arms[0].rotation.z = -0.15 * ease;
        arms[1].rotation.z = 0.15 * ease;
      } else if (action.type === "listen") {
        const groove = reduced ? 0 : Math.sin(progress * Math.PI * 6);
        head.rotation.z = groove * 0.14 * ease;
        body.position.y = 1.23 + Math.abs(groove) * 0.03 * ease;
      }
    }
  }

  if (glb) {
    animateGlbRig(root, glb, time, speed, reduced, action, {
      idleTime,
      slope,
      onAir,
      dt,
    });
  }

  return jumpHeight;
}
