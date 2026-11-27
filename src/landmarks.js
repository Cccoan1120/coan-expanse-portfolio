import * as T from "three";
import {
  ball,
  block,
  cyl,
  group,
  lantern,
  mat,
  mesh,
  rock,
  rod,
  roundedBlock,
  torus,
} from "./models.js";

function makeCanvasTexture(width, height, draw) {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  draw(ctx, width, height, 0);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return { tex, canvas, ctx };
}

// 01: Off-road SUV + rooftop tent + fairy-light camp (Xilin Gol road trip).
function buildSuvCamp({ lanternMat }) {
  const root = new T.Group();
  const suv = group(root, [-0.15, 0, -0.1]);
  suv.rotation.y = 0.28;

  const bodyMat = mat("#465d52", { roughness: 0.55, metalness: 0.12 });
  const trimMat = mat("#262b2d", { roughness: 0.8 });
  const glassMat = mat("#8fb1c0", { roughness: 0.22, metalness: 0.35 });
  const wheelMat = mat("#232629", { roughness: 0.92 });
  const hubMat = mat("#c4c9cc", { roughness: 0.35, metalness: 0.55 });
  const headlightMat = new T.MeshStandardMaterial({
    color: "#fff7dc",
    emissive: "#ffe49e",
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });
  const taillightMat = mat("#d64b45", { emissive: "#c4352f", emissiveIntensity: 0.45 });

  // Rounded Q-version diorama off-road SUV chassis & cabin.
  roundedBlock(suv, bodyMat, [0, 0.54, 0], [1.28, 0.48, 2.28], 0.1);
  roundedBlock(suv, bodyMat, [0, 0.96, -0.14], [1.14, 0.44, 1.38], 0.1);
  // Bumpers & fender trim.
  roundedBlock(suv, trimMat, [0, 0.34, 1.16], [1.3, 0.16, 0.14], 0.04);
  roundedBlock(suv, trimMat, [0, 0.34, -1.16], [1.3, 0.16, 0.14], 0.04);
  roundedBlock(suv, trimMat, [0, 0.56, 1.15], [0.72, 0.2, 0.05], 0.02);
  // Windshield & side windows.
  const windshield = block(suv, glassMat, [0, 0.96, 0.56], [1.02, 0.32, 0.05]);
  windshield.rotation.x = -0.22;
  block(suv, glassMat, [0, 0.96, -0.14], [1.16, 0.29, 1.18]);
  block(suv, glassMat, [0, 0.96, -0.84], [0.98, 0.28, 0.04]);

  // 4 chunky off-road wheels + rear spare tire.
  for (const x of [-0.66, 0.66]) {
    for (const z of [-0.7, 0.72]) {
      const tire = cyl(suv, wheelMat, [x, 0.3, z], [0.3, 0.24, 0.3]);
      tire.rotation.z = Math.PI / 2;
      const hub = cyl(suv, hubMat, [x + Math.sign(x) * 0.04, 0.3, z], [0.14, 0.19, 0.14]);
      hub.rotation.z = Math.PI / 2;
    }
  }
  const spare = cyl(suv, wheelMat, [0, 0.62, -1.24], [0.27, 0.2, 0.27]);
  spare.rotation.x = Math.PI / 2;
  const spareHub = cyl(suv, hubMat, [0, 0.62, -1.27], [0.12, 0.18, 0.12]);
  spareHub.rotation.x = Math.PI / 2;

  // Headlights & taillights.
  for (const x of [-0.46, 0.46]) {
    const hl = ball(suv, headlightMat, [x, 0.57, 1.16], [0.11, 0.09, 0.05]);
    hl.castShadow = false;
    const tl = block(suv, taillightMat, [x, 0.57, -1.16], [0.16, 0.12, 0.04]);
    tl.castShadow = false;
  }

  // Roof rack + pop-up rooftop tent + side ladder!
  block(suv, trimMat, [0, 1.22, -0.14], [1.18, 0.07, 1.38]);
  const tentShape = new T.Shape();
  tentShape.moveTo(-0.62, 0);
  tentShape.lineTo(0.62, 0);
  tentShape.lineTo(-0.56, 0.76);
  tentShape.closePath();
  const tentGeo = new T.ExtrudeGeometry(tentShape, { depth: 1.12, bevelEnabled: false });
  tentGeo.translate(0, 0, -0.56);
  tentGeo.rotateY(Math.PI / 2);
  mesh(suv, tentGeo, "#dfc090", [0, 1.26, -0.14]);
  // Dark shell lid on top of rooftop tent.
  const lid = block(suv, "#33393d", [0, 1.65, -0.12], [1.18, 0.06, 1.44]);
  lid.rotation.x = 0.52;
  // Telescoping ladder down to ground.
  for (const dz of [-0.16, 0.16]) {
    rod(suv, "#b7bec2", [0.64, 1.22, -0.12 + dz], [1.16, 0.02, -0.12 + dz], 0.022);
  }
  for (let r = 0; r < 5; r++) {
    const f = (r + 0.5) / 5;
    rod(suv, "#b7bec2", [0.64 + f * 0.52, 1.22 - f * 1.2, -0.28], [0.64 + f * 0.52, 1.22 - f * 1.2, 0.04], 0.014);
  }

  // Camp folding table, camp chairs, stone campfire ring & string of warm fairy lights.
  const camp = group(root, [1.22, 0, 0.85]);
  roundedBlock(camp, "#c49c6e", [0, 0.48, 0], [0.76, 0.05, 0.52], 0.02);
  for (const sx of [-0.3, 0.3])
    for (const sz of [-0.18, 0.18])
      rod(camp, "#7c6751", [sx, 0, sz], [sx, 0.46, sz], 0.022);
  cyl(camp, "#e8ddd0", [-0.14, 0.56, 0.04], [0.055, 0.1, 0.055]);
  lantern(camp, 0.18, 0.5, -0.05, lanternMat);

  // Two cute miniature canvas folding chairs + 3 experience signpost boards.
  for (const [cx, cz, ry] of [
    [-0.58, 0.1, 0.45],
    [0.54, 0.18, -0.55],
  ]) {
    const ch = group(camp, [cx, 0, cz]);
    ch.rotation.y = ry;
    roundedBlock(ch, "#d99f6c", [0, 0.28, 0], [0.34, 0.045, 0.32], 0.02);
    roundedBlock(ch, "#d99f6c", [0, 0.46, -0.14], [0.34, 0.32, 0.04], 0.02);
    for (const lx of [-0.13, 0.13])
      for (const lz of [-0.12, 0.12])
        rod(ch, "#6e5a47", [lx, 0, lz], [lx, 0.27, lz], 0.015);
  }
  const firePit = group(root, [0.88, 0, 1.48]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    rock(firePit, "#86847e", [Math.cos(a) * 0.26, 0.05, Math.sin(a) * 0.26], [0.09, 0.07, 0.08]);
  }
  const emberMat = new T.MeshStandardMaterial({
    color: "#ff8c42",
    emissive: "#ff6b2b",
    emissiveIntensity: 0.75,
    roughness: 0.4,
  });
  const ember = ball(firePit, emberMat, [0, 0.08, 0], [0.14, 0.09, 0.14]);
  ember.castShadow = false;
  // Experience trail signpost with 3 colorful plank arrows.
  rod(root, "#725e49", [-1.15, 0, 1.05], [-1.15, 1.38, 1.05], 0.032);
  [
    [1.2, 0.15, "#e8986b"],
    [0.98, -0.22, "#7aa88d"],
    [0.76, 0.28, "#7e9ec4"],
  ].forEach(([sy, ry, col]) => {
    const p = roundedBlock(root, col, [-1.15, sy, 1.05], [0.56, 0.12, 0.045], 0.015);
    p.rotation.y = ry;
  });

  // Two light poles + sagging fairy light string.
  rod(root, "#725e49", [1.65, 0, 0.2], [1.65, 1.75, 0.2], 0.028);
  rod(root, "#725e49", [0.95, 0, 1.55], [0.95, 1.7, 1.55], 0.028);
  const bulbs = [];
  for (let i = 0; i <= 6; i++) {
    const f = i / 6;
    const bx = 1.65 + (0.95 - 1.65) * f;
    const bz = 0.2 + (1.55 - 0.2) * f;
    const sag = Math.sin(f * Math.PI) * 0.26;
    const b = ball(root, lanternMat, [bx, 1.7 - sag, bz], [0.045, 0.045, 0.045]);
    b.castShadow = false;
    bulbs.push(b);
  }

  let flashTimer = 0;
  return {
    group: root,
    onArrive() {
      flashTimer = 1.35;
    },
    update(t, dt, theme) {
      const baseGlow = theme === "night" ? 2.4 : theme === "dusk" ? 1.35 : 0.45;
      emberMat.emissiveIntensity =
        (theme === "night" ? 2.1 : theme === "dusk" ? 1.3 : 0.4) + Math.sin(t * 7.5) * 0.28;
      if (flashTimer > 0) {
        flashTimer = Math.max(0, flashTimer - dt);
        const pulse = Math.sin(flashTimer * Math.PI * 3.5) > 0 ? 4.2 : 0.4;
        headlightMat.emissiveIntensity = pulse;
      } else {
        headlightMat.emissiveIntensity = baseGlow;
      }
      bulbs.forEach((b, i) => {
        const s = 0.92 + Math.sin(t * 2.4 + i) * 0.12;
        b.scale.setScalar(0.045 * s);
      });
    },
  };
}

// 02: Vibe Coding Workbench + scrolling code laptop + 8 orbiting project logo medallions.
function buildCodingDesk({ category, index, lanternMat, textureLoader }) {
  const root = new T.Group();
  const interactiveMeshes = [];

  // Raised wooden studio platform.
  cyl(root, "#c7ab82", [0, 0.08, 0], [1.45, 0.16, 1.45]);
  cyl(root, "#9b8468", [0, 0.02, 0], [1.58, 0.08, 1.58]);

  // Beveled walnut studio desk + mini bookshelf / sticky-note board.
  roundedBlock(root, "#b88f63", [0, 0.72, -0.05], [1.54, 0.09, 0.86], 0.03);
  for (const sx of [-0.64, 0.64])
    for (const sz of [-0.34, 0.24])
      rod(root, "#6e5a46", [sx, 0.14, sz], [sx, 0.7, sz], 0.036);
  // Potted miniature desk succulent + pastel sticky notes on the side tray.
  cyl(root, "#d88a68", [0.58, 0.83, -0.2], [0.08, 0.12, 0.08]);
  ball(root, "#6fa87a", [0.58, 0.93, -0.2], [0.075, 0.075, 0.075]);
  for (const [nx, nz, col] of [
    [-0.56, 0.22, "#f7e08a"],
    [-0.44, 0.25, "#a7d8de"],
    [0.28, 0.28, "#f5b8a8"],
  ]) {
    const note = roundedBlock(root, col, [nx, 0.77, nz], [0.1, 0.008, 0.1], 0.002);
    note.rotation.y = nx * 1.1;
  }

  // Laptop with animated CanvasTexture scrolling code screen.
  block(root, "#2f3742", [-0.05, 0.785, 0.04], [0.68, 0.035, 0.44]);
  const codeTex = makeCanvasTexture(256, 160, (ctx, w, h, scroll) => {
    ctx.fillStyle = "#141d2e";
    ctx.fillRect(0, 0, w, h);
    const colors = ["#7de2d1", "#ffd166", "#8ecae6", "#f4978e", "#b8c7e0"];
    for (let row = 0; row < 12; row++) {
      const y = ((row * 16 - scroll * 22) % (h + 16) + h + 16) % (h + 16) - 8;
      const indent = (row % 3) * 14 + 14;
      ctx.fillStyle = colors[row % colors.length];
      ctx.fillRect(indent, y, 42 + ((row * 37) % 90), 6);
      ctx.fillStyle = "#5c759e";
      ctx.fillRect(indent + 50 + ((row * 29) % 75), y, 28 + ((row * 17) % 45), 6);
    }
  });
  const screenMat = new T.MeshStandardMaterial({
    color: "#ffffff",
    map: codeTex?.tex || null,
    emissive: "#58b4d1",
    emissiveMap: codeTex?.tex || null,
    emissiveIntensity: 0.75,
    roughness: 0.25,
  });
  const lidGroup = group(root, [-0.05, 0.8, -0.17]);
  lidGroup.rotation.x = -0.22;
  block(lidGroup, "#2a313b", [0, 0.24, -0.01], [0.68, 0.46, 0.03]);
  const screenMesh = mesh(lidGroup, new T.PlaneGeometry(0.62, 0.4), screenMat, [0, 0.24, 0.012]);
  screenMesh.castShadow = false;

  // Coffee mug + architect desk lamp.
  cyl(root, "#f4ead9", [0.46, 0.85, 0.14], [0.065, 0.13, 0.065]);
  cyl(root, "#4a3328", [0.46, 0.91, 0.14], [0.055, 0.015, 0.055]);
  rod(root, "#4c545c", [-0.52, 0.77, -0.2], [-0.58, 1.15, -0.25], 0.02);
  rod(root, "#4c545c", [-0.58, 1.15, -0.25], [-0.36, 1.28, -0.05], 0.018);
  const lampHead = mesh(root, new T.ConeGeometry(0.11, 0.16, 10), "#3e4b52", [-0.33, 1.24, -0.03]);
  lampHead.rotation.z = 0.55;
  const lampBulb = ball(root, lanternMat, [-0.31, 1.19, -0.01], [0.055, 0.055, 0.055]);
  lampBulb.castShadow = false;

  // Orbit ring guide + 8 floating project logo medallions.
  const orbitRing = torus(
    root,
    mat("#e8d09a", { emissive: "#e8c47a", emissiveIntensity: 0.45, transparent: true, opacity: 0.42 }),
    [0, 1.82, 0],
    1.62,
    0.014,
  );
  orbitRing.rotation.x = Math.PI / 2 + 0.14;
  orbitRing.castShadow = false;

  const orbitGroup = group(root, [0, 1.82, 0]);
  const medallions = [];
  const items = category?.items || [];
  const rimMat = mat("#e3c586", { roughness: 0.3, metalness: 0.45 });
  const backMat = mat("#f6f2e8", { roughness: 0.65 });

  items.forEach((item, k) => {
    const angle = (k / Math.max(1, items.length)) * Math.PI * 2;
    const holder = group(orbitGroup, [Math.cos(angle) * 1.62, Math.sin(angle * 2) * 0.14, Math.sin(angle) * 1.62]);
    // Sleek coin bezel.
    const bezel = torus(holder, rimMat, [0, 0, 0], 0.31, 0.028);
    bezel.castShadow = false;
    const discBack = mesh(holder, new T.CylinderGeometry(0.3, 0.3, 0.045, 24).rotateX(Math.PI / 2), backMat);
    discBack.castShadow = false;

    const faceMat = new T.MeshStandardMaterial({
      color: "#ffffff",
      roughness: 0.38,
      metalness: 0.05,
      emissive: "#ffffff",
      emissiveIntensity: 0.16,
    });
    if (textureLoader && item.image) {
      textureLoader.load(item.image, (tex) => {
        tex.colorSpace = T.SRGBColorSpace;
        faceMat.map = tex;
        faceMat.needsUpdate = true;
      });
    }
    const front = mesh(holder, new T.CircleGeometry(0.285, 24), faceMat, [0, 0, 0.026]);
    front.castShadow = false;
    const rear = mesh(holder, new T.CircleGeometry(0.285, 24), faceMat, [0, 0, -0.026]);
    rear.rotation.y = Math.PI;
    rear.castShadow = false;

    const hitData = {
      category: index,
      projectSlug: item.slug,
      projectTitle: item.title,
      medallionIndex: k,
    };
    holder.traverse((o) => {
      if (o.isMesh) Object.assign(o.userData, hitData);
    });
    interactiveMeshes.push(front, rear, discBack, bezel);
    medallions.push({ holder, angle, baseScale: 1, pulse: 0, slug: item.slug });
  });

  let lastDraw = 0;
  let hoveredSlug = null;

  return {
    group: root,
    interactiveMeshes,
    setHoveredSlug(slug) {
      hoveredSlug = slug;
    },
    pulseSlug(slug) {
      const m = medallions.find((entry) => entry.slug === slug);
      if (m) m.pulse = 1;
    },
    update(t, dt, theme, { reduced = false, camera } = {}) {
      screenMat.emissiveIntensity = theme === "night" ? 1.25 : theme === "dusk" ? 0.9 : 0.65;
      if (codeTex && !reduced && t - lastDraw > 0.12) {
        lastDraw = t;
        const { ctx, canvas, tex } = codeTex;
        ctx.fillStyle = "#141d2e";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const colors = ["#7de2d1", "#ffd166", "#8ecae6", "#f4978e", "#b8c7e0"];
        for (let row = 0; row < 12; row++) {
          const y = ((row * 16 - t * 18) % (canvas.height + 16) + canvas.height + 16) % (canvas.height + 16) - 8;
          const indent = (row % 3) * 14 + 14;
          ctx.fillStyle = colors[row % colors.length];
          ctx.fillRect(indent, y, 42 + ((row * 37) % 90), 6);
          ctx.fillStyle = "#5c759e";
          ctx.fillRect(indent + 50 + ((row * 29) % 75), y, 28 + ((row * 17) % 45), 6);
        }
        tex.needsUpdate = true;
      }
      if (!reduced) orbitGroup.rotation.y = t * 0.22;
      medallions.forEach((m, k) => {
        if (m.pulse > 0) m.pulse = Math.max(0, m.pulse - dt * 1.4);
        const isHov = hoveredSlug === m.slug;
        const targetScale = 1 + (isHov ? 0.26 : 0) + Math.sin(m.pulse * Math.PI) * 0.35;
        m.baseScale = T.MathUtils.lerp(m.baseScale, targetScale, 1 - Math.exp(-dt * 12));
        m.holder.scale.setScalar(m.baseScale);
        m.holder.position.y = Math.sin((reduced ? 0 : t * 1.4) + k * 0.9) * 0.12;
        if (camera) m.holder.lookAt(camera.position);
      });
    },
  };
}

// 03: Summit Observatory (East Monkey Peak: telescope, summit cairn, waving flag, shooting stars, sunrise halo).
function buildSummitObservatory({ lanternMat }) {
  const root = new T.Group();
  // Rocky summit cairn base.
  rock(root, "#8d8f8b", [-0.35, 0.28, -0.2], [0.75, 0.45, 0.65]);
  rock(root, "#9ea09b", [0.35, 0.18, 0.25], [0.5, 0.3, 0.45]);

  // Wooden tripod + brass telescope.
  const scopeBase = group(root, [0.15, 0, -0.05]);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    rod(scopeBase, "#7b634b", [Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42], [0, 1.18, 0], 0.032);
  }
  cyl(scopeBase, "#525861", [0, 1.2, 0], [0.09, 0.12, 0.09]);
  const tubeGroup = group(scopeBase, [0, 1.28, 0]);
  tubeGroup.rotation.set(-0.42, 0.55, 0);
  const brassMat = mat("#d5b16d", { roughness: 0.34, metalness: 0.52 });
  const bodyTube = cyl(tubeGroup, "#3a4959", [0, 0, 0], [0.11, 1.15, 0.11]);
  bodyTube.rotation.x = Math.PI / 2;
  const collar1 = cyl(tubeGroup, brassMat, [0, 0, 0.48], [0.135, 0.16, 0.135]);
  collar1.rotation.x = Math.PI / 2;
  const collar2 = cyl(tubeGroup, brassMat, [0, 0, -0.52], [0.085, 0.18, 0.085]);
  collar2.rotation.x = Math.PI / 2;
  const lens = mesh(
    tubeGroup,
    new T.CircleGeometry(0.11, 16),
    mat("#9ce0f5", { emissive: "#78c8e6", emissiveIntensity: 0.5, roughness: 0.1 }),
    [0, 0, 0.57],
  );
  lens.castShadow = false;

  // Expedition summit pennant flag!
  rod(root, "#c9cfd4", [-0.72, 0.25, -0.32], [-0.72, 2.25, -0.32], 0.025);
  ball(root, brassMat, [-0.72, 2.29, -0.32], [0.055, 0.055, 0.055]);
  const flagShape = new T.Shape();
  flagShape.moveTo(0, 0);
  flagShape.lineTo(0.86, 0.22);
  flagShape.lineTo(0, 0.44);
  flagShape.closePath();
  const flag = mesh(
    root,
    new T.ShapeGeometry(flagShape),
    mat("#d96b4e", { side: T.DoubleSide, roughness: 0.72 }),
    [-0.7, 1.76, -0.32],
  );

  // Summit lantern & sunrise glow disc (visible in dawn).
  lantern(root, -0.32, 0.52, 0.42, lanternMat);

  const haloTex = makeCanvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    g.addColorStop(0, "rgba(255, 232, 175, 0.72)");
    g.addColorStop(0.45, "rgba(255, 198, 130, 0.25)");
    g.addColorStop(1, "rgba(255, 190, 120, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const sunriseHalo = new T.Sprite(
    new T.SpriteMaterial({
      map: haloTex?.tex || null,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  sunriseHalo.position.set(1.4, 3.2, -5.2);
  sunriseHalo.scale.set(5.4, 5.4, 1);
  root.add(sunriseHalo);

  // Shooting star streak for night theme!
  const meteorGeo = new T.CylinderGeometry(0.008, 0.045, 3.6, 6);
  meteorGeo.rotateZ(Math.PI / 2);
  const meteorMat = new T.MeshBasicMaterial({
    color: "#fff7db",
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const meteor = new T.Mesh(meteorGeo, meteorMat);
  meteor.rotation.set(0.1, -0.35, -0.45);
  root.add(meteor);

  let celebrated = false;
  return {
    group: root,
    celebrate() {
      celebrated = true;
    },
    update(t, _dt, theme, { reduced = false } = {}) {
      if (!reduced) {
        flag.rotation.y = Math.sin(t * 3.1) * 0.22;
        tubeGroup.rotation.y = 0.55 + Math.sin(t * 0.4) * 0.14;
      }
      const wantHalo = theme === "dawn" || celebrated;
      sunriseHalo.material.opacity = wantHalo
        ? (celebrated ? 0.72 : 0.34) + (reduced ? 0 : Math.sin(t * 1.1) * 0.06)
        : theme === "dusk"
          ? 0.2
          : 0;
      if (theme === "night" && !reduced) {
        const cycle = (t * 0.28) % 1;
        if (cycle < 0.22) {
          const p = cycle / 0.22;
          meteor.position.set(-10 + p * 22, 9.5 - p * 4.5, -14);
          meteorMat.opacity = Math.sin(p * Math.PI) * 0.9;
        } else {
          meteorMat.opacity = 0;
        }
      } else {
        meteorMat.opacity = 0;
      }
    },
  };
}

// 04a: Podcast Radio Cabin (storybook timber cabin, porch bench, radio mast, ON AIR sign, floating notes).
function buildRadioCabin({ lanternMat }) {
  const root = new T.Group();
  // Warm timber walls & deck.
  roundedBlock(root, "#b6885b", [0, 0.06, 0.15], [1.98, 0.12, 1.78], 0.03);
  roundedBlock(root, "#c99f72", [0, 0.78, 0], [1.62, 1.32, 1.38], 0.05);
  // Porch bench & chimney.
  roundedBlock(root, "#8d6847", [0.46, 0.28, 0.84], [0.56, 0.06, 0.24], 0.02);
  roundedBlock(root, "#8a6d5a", [-0.46, 1.78, -0.35], [0.26, 0.65, 0.26], 0.03);
  // Pitched cabin roof with warm trim.
  const roofShape = new T.Shape();
  roofShape.moveTo(-1.04, 0);
  roofShape.lineTo(1.04, 0);
  roofShape.lineTo(0, 0.86);
  roofShape.closePath();
  const roofGeo = new T.ExtrudeGeometry(roofShape, { depth: 1.68, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
  roofGeo.translate(0, 0, -0.84);
  mesh(root, roofGeo, "#556862", [0, 1.4, 0]);
  // Warm glowing studio window & door.
  const winMat = new T.MeshStandardMaterial({
    color: "#ffefc7",
    emissive: "#ffca6e",
    emissiveIntensity: 0.7,
    roughness: 0.3,
  });
  block(root, "#6e4e38", [-0.36, 0.58, 0.7], [0.46, 0.92, 0.05]);
  block(root, winMat, [0.34, 0.78, 0.7], [0.54, 0.48, 0.05]);

  // ON AIR marquee sign!
  const onAirCanvas = makeCanvasTexture(256, 96, (ctx, w, h) => {
    ctx.fillStyle = "#2b1d1c";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#f2b880";
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = "#ffd6a0";
    ctx.font = "bold 44px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("ON AIR", w / 2, h / 2 + 2);
  });
  const onAirMat = new T.MeshStandardMaterial({
    map: onAirCanvas?.tex || null,
    emissive: "#ff8c52",
    emissiveMap: onAirCanvas?.tex || null,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });
  block(root, "#262224", [0, 1.38, 0.76], [0.84, 0.32, 0.08]);
  const signFace = mesh(root, new T.PlaneGeometry(0.76, 0.26), onAirMat, [0, 1.38, 0.81]);
  signFace.castShadow = false;

  // Rooftop radio mast + dish + blinking tip.
  rod(root, "#7e8991", [0.45, 1.85, -0.35], [0.45, 3.2, -0.35], 0.03);
  rod(root, "#7e8991", [0.2, 2.75, -0.35], [0.7, 2.75, -0.35], 0.018);
  rod(root, "#7e8991", [0.28, 2.98, -0.35], [0.62, 2.98, -0.35], 0.016);
  const beaconTip = ball(
    root,
    new T.MeshStandardMaterial({ color: "#ff7e67", emissive: "#ff5a45", emissiveIntensity: 1.2 }),
    [0.45, 3.25, -0.35],
    [0.075, 0.075, 0.075],
  );
  beaconTip.castShadow = false;
  lantern(root, -0.86, 0.14, 0.76, lanternMat);

  // Floating musical note particles rising from the antenna!
  const noteMat = new T.MeshBasicMaterial({
    color: "#ffe4a3",
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
  });
  const notes = [];
  for (let i = 0; i < 4; i++) {
    const n = group(root, [0.45, 2.5, -0.35]);
    const head = ball(n, noteMat, [0, 0, 0], [0.065, 0.05, 0.04]);
    head.castShadow = false;
    const stem = rod(n, noteMat, [0.05, 0, 0], [0.05, 0.22, 0], 0.014);
    stem.castShadow = false;
    notes.push({ g: n, offset: i / 4 });
  }

  let onAir = false;
  return {
    group: root,
    setOnAir(playing) {
      onAir = Boolean(playing);
      onAirMat.emissive.set(onAir ? "#ff4d4d" : "#ff9b52");
    },
    update(t, _dt, theme, { reduced = false } = {}) {
      winMat.emissiveIntensity = theme === "night" ? 1.5 : theme === "dusk" ? 1.0 : 0.45;
      onAirMat.emissiveIntensity = onAir ? 1.9 + (reduced ? 0 : Math.sin(t * 5) * 0.35) : theme === "night" ? 1.05 : 0.45;
      beaconTip.material.emissiveIntensity = onAir
        ? 2.6 + (reduced ? 0 : Math.sin(t * 6) * 0.9)
        : 0.8 + (reduced ? 0 : Math.sin(t * 2.2) * 0.4);
      const speed = onAir ? 0.42 : 0.22;
      notes.forEach(({ g, offset }) => {
        if (reduced) {
          g.position.set(0.45 + offset * 0.4, 2.8 + offset * 0.5, -0.35);
          return;
        }
        const p = (t * speed + offset) % 1;
        g.position.set(
          0.45 + Math.sin(p * Math.PI * 2 + offset * 6) * 0.35,
          2.35 + p * 1.45,
          -0.35 + Math.cos(p * Math.PI * 2) * 0.22,
        );
        g.scale.setScalar(Math.sin(p * Math.PI) * (onAir ? 1.25 : 0.85));
      });
    },
  };
}

// Interactive Vintage Island Postbox with perched paper airplane that spirals skyward when clicked!
export function buildPostbox() {
  const root = new T.Group();
  rod(root, "#6e5845", [0, 0, 0], [0, 0.92, 0], 0.048);
  roundedBlock(root, "#3b6e5c", [0, 1.06, 0], [0.42, 0.34, 0.56], 0.06);
  roundedBlock(root, "#2c5446", [0, 0.91, 0.22], [0.38, 0.06, 0.16], 0.02);
  // Bright cream envelope slot & tiny red flag.
  roundedBlock(root, "#fdfaf3", [0, 1.08, 0.285], [0.24, 0.08, 0.02], 0.008);
  rod(root, "#d96b4e", [0.22, 1.06, 0.08], [0.22, 1.36, 0.08], 0.015);
  roundedBlock(root, "#d96b4e", [0.26, 1.32, 0.08], [0.1, 0.08, 0.02], 0.005);

  // Paper airplane perched on top of the postbox!
  const planeGeo = new T.ConeGeometry(0.11, 0.28, 3);
  planeGeo.rotateX(Math.PI / 2);
  const plane = mesh(root, planeGeo, "#fffdf5", [0, 1.32, 0.04]);
  plane.scale.set(1.2, 0.42, 1);

  let flyTimer = 0;
  return {
    group: root,
    launch() {
      flyTimer = 2.6;
    },
    update(t, dt, _theme, { reduced = false } = {}) {
      if (flyTimer > 0 && !reduced) {
        flyTimer = Math.max(0, flyTimer - dt);
        const p = 1 - flyTimer / 2.6;
        const a = p * Math.PI * 3.5;
        const r = Math.sin(p * Math.PI) * 1.45;
        plane.position.set(Math.sin(a) * r, 1.32 + Math.sin(p * Math.PI) * 2.8, 0.04 + Math.cos(a) * r);
        plane.rotation.set(-0.25, a + Math.PI * 0.5, 0.2);
      } else {
        plane.position.set(0, 1.32 + (reduced ? 0 : Math.sin(t * 2.1) * 0.035), 0.04);
        plane.rotation.set(-0.14, 0.35 + (reduced ? 0 : Math.sin(t * 1.2) * 0.08), 0);
      }
    },
  };
}

export function buildLandmark(landmarkType, options) {
  switch (landmarkType) {
    case "suv-camp":
      return buildSuvCamp(options);
    case "coding-desk":
      return buildCodingDesk(options);
    case "summit-observatory":
      return buildSummitObservatory(options);
    case "radio-cabin":
      return buildRadioCabin(options);
    default:
      return buildSuvCamp(options);
  }
}
