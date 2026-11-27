import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  HIKER_ACTION_DURATION,
  animateHiker,
  makeHiker,
  setHikerHat,
} from "./avatar.js";
import { categories, themes } from "./content.js";
import { buildLandmark } from "./landmarks.js";
import {
  CAMERA_LIMITS,
  SPAWN,
  WALK_RADIUS,
  findRoute,
  portalAt,
  slideStep,
} from "./navigation.js";
import {
  ball,
  climbingCliff,
  cloudCluster,
  cyl,
  group,
  mat,
  mesh,
  pine,
  rock,
  rod,
  roundTree,
  torus,
  trailPost,
} from "./models.js";
import {
  CLIFF,
  PEAK,
  POOL,
  TAU,
  TRAIL,
  TRAIL_HALF_WIDTH,
  groundHeight,
  mountainWeight,
  outlineRadius,
  slopeAt,
  smoothstep,
  trailInfo,
} from "./terrain.js";

export { groundHeight };

// Scenic southern cliff-edge sitting spot overlooking the open sea of clouds!
const EDGE_ANGLE = 1.48;
const EDGE_R = outlineRadius(EDGE_ANGLE);
const EDGE_SEAT = {
  approach: [
    Math.cos(EDGE_ANGLE) * (EDGE_R - 2.3),
    Math.sin(EDGE_ANGLE) * (EDGE_R - 2.3),
  ],
  seat: [
    Math.cos(EDGE_ANGLE) * (EDGE_R - 0.18),
    Math.sin(EDGE_ANGLE) * (EDGE_R - 0.18),
  ],
  // Face outward over the cloud sea: (sin(yaw), cos(yaw)) == (cos(EDGE_ANGLE), sin(EDGE_ANGLE)).
  yaw: Math.atan2(Math.cos(EDGE_ANGLE), Math.sin(EDGE_ANGLE)),
};

export function getSecondarySites() {
  const sites = [];
  categories.forEach((c, catIndex) => {
    for (const sec of c.secondaryLandmarks || []) {
      sites.push({ ...sec, categoryIndex: catIndex });
    }
  });
  return sites;
}

const randFactory =
  (seed = 42) =>
  () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

export function buildObstacleMap() {
  const random = randFactory(83),
    trees = [],
    secondarySites = getSecondarySites();
  const allSites = [...categories, ...secondarySites];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * TAU + (random() - 0.5) * 0.16;
    const edge = outlineRadius(a);
    const band = i % 3 === 0 ? 0.56 + random() * 0.24 : 0.77 + random() * 0.17;
    const r = edge * band;
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    if (Math.hypot(x - POOL.x, z - POOL.z) < POOL.r + 1.2) continue;
    if (Math.hypot(x - CLIFF.x, z - CLIFF.z) < CLIFF.r + 1.2) continue;
    if (Math.hypot(x - PEAK.x, z - PEAK.z) < PEAK.flat + 0.65) continue;
    if (Math.hypot(x - SPAWN[0], z - SPAWN[1]) < 2.2) continue;
    if (
      Math.hypot(x - EDGE_SEAT.seat[0], z - EDGE_SEAT.seat[1]) < 2.6 ||
      Math.hypot(x - EDGE_SEAT.approach[0], z - EDGE_SEAT.approach[1]) < 2.2
    )
      continue;
    if (trailInfo(x, z).d < TRAIL_HALF_WIDTH + 0.85) continue;
    if (
      allSites.some(
        (c) =>
          Math.hypot(x - c.position[0], z - c.position[1]) < 2.35 ||
          Math.hypot(x - c.arrival[0], z - c.arrival[1]) < 1.9,
      )
    )
      continue;
    const mw = mountainWeight(x, z);
    trees.push({
      x,
      z,
      r: 0.4,
      scale: (mw > 0.25 ? 0.68 : 0.76) + random() * 0.42,
      kind: mw > 0.18 || i % 3 === 0 ? "pine" : "round",
    });
  }
  return {
    trees,
    obstacles: [
      { ...POOL, r: POOL.r + 0.25 },
      { ...CLIFF, r: CLIFF.r + 0.15 },
      ...categories.map((c, i) => ({
        x: c.position[0],
        z: c.position[1],
        r: i === 2 ? 0.95 : 1.38,
      })),
      ...secondarySites.map((s) => ({
        x: s.position[0],
        z: s.position[1],
        r: 1.15,
      })),
      ...trees.map((t) => ({ x: t.x, z: t.z, r: t.r })),
    ],
  };
}

function mergeScenery(root) {
  root.updateMatrixWorld(true);
  const groups = new Map();
  root.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    const list = groups.get(o.material) || [];
    const geo = o.geometry.index
      ? o.geometry.toNonIndexed()
      : o.geometry.clone();
    geo.applyMatrix4(o.matrixWorld);
    list.push(geo);
    groups.set(o.material, list);
  });
  root.clear();
  for (const [material, geos] of groups) {
    const geometry = mergeGeometries(geos, false);
    if (geometry) {
      const m = new T.Mesh(geometry, material);
      m.castShadow = !material.transparent;
      m.receiveShadow = true;
      root.add(m);
    }
    geos.forEach((g) => g.dispose());
  }
}

function buildTopGeometry() {
  const sectors = 120,
    rings = 44;
  const verts = [0, groundHeight(0, 0), 0],
    uvs = [0.5, 0.5],
    indices = [];
  for (let j = 1; j <= rings; j++) {
    const f = j / rings;
    for (let i = 0; i < sectors; i++) {
      const a = (i / sectors) * TAU,
        r = f * outlineRadius(a),
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      verts.push(x, groundHeight(x, z), z);
      uvs.push(x / 30 + 0.5, z / 30 + 0.5);
    }
  }
  for (let i = 0; i < sectors; i++)
    indices.push(0, 1 + ((i + 1) % sectors), 1 + i);
  for (let j = 1; j < rings; j++)
    for (let i = 0; i < sectors; i++) {
      const a = 1 + (j - 1) * sectors + i,
        b = 1 + (j - 1) * sectors + ((i + 1) % sectors),
        c = 1 + j * sectors + i,
        d = 1 + j * sectors + ((i + 1) % sectors);
      indices.push(a, b, c, b, d, c);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geo.setAttribute(
    "color",
    new T.Float32BufferAttribute(new Float32Array(verts.length), 3),
  );
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function paintTerrain(geo, themeData) {
  const pos = geo.attributes.position,
    col = geo.attributes.color;
  const cGrassLow = new T.Color(themeData.grassLow),
    cGrassHigh = new T.Color(themeData.grassHigh),
    cTrail = new T.Color(themeData.trailColor),
    cRock = new T.Color(themeData.rockColor),
    cRim = new T.Color(themeData.cliffColor),
    tmp = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i);
    const patch = 0.5 + 0.5 * Math.sin(x * 0.42 + 0.6) * Math.cos(z * 0.38);
    tmp.copy(cGrassLow).lerp(cGrassHigh, patch * 0.72);
    const mw = mountainWeight(x, z);
    const sl = slopeAt(x, z);
    const rockMix = Math.min(
      1,
      Math.max(
        smoothstep(0.45, 0.88, sl) * 0.9,
        smoothstep(0.32, 0.95, mw) * 0.52,
      ),
    );
    tmp.lerp(cRock, rockMix);
    const edgeRatio = Math.hypot(x, z) / outlineRadius(Math.atan2(z, x));
    if (edgeRatio > 0.93) {
      tmp.lerp(cRim, smoothstep(0.93, 1.0, edgeRatio) * 0.78);
    }
    const ti = trailInfo(x, z);
    if (ti.d < TRAIL_HALF_WIDTH + 0.38) {
      const tw =
        1 - smoothstep(TRAIL_HALF_WIDTH * 0.72, TRAIL_HALF_WIDTH + 0.38, ti.d);
      tmp.lerp(cTrail, tw * 0.9);
    }
    col.setXYZ(i, tmp.r, tmp.g, tmp.b);
  }
  col.needsUpdate = true;
}

function buildUndersideGeometry() {
  const sectors = 60;
  const levels = [
    { scale: 0.996, y: 0.0, jitter: 0.0 },
    { scale: 0.975, y: -1.1, jitter: 0.28 },
    { scale: 0.84, y: -2.8, jitter: 0.56 },
    { scale: 0.62, y: -4.9, jitter: 0.62 },
    { scale: 0.36, y: -7.1, jitter: 0.45 },
    { scale: 0.14, y: -8.6, jitter: 0.2 },
  ];
  const verts = [],
    indices = [];
  for (let l = 0; l < levels.length; l++) {
    const lv = levels[l];
    for (let i = 0; i < sectors; i++) {
      const a = (i / sectors) * TAU;
      const baseR = outlineRadius(a);
      const crag =
        lv.jitter *
        (0.55 * Math.sin(a * 7 + l * 1.9) + 0.45 * Math.cos(a * 11 - l * 1.3));
      const r = Math.max(0.2, baseR * lv.scale + crag);
      const x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      const y =
        l === 0
          ? groundHeight(Math.cos(a) * baseR, Math.sin(a) * baseR) - 0.04
          : lv.y + crag * 0.45;
      verts.push(x, y, z);
    }
  }
  const tipIndex = levels.length * sectors;
  verts.push(0.2, -9.4, -0.3);
  for (let l = 0; l < levels.length - 1; l++) {
    for (let i = 0; i < sectors; i++) {
      const next = (i + 1) % sectors;
      const a = l * sectors + i,
        b = l * sectors + next,
        c = (l + 1) * sectors + i,
        d = (l + 1) * sectors + next;
      indices.push(a, c, b, b, c, d);
    }
  }
  const lastRow = (levels.length - 1) * sectors;
  for (let i = 0; i < sectors; i++) {
    indices.push(lastRow + i, tipIndex, lastRow + ((i + 1) % sectors));
  }
  const indexed = new T.BufferGeometry();
  indexed.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  indexed.setIndex(indices);
  const flat = indexed.toNonIndexed();
  flat.computeVertexNormals();
  indexed.dispose();
  return flat;
}

function buildMiniIslet(grassMat, rockMat, pineMat, trunkMat, scale = 1, seed = 1) {
  const g = new T.Group();
  const spire = new T.ConeGeometry(1.55 * scale, 3.2 * scale, 7);
  spire.rotateX(Math.PI);
  const m = mesh(g, spire, rockMat, [0, -1.6 * scale, 0]);
  m.rotation.y = seed;
  m.castShadow = false;
  const cap = new T.CylinderGeometry(1.48 * scale, 1.56 * scale, 0.36 * scale, 7);
  const capMesh = mesh(g, cap, grassMat, [0, 0.1 * scale, 0]);
  capMesh.rotation.y = seed;
  capMesh.castShadow = false;
  pine(g, 0.15 * scale, 0.25 * scale, -0.1 * scale, 0.52 * scale, pineMat, trunkMat);
  if (scale > 0.85) {
    pine(g, -0.55 * scale, 0.24 * scale, 0.3 * scale, 0.38 * scale, pineMat, trunkMat);
  }
  return g;
}

export function createIsland(
  container,
  {
    onReady,
    onArrive,
    onLeave,
    onMove,
    onTheme,
    onBoundary,
    onAction,
    onSelectProject,
    onArriveSecondary,
    onHatChange,
  } = {},
) {
  const isMobile = innerWidth < 700;
  const renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.45 : 1.7));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = themes.dawn.exposure;
  renderer.shadowMap.enabled = !isMobile;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  renderer.domElement.setAttribute(
    "aria-label",
    "可拖动环顾的三维浮岛，点击地面行走，点击作品工作台悬浮图标查看作品，点击人物挥手，空格轻跳",
  );
  renderer.domElement.tabIndex = 0;

  const scene = new T.Scene();
  scene.background = new T.Color(themes.dawn.fogColor);
  scene.fog = new T.Fog(themes.dawn.fogColor, 62, 148);

  const camera = new T.PerspectiveCamera(
    isMobile ? 54 : 38,
    innerWidth / innerHeight,
    0.1,
    240,
  );
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.9, -0.8);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.rotateSpeed = 0.65;
  controls.zoomSpeed = 0.7;
  controls.minDistance = CAMERA_LIMITS.minDistance;
  controls.maxDistance = CAMERA_LIMITS.maxDistance;
  controls.minPolarAngle = CAMERA_LIMITS.minPolar;
  controls.maxPolarAngle = CAMERA_LIMITS.maxPolar;

  // Sky dome shader.
  const skyMat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new T.Color(themes.dawn.skyTop) },
      uMid: { value: new T.Color(themes.dawn.skyMid) },
      uBottom: { value: new T.Color(themes.dawn.skyBottom) },
      uSunDir: { value: new T.Vector3(...themes.dawn.sunDir).normalize() },
      uSunColor: { value: new T.Color(themes.dawn.sunColor) },
      uSunStrength: { value: 1.0 },
    },
    vertexShader: `varying vec3 vDir;
      void main(){
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `uniform vec3 uTop, uMid, uBottom, uSunDir, uSunColor;
      uniform float uSunStrength;
      varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uBottom, uMid, smoothstep(0.42, 0.62, h));
        col = mix(col, uTop, smoothstep(0.58, 0.92, h));
        float sd = max(0.0, dot(d, normalize(uSunDir)));
        float halo = pow(sd, 9.0) * 0.42 + pow(sd, 96.0) * 0.75;
        col += uSunColor * halo * uSunStrength;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  scene.add(new T.Mesh(new T.SphereGeometry(165, 32, 20), skyMat));

  // Lights.
  const hemi = new T.HemisphereLight(
    themes.dawn.hemiSky,
    themes.dawn.hemiGround,
    themes.dawn.hemiIntensity,
  );
  scene.add(hemi);
  const sun = new T.DirectionalLight(themes.dawn.sunColor, themes.dawn.sunIntensity);
  sun.position.set(14, 24, -18);
  sun.castShadow = !isMobile;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -20,
    right: 20,
    top: 20,
    bottom: -20,
    near: 1,
    far: 70,
  });
  sun.shadow.normalBias = 0.035;
  sun.shadow.bias = -0.00014;
  sun.shadow.radius = 4;
  scene.add(sun);
  const fill = new T.DirectionalLight(themes.dawn.fillColor, themes.dawn.fillIntensity);
  fill.position.set(-14, 10, 16);
  scene.add(fill);

  // Sea of clouds shader plane.
  const cloudSeaMat = new T.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBase: { value: new T.Color(themes.dawn.cloudBase) },
      uShadow: { value: new T.Color(themes.dawn.cloudShadow) },
      uLit: { value: new T.Color(themes.dawn.cloudLit) },
      uFog: { value: new T.Color(themes.dawn.fogColor) },
    },
    vertexShader: `varying vec3 vWorld;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `uniform float uTime;
      uniform vec3 uBase, uShadow, uLit, uFog;
      varying vec3 vWorld;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      float fbm(vec2 p){
        float v = 0.0, a = 0.52;
        for(int i = 0; i < 4; i++){ v += a * noise(p); p *= 2.03; a *= 0.5; }
        return v;
      }
      void main(){
        vec2 p = vWorld.xz * 0.055;
        float n1 = fbm(p + vec2(uTime * 0.022, -uTime * 0.012));
        float n2 = fbm(p * 1.9 - vec2(uTime * 0.014, uTime * 0.018) + n1 * 0.7);
        float billow = smoothstep(0.24, 0.82, n1 * 0.62 + n2 * 0.38);
        vec3 col = mix(uShadow, uBase, smoothstep(0.15, 0.65, billow));
        col = mix(col, uLit, smoothstep(0.62, 0.95, billow) * 0.82);
        float r = length(vWorld.xz);
        float under = 1.0 - smoothstep(4.0, 17.5, r);
        col = mix(col, uShadow * 0.88, under * 0.42);
        float far = smoothstep(38.0, 115.0, r);
        col = mix(col, uFog, far * 0.88);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const cloudSea = new T.Mesh(
    new T.PlaneGeometry(330, 330).rotateX(-Math.PI / 2),
    cloudSeaMat,
  );
  cloudSea.position.y = -11.8;
  scene.add(cloudSea);

  // Floating island top + underside rock strata.
  const landGeo = buildTopGeometry();
  paintTerrain(landGeo, themes.dawn);
  const land = new T.Mesh(
    landGeo,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.02 }),
  );
  land.receiveShadow = true;
  scene.add(land);

  const cliffMat = new T.MeshStandardMaterial({
    color: themes.dawn.cliffColor,
    roughness: 0.94,
    flatShading: true,
    side: T.DoubleSide,
  });
  const underside = new T.Mesh(buildUndersideGeometry(), cliffMat);
  underside.receiveShadow = false;
  underside.castShadow = false;
  scene.add(underside);

  const rootGroup = new T.Group();
  const rootMat = new T.MeshStandardMaterial({
    color: themes.dawn.trunkColor,
    roughness: 0.92,
  });
  const rngRoot = randFactory(311);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + rngRoot() * 0.22;
    const r = outlineRadius(a) * (0.9 + rngRoot() * 0.06);
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    const yTop = groundHeight(x, z) - 0.55;
    const len = 1.3 + rngRoot() * 2.1;
    const vine = rod(
      rootGroup,
      rootMat,
      [x, yTop, z],
      [x * 0.96, yTop - len, z * 0.96],
      0.04 + rngRoot() * 0.03,
    );
    vine.castShadow = false;
  }
  scene.add(rootGroup);

  // High-altitude spring pool, stream, and waterfall into the clouds.
  const poolMat = new T.MeshStandardMaterial({
    color: themes.dawn.poolColor,
    roughness: 0.18,
    metalness: 0.14,
  });
  const poolY = groundHeight(POOL.x, POOL.z) + 0.14;
  const pool = mesh(
    scene,
    new T.CircleGeometry(POOL.r * 1.05, 36).rotateX(-Math.PI / 2),
    poolMat,
    [POOL.x, poolY, POOL.z],
  );
  pool.castShadow = false;

  const streamPts = [
    new T.Vector3(POOL.x + 0.4, poolY + 0.02, POOL.z + 0.4),
    new T.Vector3(10.4, groundHeight(10.4, -0.5) + 0.06, -0.5),
    new T.Vector3(12.6, groundHeight(12.6, 1.35) + 0.05, 1.35),
  ];
  const streamMesh = new T.Mesh(
    new T.TubeGeometry(new T.CatmullRomCurve3(streamPts), 18, 0.36, 6, false),
    poolMat,
  );
  streamMesh.scale.y = 0.22;
  streamMesh.position.y = poolY * 0.78;
  streamMesh.castShadow = false;
  scene.add(streamMesh);

  const waterfallMat = new T.ShaderMaterial({
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new T.Color(themes.dawn.waterfallColor) },
    },
    vertexShader: `varying vec2 vUv;
      void main(){
        vUv = uv;
        vec3 p = position;
        p.z += sin(vUv.y * 3.14159) * 0.25;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main(){
        float streak1 = sin(vUv.x * 26.0 + sin(vUv.y * 10.0 - uTime * 3.2)) * 0.5 + 0.5;
        float streak2 = sin(vUv.x * 14.0 - vUv.y * 16.0 + uTime * 4.4) * 0.5 + 0.5;
        float foam = smoothstep(0.42, 0.9, streak1 * 0.55 + streak2 * 0.45);
        float edge = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        float fade = smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.93, vUv.y);
        vec3 c = mix(uColor * 0.88, vec3(1.0), foam * 0.68);
        gl_FragColor = vec4(c, (0.64 + foam * 0.32) * edge * fade);
      }`,
  });
  const wfYTop = groundHeight(12.6, 1.35) + 0.06;
  const wfHeight = wfYTop - -11.8;
  const waterfall = new T.Mesh(new T.PlaneGeometry(1.3, wfHeight, 6, 18), waterfallMat);
  waterfall.position.set(13.05, wfYTop - wfHeight * 0.5, 1.55);
  waterfall.rotation.y = Math.PI * 0.36;
  scene.add(waterfall);

  const cloudPuffMat = new T.MeshStandardMaterial({
    color: themes.dawn.cloudLit,
    emissive: themes.dawn.cloudBase,
    emissiveIntensity: 0.14,
    roughness: 0.96,
  });
  const mistPuffs = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const puff = ball(
      scene,
      cloudPuffMat,
      [13.35 + Math.cos(a) * 0.75, -11.35 + (i % 2) * 0.36, 1.7 + Math.sin(a) * 0.75],
      [1.05, 0.62, 1.05],
    );
    puff.castShadow = false;
    puff.receiveShadow = false;
    mistPuffs.push(puff);
  }

  // Theme-reactive shared scenery materials.
  const pineMat = new T.MeshStandardMaterial({ color: themes.dawn.pineColor, roughness: 0.88 });
  const treeMatA = new T.MeshStandardMaterial({ color: themes.dawn.treeColors[0], roughness: 0.88 });
  const treeMatB = new T.MeshStandardMaterial({ color: themes.dawn.treeColors[1], roughness: 0.88 });
  const rockMat = new T.MeshStandardMaterial({ color: themes.dawn.rockColor, roughness: 0.92, flatShading: true });
  const flowerMats = themes.dawn.flowerColors.map(
    (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.82 }),
  );
  const lanternGlowMat = new T.MeshStandardMaterial({
    color: "#fff3c4",
    emissive: "#ffb84d",
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });

  // Static merged scenery.
  const { trees, obstacles } = buildObstacleMap();
  const secondarySites = getSecondarySites();
  const scenery = new T.Group();
  scene.add(scenery);

  trees.forEach((t) => {
    const y = groundHeight(t.x, t.z);
    if (t.kind === "pine") pine(scenery, t.x, y - 0.05, t.z, t.scale, pineMat, rootMat);
    else roundTree(scenery, t.x, y - 0.05, t.z, t.scale, [treeMatA, treeMatB], rootMat);
  });

  climbingCliff(scenery, CLIFF.x, groundHeight(CLIFF.x, CLIFF.z) - 0.2, CLIFF.z, cliffMat);

  const rngRock = randFactory(217);
  for (let i = 0; i < 38; i++) {
    const a = (i / 38) * TAU + rngRock() * 0.1;
    const r = outlineRadius(a) * (0.91 + rngRock() * 0.05);
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    const s = 0.26 + rngRock() * 0.34;
    if (Math.hypot(x - EDGE_SEAT.seat[0], z - EDGE_SEAT.seat[1]) < 2.4) continue;
    const m = rock(scenery, rockMat, [x, groundHeight(x, z) + s * 0.15, z], [s * 1.1, s * 0.58, s * 0.9]);
    m.rotation.set(i * 0.7, i * 0.5, 0.2);
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.3;
    const r = 2.4 + rngRock() * 2.5;
    const x = PEAK.x + Math.cos(a) * r,
      z = PEAK.z + Math.sin(a) * r;
    if (trailInfo(x, z).d < TRAIL_HALF_WIDTH + 0.55) continue;
    const s = 0.34 + rngRock() * 0.42;
    const m = rock(scenery, rockMat, [x, groundHeight(x, z) + s * 0.1, z], [s * 1.15, s * 0.75, s * 0.95]);
    m.rotation.set(i, i * 0.6, 0.3);
  }

  const stoneMat = new T.MeshStandardMaterial({ color: "#b7b2a6", roughness: 0.94 });
  for (let i = 4; i < TRAIL.length - 4; i += 6) {
    const p = TRAIL[i];
    const stone = cyl(
      scenery,
      stoneMat,
      [p.x, groundHeight(p.x, p.z) + 0.025, p.z],
      [0.24 + (i % 3) * 0.04, 0.045, 0.19],
    );
    stone.rotation.y = i * 0.8;
    stone.castShadow = false;
  }
  for (let i = 10; i < TRAIL.length - 10; i += 20) {
    const p = TRAIL[i];
    const dirX = p.x - PEAK.x,
      dirZ = p.z - PEAK.z,
      len = Math.hypot(dirX, dirZ) || 1;
    const px = p.x + (dirX / len) * 0.72,
      pz = p.z + (dirZ / len) * 0.72;
    trailPost(scenery, px, groundHeight(px, pz) - 0.02, pz, lanternGlowMat, rootMat);
  }

  const rngPlant = randFactory(16);
  const plantCount = isMobile ? 105 : 195;
  const allSites = [...categories, ...secondarySites];
  for (let i = 0; i < plantCount; i++) {
    const a = rngPlant() * TAU;
    const r = 2.4 + rngPlant() * (outlineRadius(a) - 4.2);
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    if (
      Math.hypot(x - POOL.x, z - POOL.z) < POOL.r + 0.9 ||
      Math.hypot(x - CLIFF.x, z - CLIFF.z) < CLIFF.r + 0.8 ||
      mountainWeight(x, z) > 0.45 ||
      trailInfo(x, z).d < TRAIL_HALF_WIDTH + 0.45 ||
      allSites.some(
        (c) =>
          Math.hypot(x - c.arrival[0], z - c.arrival[1]) < 1.35 ||
          Math.hypot(x - c.position[0], z - c.position[1]) < 1.9,
      )
    )
      continue;
    const y = groundHeight(x, z);
    if (i % 4 === 0) {
      const f = group(scenery, [x, y, z]),
        height = 0.16 + rngPlant() * 0.16;
      rod(f, treeMatA, [0, 0, 0], [0, height, 0], 0.012);
      ball(f, flowerMats[i % 3], [0, height + 0.02, 0], [0.065, 0.04, 0.065]);
    } else if (i % 4 === 1) {
      ball(scenery, treeMatB, [x, y + 0.11, z], [0.16, 0.18, 0.15]);
    } else {
      const leaf = ball(scenery, treeMatA, [x, y + 0.14, z], [0.04, 0.2, 0.085]);
      leaf.rotation.z = 0.35;
      leaf.rotation.y = rngPlant() * TAU;
    }
  }
  mergeScenery(scenery);

  // Floating mini-islets & drifting clouds.
  const floatingIslets = [];
  for (const [x, y, z, s, seed] of [
    [-19.2, -1.8, -5.8, 1.05, 0.4],
    [18.8, -0.7, -8.5, 0.92, 1.9],
    [17.2, -2.5, 9.6, 0.72, 3.2],
  ]) {
    const islet = buildMiniIslet(treeMatA, cliffMat, pineMat, rootMat, s, seed);
    islet.position.set(x, y, z);
    islet.userData = { baseY: y, phase: seed };
    scene.add(islet);
    floatingIslets.push(islet);
  }

  const driftingClouds = [];
  const cloudCount = isMobile ? 10 : 18;
  const rngCloud = randFactory(509);
  for (let i = 0; i < cloudCount; i++) {
    const a = (i / cloudCount) * TAU + rngCloud() * 0.35;
    const dist = 19.0 + rngCloud() * 26;
    const y = -9.2 + rngCloud() * 5.2;
    const scale = 1.05 + rngCloud() * 1.4;
    const c = cloudCluster(scene, cloudPuffMat, scale, i);
    c.position.set(Math.cos(a) * dist, y, Math.sin(a) * dist);
    c.rotation.y = rngCloud() * TAU;
    c.userData = { angle: a, dist, baseY: y, speed: 0.008 + rngCloud() * 0.012 };
    driftingClouds.push(c);
  }

  // Stars & fireflies.
  const starGeo = new T.BufferGeometry(),
    starPos = [];
  const rngStar = randFactory(901);
  for (let i = 0; i < 950; i++) {
    const theta = rngStar() * TAU;
    const phi = Math.acos(0.08 + rngStar() * 0.92);
    const R = 138;
    starPos.push(
      R * Math.sin(phi) * Math.cos(theta),
      R * Math.cos(phi),
      R * Math.sin(phi) * Math.sin(theta),
    );
  }
  starGeo.setAttribute("position", new T.Float32BufferAttribute(starPos, 3));
  const starMat = new T.PointsMaterial({
    color: "#f4f7ff",
    size: 0.95,
    sizeAttenuation: true,
    transparent: true,
    opacity: themes.dawn.starOpacity,
    depthWrite: false,
    fog: false,
  });
  scene.add(new T.Points(starGeo, starMat));

  const sparkGeo = new T.BufferGeometry(),
    sparkPos = [];
  const rngSpark = randFactory(77);
  for (let i = 0; i < 160; i++) {
    const a = rngSpark() * TAU,
      r = rngSpark() * 12.5;
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    sparkPos.push(x, groundHeight(x, z) + 0.5 + rngSpark() * 3.2, z);
  }
  sparkGeo.setAttribute("position", new T.Float32BufferAttribute(sparkPos, 3));
  const sparkMat = new T.PointsMaterial({
    color: themes.dawn.fireflyColor,
    size: 0.09,
    transparent: true,
    opacity: themes.dawn.fireflyOpacity,
    depthWrite: false,
  });
  const sparkles = new T.Points(sparkGeo, sparkMat);
  scene.add(sparkles);

  // Build 5 personal landmarks (4 primary + secondary comedy stage).
  const textureLoader = new T.TextureLoader();
  const propRoot = new T.Group();
  scene.add(propRoot);
  const campLights = [];
  const landmarkControllers = [];
  let codingDeskCtrl = null,
    summitCtrl = null,
    radioCtrl = null;

  categories.forEach((c, i) => {
    const ctrl = buildLandmark(c.landmark, {
      category: c,
      index: i,
      lanternMat: lanternGlowMat,
      textureLoader,
    });
    const cy = groundHeight(...c.position);
    ctrl.group.position.set(c.position[0], cy, c.position[1]);
    ctrl.group.rotation.y = [0.42, 0.12, -0.35, -0.52][i] ?? 0;
    ctrl.group.traverse((o) => {
      if (o.isMesh && o.userData.category === undefined) o.userData.category = i;
    });
    propRoot.add(ctrl.group);
    landmarkControllers.push(ctrl);
    if (c.landmark === "coding-desk") codingDeskCtrl = ctrl;
    if (c.landmark === "summit-observatory") summitCtrl = ctrl;
    if (c.landmark === "radio-cabin") radioCtrl = ctrl;
    const light = new T.PointLight("#ffd691", 0, 9.5, 1.5);
    light.position.set(c.position[0], cy + 2.3, c.position[1]);
    scene.add(light);
    campLights.push(light);
  });

  const secondaryControllers = [];
  secondarySites.forEach((sec, sIdx) => {
    const ctrl = buildLandmark(sec.landmark, {
      category: categories[sec.categoryIndex],
      index: sec.categoryIndex,
      lanternMat: lanternGlowMat,
      textureLoader,
    });
    const cy = groundHeight(...sec.position);
    ctrl.group.position.set(sec.position[0], cy, sec.position[1]);
    ctrl.group.rotation.y = -0.82;
    ctrl.group.traverse((o) => {
      if (o.isMesh) {
        o.userData.category = sec.categoryIndex;
        o.userData.secondaryIndex = sIdx;
        o.userData.secondaryId = sec.id;
        o.userData.secondarySlug = sec.slug;
      }
    });
    propRoot.add(ctrl.group);
    secondaryControllers.push({ sec, ctrl });
  });

  // Clickable handcrafted cantilevered wooden cliffside deck on the southern rim for "坐岛边"!
  // Engineered to match coan.glb's exact sit-pose geometry:
  // - Palms rest flush on rear planks (z = -0.38..-0.54, deckTopY = sy + 0.14)
  // - Hips sit squarely on cozy woven mat (z = 0.0)
  // - Deck ends at z = +0.34 so knees (z = +0.47) & sneakers (z = +0.58) dangle freely over the cloud sea!
  {
    const [sx, sz] = EDGE_SEAT.seat;
    const sy = groundHeight(sx, sz);
    const ledge = group(propRoot, [sx, sy, sz]);
    ledge.rotation.y = EDGE_SEAT.yaw;
    const plankMatA = mat("#ba8e60", { roughness: 0.85 });
    const plankMatB = mat("#ad8154", { roughness: 0.88 });
    const beamMat = mat("#6f5239", { roughness: 0.9 });
    const cushionMat = mat("#e8d8c0", { roughness: 0.92 });
    const cushionStripe = mat("#c67953", { roughness: 0.9 });
    const mugMat = mat("#f6f2e8", { roughness: 0.4 });

    // 4 individual weathered timber planks cantilevered slightly over the cliff rim (z: -0.74 to +0.34).
    const plankZs = [-0.6, -0.32, -0.04, 0.22];
    plankZs.forEach((pz, idx) => {
      const p = mesh(
        ledge,
        new T.BoxGeometry(2.2, 0.075, 0.24),
        idx % 2 === 0 ? plankMatA : plankMatB,
        [0, 0.102, pz],
      );
      p.castShadow = true;
      p.receiveShadow = true;
    });

    // Under-deck stringers + angled cliffside timber support braces anchored into the rock face.
    for (const bx of [-0.76, 0.76]) {
      mesh(ledge, new T.BoxGeometry(0.12, 0.12, 1.06), beamMat, [bx, 0.01, -0.2]);
      const post = mesh(ledge, new T.BoxGeometry(0.11, 0.56, 0.11), beamMat, [bx, -0.26, -0.45]);
      post.castShadow = false;
      const brace = mesh(ledge, new T.BoxGeometry(0.09, 0.76, 0.09), beamMat, [bx, -0.22, -0.04]);
      brace.rotation.x = 0.84;
      brace.castShadow = false;
    }

    // Cozy flat woven sitting mat right where Coan sits (flush at topY ≈ 0.15).
    mesh(ledge, new T.BoxGeometry(1.18, 0.025, 0.74), cushionMat, [0, 0.15, -0.18]);
    mesh(ledge, new T.BoxGeometry(1.18, 0.028, 0.08), cushionStripe, [0, 0.151, 0.08]);
    mesh(ledge, new T.BoxGeometry(1.18, 0.028, 0.08), cushionStripe, [0, 0.151, -0.44]);

    // Warm cliffside lantern + little enamel coffee mug beside him on the deck!
    mesh(ledge, new T.CylinderGeometry(0.06, 0.072, 0.15, 10), lanternGlowMat, [0.88, 0.215, -0.18]);
    mesh(ledge, new T.CylinderGeometry(0.08, 0.08, 0.025, 10), beamMat, [0.88, 0.15, -0.18]);
    mesh(ledge, new T.ConeGeometry(0.105, 0.075, 10), beamMat, [0.88, 0.32, -0.18]);
    mesh(ledge, new T.CylinderGeometry(0.042, 0.038, 0.09, 12), mugMat, [0.7, 0.185, 0.08]);

    ledge.traverse((o) => {
      if (o.isMesh) o.userData.edgeSeat = true;
    });
  }

  // Glowing arrival beacons for primary + secondary landmarks.
  const beacons = [];
  const secondaryBeacons = [];
  function makeBeacon([x, z], color = "#fff3bc") {
    const y = groundHeight(x, z);
    const root = group(scene, [x, y + 0.06, z]);
    const ring = torus(
      root,
      mat(color, {
        emissive: "#f4d88b",
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.9,
      }),
      [0, 0, 0],
      0.58,
      0.024,
    );
    ring.rotation.x = -Math.PI / 2;
    const disk = mesh(
      root,
      new T.CircleGeometry(0.56, 36).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        color: "#fff0b6",
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      }),
      [0, 0.005, 0],
    );
    const motes = [];
    for (let k = 0; k < 6; k++) {
      const orb = ball(
        root,
        mat("#fff4cd", { emissive: "#ffe9a5", emissiveIntensity: 1.1 }),
        [Math.cos(k) * 0.52, 0.2 + k * 0.08, Math.sin(k) * 0.52],
        [0.03, 0.03, 0.03],
      );
      orb.castShadow = false;
      motes.push(orb);
    }
    return { root, ring, disk, motes };
  }
  categories.forEach((c) => beacons.push(makeBeacon(c.arrival)));
  secondarySites.forEach((s) => secondaryBeacons.push(makeBeacon(s.arrival, "#ffd8b8")));

  const labels = [...document.querySelectorAll(".camp-label")];
  const secondaryLabels = [...document.querySelectorAll(".landmark-label")];

  // Player avatar + headlamp SpotLight + soft light cone.
  const player = makeHiker();
  scene.add(player);
  const headlamp = new T.SpotLight("#ffe8b0", 0, 14, Math.PI * 0.24, 0.65, 1.35);
  headlamp.position.set(0, 2.15, 0.28);
  const headlampTarget = new T.Object3D();
  headlampTarget.position.set(0, 0.7, 5.2);
  player.add(headlamp, headlampTarget);
  headlamp.target = headlampTarget;

  const beamGeo = new T.ConeGeometry(1.15, 4.2, 16, 1, true);
  beamGeo.translate(0, -2.1, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beamMat = new T.MeshBasicMaterial({
    color: "#ffe7a8",
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
  });
  const headlampBeam = new T.Mesh(beamGeo, beamMat);
  headlampBeam.position.set(0, 2.15, 0.28);
  headlampBeam.rotation.x = 0.28;
  player.add(headlampBeam);

  let playerPosition = [...SPAWN];
  player.position.set(SPAWN[0], groundHeight(...SPAWN) + 0.06, SPAWN[1]);
  player.rotation.y = 0.22;
  const shadow = mesh(
    scene,
    new T.CircleGeometry(0.45, 28).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: "#2c3d38",
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    }),
    [SPAWN[0], groundHeight(...SPAWN) + 0.025, SPAWN[1]],
  );
  shadow.castShadow = false;

  const targetMarker = torus(
    scene,
    new T.MeshBasicMaterial({
      color: "#fff6d3",
      transparent: true,
      opacity: 0.9,
    }),
    [0, 0, 0],
    0.22,
    0.025,
  );
  targetMarker.rotation.x = -Math.PI / 2;
  targetMarker.visible = false;

  let theme = "dawn",
    path = [],
    near = -1,
    nearSecondary = -1,
    targetCamp = -1,
    targetSecondary = -1,
    goingToSit = false,
    moveSpeed = 0,
    targetYaw = 0.22,
    walkTime = 0,
    idleTime = 0,
    nextIdleGlasses = 8.5,
    frame = 0,
    lastTime = performance.now(),
    isOverview = false,
    overviewAnimation = null,
    followTarget = null,
    action = null,
    hatOn = false,
    onAir = false;
  const keys = new Set(),
    keyStarted = new Map(),
    keyReleaseAt = new Map(),
    touchDirection = [0, 0],
    reduced = matchMedia("(prefers-reduced-motion: reduce)"),
    raycaster = new T.Raycaster(),
    pointer = new T.Vector2();
  let pointerDown = null,
    dragging = false,
    hoverCategory = -1,
    hoverSecondary = -1,
    hoverProjectSlug = null;

  function resetCamera(animate = true) {
    followTarget = null;
    const narrow = innerWidth < 700,
      distance = narrow ? 66 : Math.max(41, 47 / camera.aspect);
    controls.minDistance = narrow ? 32 : CAMERA_LIMITS.minDistance;
    controls.maxDistance = narrow
      ? 80
      : Math.max(CAMERA_LIMITS.maxDistance, 56 / camera.aspect);
    const targetLook = new T.Vector3(0, 0.9, -0.8);
    const targetPos = new T.Vector3(17, 17.5, 33)
      .normalize()
      .multiplyScalar(distance)
      .add(targetLook);
    if (animate && !reduced.matches)
      overviewAnimation = {
        from: camera.position.clone(),
        to: targetPos,
        fromTarget: controls.target.clone(),
        toTarget: targetLook,
        start: performance.now(),
      };
    else {
      camera.position.copy(targetPos);
      controls.target.copy(targetLook);
      controls.update();
    }
    isOverview = true;
  }
  resetCamera(false);

  // Smoothly pan camera focus onto a point (e.g. a camp when navigating from bottom bar)
  // so the character and destination stay visible in the open side of the viewport!
  function focusPoint([x, z], { zoom = false } = {}) {
    const y = groundHeight(x, z) + 1.1;
    // Blend gently with island center so the island silhouette stays balanced.
    const look = new T.Vector3(x * 0.68, y * 0.72 + 0.4, z * 0.68);
    followTarget = look;
    isOverview = false;
    if (reduced.matches) {
      const offset = camera.position.clone().sub(controls.target);
      controls.target.copy(look);
      camera.position.copy(look).add(offset);
      controls.update();
      return;
    }
    if (zoom) {
      const dir = camera.position.clone().sub(controls.target).normalize();
      const targetDist = Math.min(controls.getDistance(), innerWidth < 700 ? 54 : 33);
      overviewAnimation = {
        from: camera.position.clone(),
        to: look.clone().addScaledVector(dir, targetDist),
        fromTarget: controls.target.clone(),
        toTarget: look,
        start: performance.now(),
      };
    }
  }

  function beginSitAtEdge({ silent = false } = {}) {
    path = [];
    targetCamp = -1;
    targetSecondary = -1;
    goingToSit = false;
    keys.clear();
    keyStarted.clear();
    keyReleaseAt.clear();
    touchDirection.fill(0);
    targetMarker.visible = false;
    moveSpeed = 0;
    playerPosition = [...EDGE_SEAT.seat];
    targetYaw = EDGE_SEAT.yaw;
    action = { type: "sit", elapsed: 0 };
    focusPoint(EDGE_SEAT.seat, { zoom: true });
    container.dataset.action = "sit";
    if (!silent) onAction?.("sit", reduced.matches);
  }

  function travelToEdgeSeat() {
    if (document.querySelector("dialog[open]")) return false;
    // Toggle off if already sitting on the edge: stand up and step back safely inside the rim.
    if (action?.type === "sit") {
      action = null;
      goingToSit = false;
      playerPosition = [...EDGE_SEAT.approach];
      container.dataset.action = "idle";
      return true;
    }
    if (reduced.matches) {
      beginSitAtEdge();
      return true;
    }
    const dist = Math.hypot(
      playerPosition[0] - EDGE_SEAT.approach[0],
      playerPosition[1] - EDGE_SEAT.approach[1],
    );
    if (dist < 1.1) {
      beginSitAtEdge();
      return true;
    }
    targetCamp = -1;
    targetSecondary = -1;
    goingToSit = true;
    focusPoint(EDGE_SEAT.seat);
    const ok = moveTo(EDGE_SEAT.approach, "sit");
    if (!ok) {
      goingToSit = false;
      beginSitAtEdge();
    }
    return true;
  }

  function performAction(type, { silent = false, faceCamera = true } = {}) {
    if (type === "sit") return travelToEdgeSeat();
    if (
      !Object.hasOwn(HIKER_ACTION_DURATION, type) ||
      (!silent && document.querySelector("dialog[open]"))
    )
      return false;
    goingToSit = false;
    if (action?.type === "sit") {
      playerPosition = [...EDGE_SEAT.approach];
    }
    if (!silent) {
      path = [];
      keys.clear();
      keyStarted.clear();
      keyReleaseAt.clear();
      touchDirection.fill(0);
      targetMarker.visible = false;
      moveSpeed = 0;
    }
    action = { type, elapsed: 0 };
    if (faceCamera) {
      targetYaw = Math.atan2(
        camera.position.x - player.position.x,
        camera.position.z - player.position.z,
      );
    }
    container.dataset.action = type;
    if (!silent) onAction?.(type, reduced.matches);
    return true;
  }

  function setHat(visible) {
    hatOn = Boolean(visible);
    setHikerHat(player, hatOn);
    container.dataset.hat = String(hatOn);
    onHatChange?.(hatOn);
    return hatOn;
  }

  function setOnAir(playing) {
    onAir = Boolean(playing);
    radioCtrl?.setOnAir?.(onAir);
    container.dataset.onAir = String(onAir);
  }

  function moveTo(destination, source = "scene") {
    if (action?.type === "sit") {
      playerPosition = [...EDGE_SEAT.approach];
      action = null;
    }
    const route = findRoute(playerPosition, destination, obstacles);
    if (!route.length) {
      onBoundary?.("这里太陡了走不过去，沿着山路或草地绕一下吧。");
      return false;
    }
    if (source === "scene") {
      targetCamp = -1;
      targetSecondary = -1;
      goingToSit = false;
    }
    action = null;
    path = route;
    targetMarker.position.set(
      route.at(-1)[0],
      groundHeight(...route.at(-1)) + 0.065,
      route.at(-1)[1],
    );
    targetMarker.visible = true;
    onMove?.(source);
    return true;
  }

  function triggerCampArrivalEffect(index) {
    landmarkControllers[index]?.onArrive?.();
    const lm = categories[index]?.landmark;
    if (reduced.matches) return;
    if (lm === "coding-desk") performAction("typing", { silent: true, faceCamera: false });
    else if (lm === "summit-observatory") performAction("stargaze", { silent: true, faceCamera: false });
    else if (lm === "radio-cabin") performAction("listen", { silent: true, faceCamera: false });
  }

  function travelTo(index, { source = "scene", focus = true } = {}) {
    if (index < 0 || index >= categories.length) return;
    const destination = categories[index].arrival;
    if (focus) focusPoint(categories[index].position);
    if (portalAt(playerPosition, [categories[index]]) === 0) {
      targetCamp = -1;
      targetSecondary = -1;
      onMove?.(source);
      near = index;
      triggerCampArrivalEffect(index);
      onArrive?.(index);
      return;
    }
    targetCamp = index;
    targetSecondary = -1;
    moveTo(destination, source === "scene" ? "camp" : source);
  }

  function travelToSecondary(secIndex, { source = "scene" } = {}) {
    const sec = secondarySites[secIndex];
    if (!sec) return;
    focusPoint(sec.position);
    if (portalAt(playerPosition, [sec]) === 0) {
      targetCamp = -1;
      targetSecondary = -1;
      onMove?.(source);
      nearSecondary = secIndex;
      secondaryControllers[secIndex]?.ctrl.onArrive?.();
      if (!reduced.matches) performAction("bow", { silent: true });
      onArriveSecondary?.(sec);
      return;
    }
    targetCamp = -1;
    targetSecondary = secIndex;
    moveTo(sec.arrival, source === "scene" ? "secondary" : source);
  }

  function cast(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      (-(e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
  }

  const canvas = renderer.domElement;
  canvas.addEventListener("pointerdown", (e) => {
    pointerDown = { x: e.clientX, y: e.clientY, id: e.pointerId };
    dragging = false;
    overviewAnimation = null;
    followTarget = null;
    isOverview = false;
  });
  canvas.addEventListener("pointermove", (e) => {
    if (
      pointerDown &&
      Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y) > 6
    )
      dragging = true;
    if (pointerDown) return;
    cast(e);
    const hit = raycaster.intersectObjects(propRoot.children, true)[0];
    hoverCategory = hit?.object.userData.secondaryIndex !== undefined ? -1 : (hit?.object.userData.category ?? -1);
    hoverSecondary = hit?.object.userData.secondaryIndex ?? -1;
    hoverProjectSlug = hit?.object.userData.projectSlug ?? null;
    const hoverEdgeSeat = Boolean(hit?.object.userData.edgeSeat);
    codingDeskCtrl?.setHoveredSlug?.(hoverProjectSlug);
    const avatarHover = raycaster.intersectObject(player, true).length > 0;
    canvas.style.cursor =
      hoverProjectSlug || hoverCategory >= 0 || hoverSecondary >= 0 || hoverEdgeSeat || avatarHover
        ? "pointer"
        : "grab";
    if (hoverProjectSlug) {
      canvas.title = `点击查看作品：${hit.object.userData.projectTitle}`;
    } else if (hoverEdgeSeat) {
      canvas.title = "点击走到岛边坐下看云海";
    } else if (canvas.title) {
      canvas.removeAttribute("title");
    }
  });
  canvas.addEventListener("pointerup", (e) => {
    if (!pointerDown || pointerDown.id !== e.pointerId) return;
    const moved =
      dragging ||
      Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y) > 6;
    pointerDown = null;
    dragging = false;
    if (moved || e.button === 2) return;
    cast(e);
    const prop = raycaster.intersectObjects(propRoot.children, true)[0];
    const avatarHit = raycaster.intersectObject(player, true)[0];
    if (avatarHit && (!prop || avatarHit.distance < prop.distance)) {
      performAction("wave");
      return;
    }
    if (prop) {
      const { projectSlug, category, secondaryIndex, edgeSeat } = prop.object.userData;
      if (edgeSeat) {
        travelToEdgeSeat();
        return;
      }
      if (projectSlug) {
        codingDeskCtrl?.pulseSlug?.(projectSlug);
        focusPoint(categories[category].position, { zoom: true });
        onSelectProject?.(category, projectSlug);
        return;
      }
      if (secondaryIndex !== undefined) {
        travelToSecondary(secondaryIndex);
        return;
      }
      if (category !== undefined) {
        travelTo(category);
        return;
      }
    }
    const hit = raycaster.intersectObject(land)[0];
    if (hit) moveTo([hit.point.x, hit.point.z]);
    else onBoundary?.("浮岛之外是云海，在岛上探索就好。");
  });
  canvas.addEventListener("pointercancel", () => {
    pointerDown = null;
    dragging = false;
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  controls.addEventListener("start", () => {
    overviewAnimation = null;
    followTarget = null;
  });

  const handleKey = (e, down) => {
    if (!down) {
      const key = e.key.toLowerCase();
      keys.delete(key);
      keyStarted.delete(key);
      keyReleaseAt.delete(key);
      return;
    }
    if (
      document.querySelector("dialog[open]") ||
      e.target.closest?.("#work") ||
      e.target.closest?.("button, a, summary") ||
      /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey
    )
      return;
    const key = e.key.toLowerCase();
    if (
      e.code === "Space" &&
      e.target === canvas &&
      document.body.classList.contains("exploring")
    ) {
      e.preventDefault();
      if (!e.repeat) performAction("jump");
      return;
    }
    if (
      [
        "w",
        "a",
        "s",
        "d",
        "arrowup",
        "arrowleft",
        "arrowdown",
        "arrowright",
      ].includes(key)
    ) {
      e.preventDefault();
      if (!keys.has(key)) onMove?.();
      if (!keys.has(key)) keyStarted.set(key, performance.now());
      keyReleaseAt.delete(key);
      keys.add(key);
      if (action?.type === "sit") playerPosition = [...EDGE_SEAT.approach];
      action = null;
      goingToSit = false;
      path = [];
      targetMarker.visible = false;
    }
  };
  window.addEventListener("keydown", (e) => handleKey(e, true));
  window.addEventListener("keyup", (e) => handleKey(e, false));
  window.addEventListener("blur", () => {
    action = null;
    keys.clear();
    touchDirection.fill(0);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      action = null;
      keys.clear();
      touchDirection.fill(0);
    }
  });

  function setTheme(id) {
    const t = themes[id];
    if (!t) return;
    theme = id;
    skyMat.uniforms.uTop.value.set(t.skyTop);
    skyMat.uniforms.uMid.value.set(t.skyMid);
    skyMat.uniforms.uBottom.value.set(t.skyBottom);
    skyMat.uniforms.uSunDir.value.set(...t.sunDir).normalize();
    skyMat.uniforms.uSunColor.value.set(t.sunColor);
    skyMat.uniforms.uSunStrength.value = id === "night" ? 0.35 : 1.0;

    sun.color.set(t.sunColor);
    sun.intensity = t.sunIntensity;
    sun.position
      .set(...t.sunDir)
      .normalize()
      .multiplyScalar(34);
    sun.position.y = Math.max(sun.position.y, 12);
    hemi.color.set(t.hemiSky);
    hemi.groundColor.set(t.hemiGround);
    hemi.intensity = t.hemiIntensity;
    fill.color.set(t.fillColor);
    fill.intensity = t.fillIntensity;
    renderer.toneMappingExposure = t.exposure;

    scene.background.set(t.fogColor);
    scene.fog.color.set(t.fogColor);

    cloudSeaMat.uniforms.uBase.value.set(t.cloudBase);
    cloudSeaMat.uniforms.uShadow.value.set(t.cloudShadow);
    cloudSeaMat.uniforms.uLit.value.set(t.cloudLit);
    cloudSeaMat.uniforms.uFog.value.set(t.fogColor);

    cloudPuffMat.color.set(t.cloudLit);
    cloudPuffMat.emissive.set(t.cloudBase);
    cloudPuffMat.emissiveIntensity = id === "night" ? 0.25 : 0.14;

    paintTerrain(landGeo, t);
    cliffMat.color.set(t.cliffColor);
    rockMat.color.set(t.rockColor);
    rootMat.color.set(t.trunkColor);
    pineMat.color.set(t.pineColor);
    treeMatA.color.set(t.treeColors[0]);
    treeMatB.color.set(t.treeColors[1]);
    t.flowerColors.forEach((c, i) => flowerMats[i]?.color.set(c));
    poolMat.color.set(t.poolColor);
    waterfallMat.uniforms.uColor.value.set(t.waterfallColor);

    starMat.opacity = t.starOpacity;
    sparkMat.color.set(t.fireflyColor);
    sparkMat.opacity = t.fireflyOpacity;
    lanternGlowMat.emissiveIntensity = id === "night" ? 2.5 : id === "dusk" ? 1.25 : 0.45;
    const campIntensity = id === "night" ? 4.2 : id === "dusk" ? 1.2 : 0;
    campLights.forEach((l) => {
      l.intensity = campIntensity;
    });
    headlamp.intensity = t.headlampIntensity;
    beamMat.opacity = id === "night" ? 0.14 : id === "dusk" ? 0.04 : 0;

    container.dataset.theme = id;
    onTheme?.(id);
  }
  setTheme("dawn");

  let wasNarrow = innerWidth < 700;
  function resize() {
    const narrow = innerWidth < 700;
    camera.aspect = innerWidth / innerHeight;
    camera.fov = narrow ? 54 : 38;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio, narrow ? 1.45 : 1.7));
    controls.maxDistance = narrow
      ? 80
      : Math.max(CAMERA_LIMITS.maxDistance, 56 / camera.aspect);
    if (narrow !== wasNarrow || isOverview) {
      resetCamera(false);
      wasNarrow = narrow;
    }
  }
  window.addEventListener("resize", resize);

  const vec = new T.Vector3();
  const prevTarget = new T.Vector3();
  let viewOffset = 0,
    viewOffsetX = 0,
    lastViewKey = "";

  const api = {
    travelTo,
    travelToSecondary,
    focusLandmark: (index) => {
      if (categories[index]) focusPoint(categories[index].position);
    },
    setTheme,
    performAction,
    toggleHat: () => setHat(!hatOn),
    setHat,
    setOnAir,
    celebrateAllVisited: () => {
      summitCtrl?.celebrate?.();
      if (!reduced.matches) performAction("hiphop", { silent: true });
    },
    overview: () => resetCamera(true),
    stop: () => {
      if (action?.type === "sit") playerPosition = [...EDGE_SEAT.approach];
      action = null;
      goingToSit = false;
      path = [];
      targetCamp = -1;
      targetSecondary = -1;
      keys.clear();
      touchDirection.fill(0);
      targetMarker.visible = false;
    },
    setTouchDirection(x, z) {
      touchDirection[0] = x;
      touchDirection[1] = z;
      if (x || z) {
        if (action?.type === "sit") playerPosition = [...EDGE_SEAT.approach];
        action = null;
        goingToSit = false;
        path = [];
        targetMarker.visible = false;
        onMove?.();
      }
    },
    dismiss() {},
    getState() {
      return {
        theme,
        position: [...playerPosition],
        moving: moveSpeed > 0.01,
        near,
        hatOn,
        onAir,
        cameraAzimuth: controls.getAzimuthalAngle(),
        cameraPolar: controls.getPolarAngle(),
        distance: controls.getDistance(),
        boundary: WALK_RADIUS,
      };
    },
  };

  function render(now) {
    requestAnimationFrame(render);
    if (document.hidden) {
      lastTime = now;
      return;
    }
    const dt = Math.min((now - lastTime) / 1000, 0.04);
    lastTime = now;
    const t = now / 1000;
    for (const [key, until] of keyReleaseAt) {
      if (now >= until) {
        keys.delete(key);
        keyReleaseAt.delete(key);
      }
    }
    let dx =
        (keys.has("d") || keys.has("arrowright") ? 1 : 0) -
        (keys.has("a") || keys.has("arrowleft") ? 1 : 0) +
        touchDirection[0],
      dz =
        (keys.has("s") || keys.has("arrowdown") ? 1 : 0) -
        (keys.has("w") || keys.has("arrowup") ? 1 : 0) +
        touchDirection[1];
    let next = playerPosition;
    if (dx || dz) {
      const len = Math.hypot(dx, dz);
      dx /= len;
      dz /= len;
      const az = controls.getAzimuthalAngle();
      next = slideStep(
        playerPosition,
        [
          (dx * Math.cos(az) + dz * Math.sin(az)) * dt * 3.2,
          (-dx * Math.sin(az) + dz * Math.cos(az)) * dt * 3.2,
        ],
        obstacles,
      );
    } else if (path.length) {
      const target = path[0],
        d = Math.hypot(
          target[0] - playerPosition[0],
          target[1] - playerPosition[1],
        );
      if (d < 0.08) {
        next = target;
        path.shift();
      } else {
        const step = Math.min(d, dt * 3.4);
        next = [
          playerPosition[0] + ((target[0] - playerPosition[0]) / d) * step,
          playerPosition[1] + ((target[1] - playerPosition[1]) / d) * step,
        ];
      }
    }
    const vx = next[0] - playerPosition[0],
      vz = next[1] - playerPosition[1],
      moving = Math.hypot(vx, vz) > 0.0001;
    if (moving) {
      action = null;
      idleTime = 0;
      targetYaw = Math.atan2(vx, vz);
      playerPosition = next;
      walkTime += dt;
    } else {
      idleTime += dt;
      if (
        !action &&
        !reduced.matches &&
        idleTime > nextIdleGlasses &&
        document.body.classList.contains("exploring")
      ) {
        action = { type: "glasses", elapsed: 0 };
        nextIdleGlasses = idleTime + 11;
      }
    }
    moveSpeed = T.MathUtils.lerp(
      moveSpeed,
      moving ? 1 : 0,
      1 - Math.exp(-dt * 12),
    );
    const py = groundHeight(...playerPosition);
    // Align sit-pose jeans (y≈0.75) & palms (y≈0.82) flush onto the wooden deck top (py + 0.14).
    const sitDrop = action?.type === "sit" ? -0.74 : 0;
    player.position.set(playerPosition[0], py + 0.06 + sitDrop, playerPosition[1]);
    const diff =
      T.MathUtils.euclideanModulo(
        targetYaw - player.rotation.y + Math.PI,
        TAU,
      ) - Math.PI;
    player.rotation.y += diff * (1 - Math.exp(-dt * 10));
    if (goingToSit && !path.length) {
      beginSitAtEdge();
    }
    if (action) {
      action.elapsed += dt;
      const dur = HIKER_ACTION_DURATION[action.type];
      if (Number.isFinite(dur) && action.elapsed >= dur) action = null;
    }
    const curSlope = moving ? slopeAt(...playerPosition) : 0;
    const jumpHeight = animateHiker(
      player,
      walkTime,
      moveSpeed,
      reduced.matches,
      action,
      { idleTime, slope: curSlope, onAir, dt },
    );
    player.position.y += jumpHeight;
    container.dataset.action = action?.type || "idle";
    shadow.visible = action?.type !== "sit";
    shadow.position.set(playerPosition[0], py + 0.025, playerPosition[1]);
    if (!path.length) targetMarker.visible = false;

    const nextNear = portalAt(playerPosition, categories);
    if (nextNear !== near) {
      near = nextNear;
      container.dataset.near = String(near);
      const enRouteElsewhere =
        path.length > 0 &&
        ((targetCamp >= 0 && near !== targetCamp) || targetSecondary >= 0);
      if (near >= 0 && !enRouteElsewhere) {
        if (near === targetCamp) targetCamp = -1;
        triggerCampArrivalEffect(near);
        onArrive?.(near);
      } else if (near < 0 && nearSecondary < 0 && !enRouteElsewhere) onLeave?.();
    }

    const nextSec = portalAt(playerPosition, secondarySites);
    if (nextSec !== nearSecondary) {
      nearSecondary = nextSec;
      const enRoutePrimary = path.length > 0 && targetCamp >= 0;
      if (nearSecondary >= 0 && !enRoutePrimary) {
        if (nearSecondary === targetSecondary) targetSecondary = -1;
        secondaryControllers[nearSecondary]?.ctrl.onArrive?.();
        if (!reduced.matches) performAction("bow", { silent: true });
        onArriveSecondary?.(secondarySites[nearSecondary]);
      } else if (near < 0 && nearSecondary < 0 && !enRoutePrimary) onLeave?.();
    }

    // Smooth camera pan to overview OR follow active destination!
    if (overviewAnimation) {
      const p = Math.min(1, (now - overviewAnimation.start) / 760),
        ease = p * p * (3 - 2 * p);
      camera.position.lerpVectors(overviewAnimation.from, overviewAnimation.to, ease);
      controls.target.lerpVectors(
        overviewAnimation.fromTarget,
        overviewAnimation.toTarget,
        ease,
      );
      if (p === 1) overviewAnimation = null;
    } else if (followTarget) {
      prevTarget.copy(controls.target);
      const alpha = reduced.matches ? 1 : 1 - Math.exp(-dt * 4.5);
      controls.target.lerp(followTarget, alpha);
      camera.position.add(controls.target.clone().sub(prevTarget));
      if (controls.target.distanceTo(followTarget) < 0.04) {
        controls.target.copy(followTarget);
        followTarget = null;
      }
    }
    controls.update();

    const offsetTarget =
      innerWidth < 700 &&
      (!document.body.classList.contains("exploring") ||
        document.body.classList.contains("panel-open"))
        ? 0.21
        : 0;
    viewOffset = reduced.matches
      ? offsetTarget
      : T.MathUtils.lerp(viewOffset, offsetTarget, 1 - Math.exp(-dt * 7));
    if (Math.abs(viewOffset - offsetTarget) < 0.0001) viewOffset = offsetTarget;
    // Stronger horizontal view offset when drawer is open on desktop so focused landmark stays left of drawer!
    const offsetTargetX =
      innerWidth > 1100
        ? document.body.classList.contains("panel-open")
          ? 0.16
          : !document.body.classList.contains("exploring")
            ? -0.09
            : 0
        : 0;
    viewOffsetX = reduced.matches
      ? offsetTargetX
      : T.MathUtils.lerp(viewOffsetX, offsetTargetX, 1 - Math.exp(-dt * 7));
    if (Math.abs(viewOffsetX - offsetTargetX) < 0.0001)
      viewOffsetX = offsetTargetX;
    const viewKey = `${innerWidth},${innerHeight},${viewOffset.toFixed(4)},${viewOffsetX.toFixed(4)}`;
    if (viewKey !== lastViewKey) {
      if (viewOffset || viewOffsetX)
        camera.setViewOffset(
          innerWidth,
          innerHeight,
          innerWidth * viewOffsetX,
          innerHeight * viewOffset,
          innerWidth,
          innerHeight,
        );
      else camera.clearViewOffset();
      lastViewKey = viewKey;
    }

    // Update landmarks & environment.
    const animT = reduced.matches ? 0 : t;
    cloudSeaMat.uniforms.uTime.value = animT;
    waterfallMat.uniforms.uTime.value = animT;
    sparkles.rotation.y = Math.sin(animT * 0.08) * 0.04;
    const ctxState = { reduced: reduced.matches, camera };
    landmarkControllers.forEach((ctrl) => ctrl.update?.(t, dt, theme, ctxState));
    secondaryControllers.forEach(({ ctrl }) => ctrl.update?.(t, dt, theme, ctxState));

    if (!reduced.matches) {
      floatingIslets.forEach((islet) => {
        islet.position.y =
          islet.userData.baseY + Math.sin(t * 0.65 + islet.userData.phase) * 0.22;
      });
      driftingClouds.forEach((c) => {
        const a = c.userData.angle + t * c.userData.speed;
        c.position.x = Math.cos(a) * c.userData.dist;
        c.position.z = Math.sin(a) * c.userData.dist;
        c.position.y = c.userData.baseY + Math.sin(t * 0.4 + c.userData.angle) * 0.18;
      });
      mistPuffs.forEach((p, i) => {
        const s = 0.85 + Math.sin(t * 1.4 + i) * 0.16;
        p.scale.set(s, s * 0.6, s);
      });
    }

    const updateBeaconList = (list, items, labelEls, nearIdx, hovIdx, yLift) => {
      list.forEach((b, i) => {
        const pulse = reduced.matches ? 1 : 1 + Math.sin(t * 2 + i) * 0.045;
        b.ring.scale.setScalar(pulse);
        b.disk.material.opacity = 0.12 + (nearIdx === i ? 0.16 : 0);
        b.motes.forEach((m, k) => {
          if (!reduced.matches) {
            const a = t * 0.45 + (k * TAU) / 6;
            m.position.set(
              Math.cos(a) * 0.52,
              0.2 + (Math.sin(t + k) + 1) * 0.36,
              Math.sin(a) * 0.52,
            );
          }
        });
        const label = labelEls[i];
        if (!label) return;
        const c = items[i];
        vec
          .set(c.position[0], groundHeight(...c.position) + yLift, c.position[1])
          .project(camera);
        const x = (vec.x * 0.5 + 0.5) * innerWidth,
          y = (-vec.y * 0.5 + 0.5) * innerHeight;
        const visible =
          vec.z < 1 &&
          x > 30 &&
          x < innerWidth - 30 &&
          y > 85 &&
          y < innerHeight - 85;
        label.style.transform = `translate(-50%,-100%) translate(${x}px,${y}px)`;
        label.classList.toggle("out-of-view", !visible);
        label.classList.toggle("near", nearIdx === i);
        label.classList.toggle("hovered", hovIdx === i);
      });
    };
    updateBeaconList(beacons, categories, labels, near, hoverCategory, 3.15);
    updateBeaconList(secondaryBeacons, secondarySites, secondaryLabels, nearSecondary, hoverSecondary, 2.75);

    if (frame % 8 === 0) {
      container.dataset.playerX = playerPosition[0].toFixed(3);
      container.dataset.playerZ = playerPosition[1].toFixed(3);
      container.dataset.moving = String(moving || path.length > 0);
      container.dataset.near = String(near);
      container.dataset.azimuth = controls.getAzimuthalAngle().toFixed(3);
      container.dataset.polar = controls.getPolarAngle().toFixed(3);
      container.dataset.distance = controls.getDistance().toFixed(2);
      container.dataset.theme = theme;
      container.dataset.jumpHeight = jumpHeight.toFixed(3);
      container.dataset.hat = String(hatOn);
      vec
        .set(player.position.x, player.position.y + 1.5, player.position.z)
        .project(camera);
      container.dataset.avatarScreenX = (
        (vec.x * 0.5 + 0.5) *
        innerWidth
      ).toFixed(1);
      container.dataset.avatarScreenY = (
        (-vec.y * 0.5 + 0.5) *
        innerHeight
      ).toFixed(1);
      const dot = document.getElementById("map-player");
      if (dot) {
        dot.style.left = `${50 + (playerPosition[0] / 30) * 100}%`;
        dot.style.top = `${50 + (playerPosition[1] / 30) * 100}%`;
      }
      const compass = document.getElementById("compass-needle");
      if (compass) compass.style.rotate = `${-controls.getAzimuthalAngle()}rad`;
    }
    renderer.render(scene, camera);
    if (++frame === 2) onReady?.();
  }
  requestAnimationFrame(render);
  return api;
}
