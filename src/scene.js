import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

import {
  createWoodSignPainter,
  createWoodFloorTextures,
  createRugTexture,
  createWallTexture,
  createGiftWrapTexture,
  createChoiceWrapTexture,
  createGiftTagTexture,
  createGlowTexture,
  createSnowflakeTexture,
} from "./textures.js";

/**
 * Deterministic PRNG so tree boughs, baubles, and snow layout look balanced every load.
 */
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Creates a sculpted 5-pointed 3D star geometry with raised front/back bevel facets.
 */
function create3DStarGeometry(outerR = 0.21, innerR = 0.088, depth = 0.075) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 + Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push(new THREE.Vector2(Math.cos(angle) * r, Math.sin(angle) * r));
  }
  const positions = [];
  const frontApex = [0, 0, depth];
  const backApex = [0, 0, -depth];

  for (let i = 0; i < 10; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % 10];
    // Front triangle
    positions.push(a.x, a.y, 0, b.x, b.y, 0, frontApex[0], frontApex[1], frontApex[2]);
    // Back triangle
    positions.push(b.x, b.y, 0, a.x, a.y, 0, backApex[0], backApex[1], backApex[2]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

const COLOR_PALETTES = {
  warm: [new THREE.Color("#ffbe4f"), new THREE.Color("#ffd87a"), new THREE.Color("#ffaa33")],
  multi: [
    new THREE.Color("#ff4747"),
    new THREE.Color("#ffbd38"),
    new THREE.Color("#36d978"),
    new THREE.Color("#45a8ff"),
    new THREE.Color("#ff6ec4"),
  ],
  ice: [new THREE.Color("#f0f8ff"), new THREE.Color("#8fdcff"), new THREE.Color("#4ea8ff")],
};

export function createChristmasScene(container, { onGiftSelect, onGiftHover } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = "block";
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.style.touchAction = "none";
  container.appendChild(renderer.domElement);

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#070b14");
  scene.fog = new THREE.FogExp2("#090d16", 0.032);

  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  const computeResponsiveFov = (aspect) =>
    aspect < 0.9 ? Math.min(64, 45 / Math.pow(Math.max(0.42, aspect) / 0.9, 0.52)) : 45;

  const camera = new THREE.PerspectiveCamera(computeResponsiveFov(width / height), width / height, 0.1, 45);
  camera.position.set(0.46, 2.12, 6.26);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0.04, 1.38, 0.06);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.enablePan = false;
  controls.minDistance = 2.8;
  controls.maxDistance = 8.2;
  controls.minPolarAngle = 0.42;
  controls.maxPolarAngle = 1.48;
  // Keep camera inside the open front-right of the room corner so walls never occlude the tree
  controls.minAzimuthAngle = -0.48;
  controls.maxAzimuthAngle = 0.85;
  controls.update();

  // Post-processing subtle bloom tuned so ONLY emissive LEDs, star, and moon glow (never snow or wood)
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.34, 0.48, 0.96);
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // Shared procedural textures
  const glowTex = createGlowTexture();
  const snowTex = createSnowflakeTexture();
  const woodFloorTex = createWoodFloorTextures(maxAniso);
  const rugTex = createRugTexture(maxAniso);
  const wallTex = createWallTexture(maxAniso);
  const giftTex = createGiftWrapTexture(maxAniso);
  const signPainter = createWoodSignPainter(maxAniso);

  // ============================================================================
  // 1. COZY ROOM DIORAMA (Floor, Corner Walls, Trim, Rug)
  // ============================================================================
  const roomGroup = new THREE.Group();
  scene.add(roomGroup);

  // Hardwood floor plinth
  const floorMat = new THREE.MeshStandardMaterial({
    map: woodFloorTex.map,
    roughnessMap: woodFloorTex.roughnessMap,
    roughness: 0.62,
    metalness: 0.04,
  });
  const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.16, 5.4), floorMat);
  floorMesh.position.set(0.75, -0.08, 0.68);
  floorMesh.receiveShadow = true;
  roomGroup.add(floorMesh);

  // Dark walnut plinth edge trim
  const trimMat = new THREE.MeshStandardMaterial({
    color: "#22150e",
    roughness: 0.58,
    metalness: 0.08,
  });

  // Warm dark plaster walls
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    color: "#4d3830",
    roughness: 0.9,
    metalness: 0.02,
  });

  // Back wall at z = -1.92 with central window cut-out (x in [-1.22, 1.22], y in [1.02, 3.58])
  const backZ = -1.92;
  const wallThick = 0.18;
  const addWallBlock = (w, h, d, x, y, z, mat = wallMat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    m.castShadow = true;
    roomGroup.add(m);
    return m;
  };

  // Below window
  addWallBlock(8.4, 1.02, wallThick, 1.15, 0.51, backZ);
  // Above window
  addWallBlock(8.4, 1.65, wallThick, 1.15, 4.405, backZ);
  // Left of window (x from -3.05 to -1.22 -> width 1.83)
  addWallBlock(1.83, 2.56, wallThick, -2.135, 2.30, backZ);
  // Right of window (x from 1.22 to 5.35 -> width 4.13)
  addWallBlock(4.13, 2.56, wallThick, 3.285, 2.30, backZ);

  // Left corner wall (at x = -2.66, spanning z from -1.98 to +3.38)
  addWallBlock(wallThick, 5.23, 5.4, -2.66, 2.615, 0.68);

  // Baseboards along back wall and left wall
  const baseboardMat = new THREE.MeshStandardMaterial({
    color: "#2b1b12",
    roughness: 0.55,
    metalness: 0.05,
  });
  addWallBlock(7.92, 0.16, 0.04, 1.38, 0.08, backZ + 0.1, baseboardMat);
  addWallBlock(0.04, 0.16, 5.25, -2.56, 0.08, 0.72, baseboardMat);

  // Subtle cozy wall shelf / wainscot rail on left wall for miniature room detail
  addWallBlock(0.14, 0.04, 1.4, -2.52, 1.65, -0.55, trimMat);
  // Two tiny miniature candle jars / books on the left wall shelf
  const miniBook1 = new THREE.Mesh(
    new RoundedBoxGeometry(0.1, 0.18, 0.14, 2, 0.01),
    new THREE.MeshStandardMaterial({ color: "#682424", roughness: 0.7 })
  );
  miniBook1.position.set(-2.51, 1.76, -0.75);
  miniBook1.castShadow = true;
  roomGroup.add(miniBook1);

  const miniBook2 = new THREE.Mesh(
    new RoundedBoxGeometry(0.09, 0.15, 0.12, 2, 0.01),
    new THREE.MeshStandardMaterial({ color: "#284232", roughness: 0.7 })
  );
  miniBook2.position.set(-2.51, 1.745, -0.61);
  miniBook2.rotation.x = 0.12;
  miniBook2.castShadow = true;
  roomGroup.add(miniBook2);

  // Round braided rug under the Christmas tree
  const rugGeo = new THREE.CylinderGeometry(1.24, 1.26, 0.024, 64);
  const rugMat = new THREE.MeshStandardMaterial({
    map: rugTex,
    roughness: 0.94,
    metalness: 0.0,
  });
  const rugMesh = new THREE.Mesh(rugGeo, rugMat);
  rugMesh.position.set(0, 0.012, 0.04);
  rugMesh.receiveShadow = true;
  roomGroup.add(rugMesh);

  // ============================================================================
  // 1B. COZY CHRISTMAS FIREPLACE (Right side of back wall beside tree & window)
  // ============================================================================
  const fireplaceGroup = new THREE.Group();
  fireplaceGroup.position.set(1.98, 0, backZ + 0.30);
  roomGroup.add(fireplaceGroup);

  // Procedural warm red-brown brick texture for fireplace surround
  const brickCanvas = document.createElement("canvas");
  brickCanvas.width = 512;
  brickCanvas.height = 512;
  const brCtx = brickCanvas.getContext("2d");
  brCtx.fillStyle = "#2b1d17"; // mortar
  brCtx.fillRect(0, 0, 512, 512);
  const brRng = makeRng(33441);
  const brRows = 12;
  const brH = 512 / brRows;
  const brCols = 4;
  const brW = 512 / brCols;
  for (let r = 0; r < brRows; r++) {
    const offset = (r % 2) * (brW * 0.5);
    for (let c = -1; c <= brCols; c++) {
      const shade = Math.floor(brRng() * 28);
      brCtx.fillStyle = `rgb(${112 + shade}, ${54 + Math.floor(shade * 0.65)}, ${40 + Math.floor(shade * 0.45)})`;
      brCtx.fillRect(c * brW + offset + 3, r * brH + 3, brW - 6, brH - 6);
    }
  }
  const brickTex = new THREE.CanvasTexture(brickCanvas);
  brickTex.colorSpace = THREE.SRGBColorSpace;
  brickTex.wrapS = brickTex.wrapT = THREE.RepeatWrapping;
  brickTex.repeat.set(1.2, 1.4);
  brickTex.anisotropy = maxAniso;

  const brickMat = new THREE.MeshStandardMaterial({
    map: brickTex,
    roughness: 0.88,
    metalness: 0.02,
  });
  const hearthMat = new THREE.MeshStandardMaterial({
    color: "#3a322e",
    roughness: 0.72,
    metalness: 0.06,
  });
  const mantelWoodMat = new THREE.MeshStandardMaterial({
    color: "#3f2415",
    roughness: 0.56,
    metalness: 0.06,
  });

  // Raised stone hearth slab
  const hearth = new THREE.Mesh(new RoundedBoxGeometry(1.36, 0.09, 0.72, 2, 0.015), hearthMat);
  hearth.position.set(0, 0.045, 0.14);
  hearth.receiveShadow = true;
  hearth.castShadow = true;
  fireplaceGroup.add(hearth);

  // Firebox dark sooty inner back & side walls
  const sootMat = new THREE.MeshStandardMaterial({ color: "#14100e", roughness: 0.96 });
  const fireBack = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.78, 0.06), sootMat);
  fireBack.position.set(0, 0.48, -0.18);
  fireBack.receiveShadow = true;
  fireplaceGroup.add(fireBack);

  // Left & right brick piers
  for (const sx of [-0.46, 0.46]) {
    const pier = new THREE.Mesh(new RoundedBoxGeometry(0.28, 1.02, 0.46, 2, 0.012), brickMat);
    pier.position.set(sx, 0.59, 0);
    pier.castShadow = true;
    pier.receiveShadow = true;
    fireplaceGroup.add(pier);
  }

  // Brick header lintel above firebox
  const lintel = new THREE.Mesh(new RoundedBoxGeometry(1.20, 0.28, 0.46, 2, 0.012), brickMat);
  lintel.position.set(0, 0.96, 0);
  lintel.castShadow = true;
  lintel.receiveShadow = true;
  fireplaceGroup.add(lintel);

  // Narrow brick chimney breast rising up the wall
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.84, 3.0, 0.34), brickMat);
  chimney.position.set(0, 2.66, -0.06);
  chimney.castShadow = true;
  chimney.receiveShadow = true;
  fireplaceGroup.add(chimney);

  // Warm dark oak mantel shelf
  const mantel = new THREE.Mesh(new RoundedBoxGeometry(1.38, 0.09, 0.56, 3, 0.018), mantelWoodMat);
  mantel.position.set(0, 1.14, 0.03);
  mantel.castShadow = true;
  mantel.receiveShadow = true;
  fireplaceGroup.add(mantel);

  // 2 cute Christmas stockings hanging from the mantel front
  const stockingRedMat = new THREE.MeshStandardMaterial({ color: "#a8202c", roughness: 0.85 });
  const stockingGreenMat = new THREE.MeshStandardMaterial({ color: "#1d5a42", roughness: 0.85 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: "#f3eadb", roughness: 0.9 });
  for (const [hx, mat] of [
    [-0.38, stockingRedMat],
    [0.36, stockingGreenMat],
  ]) {
    const stk = new THREE.Group();
    stk.position.set(hx, 1.07, 0.31);
    stk.rotation.z = hx < 0 ? 0.08 : -0.06;

    const cuff = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.055, 0.05, 2, 0.012), cuffMat);
    stk.add(cuff);
    const leg = new THREE.Mesh(new RoundedBoxGeometry(0.088, 0.20, 0.036, 2, 0.01), mat);
    leg.position.set(0, -0.12, 0);
    stk.add(leg);
    const foot = new THREE.Mesh(new RoundedBoxGeometry(0.135, 0.075, 0.036, 2, 0.012), mat);
    foot.position.set(hx < 0 ? 0.03 : -0.03, -0.21, 0);
    stk.add(foot);
    fireplaceGroup.add(stk);
  }

  // Stacked firewood logs & glowing ember bed inside the firebox
  const logMat = new THREE.MeshStandardMaterial({ color: "#3d2314", roughness: 0.92 });
  const logSpecs = [
    [-0.11, 0.16, 0.02, 0.06, 0.44, 0.18, 0.15],
    [0.10, 0.16, 0.04, 0.058, 0.42, -0.22, -0.12],
    [0.0, 0.23, 0.01, 0.052, 0.40, 0.05, 0.08],
  ];
  for (const [lx, ly, lz, lr, llen, rx, rz] of logSpecs) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(lr, lr * 1.06, llen, 10), logMat);
    log.rotation.set(rx, 0.35 + rz, Math.PI / 2 - 0.12);
    log.position.set(lx, ly, lz);
    fireplaceGroup.add(log);
  }

  // Glowing ember bed at the bottom of the logs
  const emberBedMat = new THREE.MeshStandardMaterial({
    color: "#3b1306",
    emissive: new THREE.Color("#ff4d0d"),
    emissiveIntensity: 1.65,
    roughness: 0.85,
  });
  const emberBed = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 10), emberBedMat);
  emberBed.scale.set(1.25, 0.24, 0.72);
  emberBed.position.set(0, 0.12, 0.01);
  fireplaceGroup.add(emberBed);

  // Sculpted layered 3D dancing flames (outer orange + mid amber + bright core)
  const flameGroup = new THREE.Group();
  flameGroup.position.set(0, 0.20, 0.02);
  fireplaceGroup.add(flameGroup);

  const flameMeshes = [];
  const flameDefs = [
    { x: 0, z: 0.0, r: 0.11, h: 0.34, color: "#ff5a14", phase: 0.0, speed: 9.2 },
    { x: -0.09, z: 0.01, r: 0.075, h: 0.25, color: "#ff7218", phase: 1.8, speed: 11.4 },
    { x: 0.085, z: 0.01, r: 0.08, h: 0.26, color: "#ff6614", phase: 3.1, speed: 10.6 },
    { x: 0, z: 0.03, r: 0.068, h: 0.24, color: "#ffc247", phase: 0.9, speed: 13.5 },
    { x: -0.035, z: 0.04, r: 0.048, h: 0.17, color: "#ffeba0", phase: 2.4, speed: 15.2 },
  ];
  for (const fd of flameDefs) {
    const fGeo = new THREE.ConeGeometry(fd.r, fd.h, 8);
    fGeo.translate(0, fd.h * 0.46, 0);
    const fMat = new THREE.MeshBasicMaterial({
      color: fd.color,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const fm = new THREE.Mesh(fGeo, fMat);
    fm.position.set(fd.x, 0, fd.z);
    flameGroup.add(fm);
    flameMeshes.push({ mesh: fm, baseX: fd.x, phase: fd.phase, speed: fd.speed });
  }

  // Warm fireplace ambient glow sprite & dynamic flickering PointLight
  const fireHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: "#ff8c33",
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  fireHalo.position.set(0, 0.36, 0.12);
  fireHalo.scale.set(0.95, 0.82, 1);
  fireplaceGroup.add(fireHalo);

  const fireLight = new THREE.PointLight("#ff7c29", 3.2, 6.2, 1.45);
  fireLight.position.set(0, 0.44, 0.34);
  fireplaceGroup.add(fireLight);

  // Small rising glowing sparks inside firebox
  const SPARK_COUNT = 18;
  const sparkPos = new Float32Array(SPARK_COUNT * 3);
  const sparkData = [];
  const sparkRng = makeRng(99442);
  for (let i = 0; i < SPARK_COUNT; i++) {
    const sx = (sparkRng() - 0.5) * 0.28;
    const sy = 0.20 + sparkRng() * 0.55;
    const sz = (sparkRng() - 0.5) * 0.14;
    sparkPos[i * 3] = sx;
    sparkPos[i * 3 + 1] = sy;
    sparkPos[i * 3 + 2] = sz;
    sparkData.push({
      baseX: sx,
      speed: 0.36 + sparkRng() * 0.48,
      phase: sparkRng() * Math.PI * 2,
    });
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  const sparkPoints = new THREE.Points(
    sparkGeo,
    new THREE.PointsMaterial({
      map: glowTex,
      color: "#ffd166",
      size: 0.048,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  fireplaceGroup.add(sparkPoints);

  // Decorative mini brass lantern + little pine sprigs on top of mantel
  const mantelLantern = new THREE.Mesh(
    new RoundedBoxGeometry(0.11, 0.18, 0.11, 2, 0.012),
    new THREE.MeshStandardMaterial({
      color: "#ffd27a",
      emissive: new THREE.Color("#ffad3d"),
      emissiveIntensity: 0.85,
      roughness: 0.35,
    })
  );
  mantelLantern.position.set(0.38, 1.28, 0.06);
  fireplaceGroup.add(mantelLantern);

  // ============================================================================
  // 2. WINDOW FRAME & WINTER NIGHT SKY + 3D FALLING SNOW OUTSIDE
  // ============================================================================
  const windowGroup = new THREE.Group();
  scene.add(windowGroup);

  const winFrameMat = new THREE.MeshStandardMaterial({
    color: "#362216",
    roughness: 0.56,
    metalness: 0.06,
  });

  // Outer window casing
  const addWinBar = (w, h, d, x, y, z) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.01), winFrameMat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    windowGroup.add(m);
  };
  // Sill (protruding inward)
  addWinBar(2.62, 0.08, 0.30, 0, 1.02, backZ + 0.04);

  // Cozy flickering miniature wax candle sitting on the right corner of the window sill
  const candleGroup = new THREE.Group();
  candleGroup.position.set(0.94, 1.06, backZ + 0.11);
  windowGroup.add(candleGroup);

  const candleSaucer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.072, 0.02, 20),
    new THREE.MeshStandardMaterial({ color: "#b88c42", roughness: 0.32, metalness: 0.78 })
  );
  candleSaucer.position.y = 0.01;
  candleGroup.add(candleSaucer);

  const candleWax = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.052, 0.16, 18),
    new THREE.MeshStandardMaterial({
      color: "#fff4df",
      emissive: new THREE.Color("#ffb852"),
      emissiveIntensity: 0.22,
      roughness: 0.65,
    })
  );
  candleWax.position.y = 0.10;
  candleGroup.add(candleWax);

  const candleFlame = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 10, 10),
    new THREE.MeshBasicMaterial({ color: "#ffea9e" })
  );
  candleFlame.scale.set(0.7, 1.75, 0.7);
  candleFlame.position.y = 0.225;
  candleGroup.add(candleFlame);

  const candleHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: "#ffbe58",
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  candleHalo.position.set(0, 0.23, 0);
  candleHalo.scale.set(0.46, 0.46, 1);
  candleGroup.add(candleHalo);

  const candleLight = new THREE.PointLight("#ffae45", 0.9, 2.8, 1.7);
  candleLight.position.set(0, 0.28, 0.06);
  candleGroup.add(candleLight);

  // Drifting warm golden bokeh / magic dust motes inside the room around the tree
  const MOTE_COUNT = 72;
  const motePositions = new Float32Array(MOTE_COUNT * 3);
  const moteData = [];
  const moteRng = makeRng(202699);
  for (let i = 0; i < MOTE_COUNT; i++) {
    const r = 0.55 + moteRng() * 1.45;
    const a = moteRng() * Math.PI * 2;
    const y = 0.28 + moteRng() * 3.15;
    motePositions[i * 3] = Math.cos(a) * r;
    motePositions[i * 3 + 1] = y;
    motePositions[i * 3 + 2] = Math.sin(a) * r * 0.85;
    moteData.push({
      radius: r,
      angle: a,
      baseY: y,
      speed: 0.14 + moteRng() * 0.18,
      bobFreq: 0.6 + moteRng() * 1.1,
      phase: moteRng() * Math.PI * 2,
    });
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    map: glowTex,
    color: "#ffd98a",
    size: 0.085,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  scene.add(motePoints);

  // Pulsing champagne-gold floor ring under the recipient's selected gift choice
  const selectionRingMat = new THREE.MeshBasicMaterial({
    color: "#ffd878",
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const selectionRing = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.235, 36), selectionRingMat);
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.y = 0.028;
  selectionRing.visible = false;
  scene.add(selectionRing);
  // Top header
  addWinBar(2.58, 0.10, 0.22, 0, 3.58, backZ);
  // Left & right jambs
  addWinBar(0.10, 2.58, 0.22, -1.22, 2.30, backZ);
  addWinBar(0.10, 2.58, 0.22, 1.22, 2.30, backZ);
  // Mullions (vertical center + 2 horizontal bars -> 6 panes)
  addWinBar(0.055, 2.50, 0.08, 0, 2.30, backZ);
  addWinBar(2.40, 0.05, 0.08, 0, 1.88, backZ);
  addWinBar(2.40, 0.05, 0.08, 0, 2.74, backZ);

  // Subtle window glass pane
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: "#b8d6ff",
    transparent: true,
    opacity: 0.11,
    roughness: 0.12,
    metalness: 0.05,
    reflectivity: 0.7,
    depthWrite: false,
  });
  const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(2.36, 2.48), glassMat);
  glassPane.position.set(0, 2.30, backZ - 0.02);
  windowGroup.add(glassPane);

  // Winter night backdrop outside window (z = -5.6)
  const skyCanvas = document.createElement("canvas");
  skyCanvas.width = 512;
  skyCanvas.height = 512;
  const sctx = skyCanvas.getContext("2d");
  const skyGrad = sctx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0, "#050a18");
  skyGrad.addColorStop(0.55, "#0d1b36");
  skyGrad.addColorStop(1, "#182c4d");
  sctx.fillStyle = skyGrad;
  sctx.fillRect(0, 0, 512, 512);
  // Stars on sky canvas
  const skyRng = makeRng(7741);
  for (let i = 0; i < 110; i++) {
    const sx = skyRng() * 512;
    const sy = skyRng() * 380;
    const sr = 0.7 + skyRng() * 1.6;
    sctx.fillStyle = `rgba(225, 240, 255, ${0.3 + skyRng() * 0.65})`;
    sctx.beginPath();
    sctx.arc(sx, sy, sr, 0, Math.PI * 2);
    sctx.fill();
  }
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;

  const skyBackdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(9.0, 6.2),
    new THREE.MeshBasicMaterial({ map: skyTex })
  );
  skyBackdrop.position.set(0, 2.5, -5.6);
  windowGroup.add(skyBackdrop);

  // Glowing Winter Moon visible through upper-left window panes
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 24, 24),
    new THREE.MeshBasicMaterial({ color: "#e8f2ff" })
  );
  moonMesh.position.set(-0.78, 3.16, -4.9);
  windowGroup.add(moonMesh);

  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: "#8ebdff",
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  moonHalo.position.copy(moonMesh.position);
  moonHalo.scale.set(1.55, 1.55, 1);
  windowGroup.add(moonHalo);

  // Distant snowy hill + dark winter pine silhouettes outside the window
  const hillGeo = new THREE.SphereGeometry(4.5, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const hillMat = new THREE.MeshStandardMaterial({
    color: "#22334f",
    roughness: 0.9,
  });
  const snowHill = new THREE.Mesh(hillGeo, hillMat);
  snowHill.scale.set(1.5, 0.36, 0.6);
  snowHill.position.set(-0.4, 0.12, -4.65);
  windowGroup.add(snowHill);

  const distantPineMat = new THREE.MeshBasicMaterial({ color: "#0b1526" });
  const distantPines = [
    [-1.45, 1.25, -4.4, 0.32, 0.95],
    [-1.08, 1.18, -4.35, 0.28, 0.82],
    [0.95, 1.16, -4.38, 0.30, 0.88],
    [1.38, 1.24, -4.42, 0.34, 1.02],
  ];
  for (const [px, py, pz, pr, ph] of distantPines) {
    const p = new THREE.Mesh(new THREE.ConeGeometry(pr, ph, 10), distantPineMat);
    p.position.set(px, py + ph * 0.35, pz);
    windowGroup.add(p);
  }

  // Continuous 3D Falling Snow Outside the Window
  const SNOW_COUNT = 420;
  const snowPositions = new Float32Array(SNOW_COUNT * 3);
  const snowData = [];
  const snowRng = makeRng(2026);
  for (let i = 0; i < SNOW_COUNT; i++) {
    const x = (snowRng() - 0.5) * 4.6;
    const y = 0.65 + snowRng() * 3.55;
    const z = -4.25 + snowRng() * 1.98; // strictly behind the window glass (-2.27 .. -4.25)
    snowPositions[i * 3] = x;
    snowPositions[i * 3 + 1] = y;
    snowPositions[i * 3 + 2] = z;
    snowData.push({
      baseX: x,
      speed: 0.32 + snowRng() * 0.42,
      swayAmp: 0.08 + snowRng() * 0.14,
      swayFreq: 0.8 + snowRng() * 1.2,
      phase: snowRng() * Math.PI * 2,
    });
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPositions, 3));
  const snowMat = new THREE.PointsMaterial({
    map: snowTex,
    color: "#edf6ff",
    size: 0.095,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  windowGroup.add(snowPoints);

  // ============================================================================
  // 3. CHRISTMAS TREE (Wooden Pot, Trunk, Multi-Tier Foliage, Snow Caps, Baubles, Star)
  // ============================================================================
  const treeGroup = new THREE.Group();
  scene.add(treeGroup);

  // Slatted Wooden Planter Pot
  const potWoodMat = new THREE.MeshStandardMaterial({
    color: "#4d2b18",
    roughness: 0.68,
    metalness: 0.05,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: "#b88a3e",
    roughness: 0.35,
    metalness: 0.78,
  });

  const potBody = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.25, 0.38, 24), potWoodMat);
  potBody.position.set(0, 0.21, 0);
  potBody.castShadow = true;
  potBody.receiveShadow = true;
  treeGroup.add(potBody);

  // Pot rim and 2 brass bands
  const potRim = new THREE.Mesh(new THREE.TorusGeometry(0.322, 0.022, 12, 32), potWoodMat);
  potRim.rotation.x = Math.PI / 2;
  potRim.position.y = 0.39;
  potRim.castShadow = true;
  treeGroup.add(potRim);

  for (const [ry, rr] of [
    [0.12, 0.272],
    [0.31, 0.312],
  ]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr - 0.004, 0.026, 28, 1, true), brassMat);
    band.position.y = ry;
    treeGroup.add(band);
  }

  // Dark moss/soil bed inside pot
  const soilMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.30, 0.30, 0.04, 24),
    new THREE.MeshStandardMaterial({ color: "#1d140e", roughness: 0.95 })
  );
  soilMesh.position.y = 0.375;
  treeGroup.add(soilMesh);

  // Trunk
  const trunkMat = new THREE.MeshStandardMaterial({ color: "#3b2314", roughness: 0.88 });
  const trunkMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.11, 2.75, 16), trunkMat);
  trunkMesh.position.y = 1.72;
  trunkMesh.castShadow = true;
  treeGroup.add(trunkMesh);

  // Multi-tiered natural 3D foliage with snow-dusted branch tips
  const pineColors = ["#153b25", "#1c492e", "#12301e"];
  const pineMats = pineColors.map(
    (c) =>
      new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.82,
        metalness: 0.04,
      })
  );
  const snowCapMat = new THREE.MeshStandardMaterial({
    color: "#d4e0f0",
    roughness: 0.92,
    metalness: 0.0,
  });

  const treeRng = makeRng(122526);
  const TIERS = 9;
  const baubleCandidates = [];

  for (let t = 0; t < TIERS; t++) {
    const frac = t / (TIERS - 1); // 0 bottom -> 1 top
    const tierY = 0.62 + frac * 2.28;
    const tierRadius = 1.04 * (1 - frac * 0.80);
    const tierHeight = 0.64 * (1 - frac * 0.44);
    const boughCount = Math.max(8, Math.round(21 - frac * 11));

    // Inner organic fluted core cone
    const coreGeo = new THREE.ConeGeometry(tierRadius * 0.80, tierHeight, 22, 2);
    const pos = coreGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ang = Math.atan2(vz, vx);
      if (vy < tierHeight * 0.25) {
        const flute = 1 + 0.14 * Math.sin(ang * Math.floor(boughCount / 2) + t * 1.4);
        pos.setX(i, vx * flute);
        pos.setZ(i, vz * flute);
      }
    }
    coreGeo.computeVertexNormals();
    const coreMesh = new THREE.Mesh(coreGeo, pineMats[t % pineMats.length]);
    coreMesh.position.y = tierY + tierHeight * 0.18;
    coreMesh.castShadow = true;
    coreMesh.receiveShadow = true;
    treeGroup.add(coreMesh);

    // Individual radiating 3D pine boughs + soft snow caps on upper tips
    for (let b = 0; b < boughCount; b++) {
      const angle = (b / boughCount) * Math.PI * 2 + t * 0.42 + (treeRng() - 0.5) * 0.14;
      const boughLen = tierRadius * (0.66 + treeRng() * 0.14);
      const boughRad = Math.max(0.06, tierRadius * 0.24);

      // Keep the front-center plaque pocket clear so branches frame the sign instead of poking through it
      const tipX = Math.sin(angle) * (tierRadius * 0.85);
      const tipZ = Math.cos(angle) * (tierRadius * 0.85);
      const inSignZone =
        tierY > 1.15 && tierY < 1.80 && tipZ > 0.40 && Math.abs(tipX) < 0.49;

      if (inSignZone) continue;

      const boughPivot = new THREE.Group();
      boughPivot.position.set(0, tierY - 0.03 + (treeRng() - 0.5) * 0.04, 0);
      boughPivot.rotation.y = angle;

      // Drooping natural pine branch pointing along +Z in pivot local space
      const boughGeo = new THREE.ConeGeometry(boughRad, boughLen, 7);
      boughGeo.rotateX(Math.PI / 2);
      const boughMesh = new THREE.Mesh(boughGeo, pineMats[(t + b) % pineMats.length]);
      boughMesh.position.set(0, -0.05, boughLen * 0.56);
      boughMesh.rotation.x = 0.27 + treeRng() * 0.10; // natural downward droop
      boughMesh.scale.set(1.25, 0.72, 1.0);
      boughMesh.castShadow = true;
      boughMesh.receiveShadow = true;
      boughPivot.add(boughMesh);

      // Soft rounded snow dusting resting gently on the upper tip of each branch
      const snowCap = new THREE.Mesh(new THREE.SphereGeometry(boughRad * 0.65, 8, 6), snowCapMat);
      snowCap.position.set(0, -0.045 - boughLen * 0.06, boughLen * 0.80);
      snowCap.rotation.x = boughMesh.rotation.x;
      snowCap.scale.set(1.18, 0.34, 1.45);
      snowCap.receiveShadow = true;
      boughPivot.add(snowCap);

      treeGroup.add(boughPivot);

      // Save candidate spots near branch ends for tasteful ornaments
      if (t < TIERS - 1 && (b + t) % 2 === 0) {
        const worldR = boughLen * 0.94;
        const bx = Math.sin(angle) * worldR;
        const bz = Math.cos(angle) * worldR;
        const by = tierY - 0.14 - boughLen * 0.14;
        baubleCandidates.push({ x: bx, y: by, z: bz });
      }
    }
  }

  // Top crown tip
  const topCrown = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 12), pineMats[0]);
  topCrown.position.y = 3.02;
  topCrown.castShadow = true;
  treeGroup.add(topCrown);

  // Tasteful Red / Gold / Silver Ornaments
  const baubleStyles = [
    new THREE.MeshStandardMaterial({ color: "#c41e2e", roughness: 0.2, metalness: 0.65 }),
    new THREE.MeshStandardMaterial({ color: "#e6b84d", roughness: 0.18, metalness: 0.88 }),
    new THREE.MeshStandardMaterial({ color: "#dce3ed", roughness: 0.22, metalness: 0.85 }),
  ];
  const baubleGeo = new THREE.SphereGeometry(0.048, 16, 16);
  const capGeo = new THREE.CylinderGeometry(0.014, 0.016, 0.02, 8);

  // Pick ~28 evenly distributed baubles
  const stride = Math.max(1, Math.floor(baubleCandidates.length / 28));
  let bIdx = 0;
  for (let i = 0; i < baubleCandidates.length; i += stride) {
    const c = baubleCandidates[i];
    // Avoid blocking the wooden sign area
    if (c.y > 1.18 && c.y < 1.82 && c.z > 0.42 && Math.abs(c.x) < 0.54) continue;
    const mat = baubleStyles[bIdx % baubleStyles.length];
    bIdx++;
    const scale = 0.85 + treeRng() * 0.35;

    const ornament = new THREE.Group();
    ornament.position.set(c.x, c.y, c.z);

    const sphere = new THREE.Mesh(baubleGeo, mat);
    sphere.scale.setScalar(scale);
    sphere.castShadow = true;
    ornament.add(sphere);

    const cap = new THREE.Mesh(capGeo, brassMat);
    cap.position.y = 0.048 * scale;
    ornament.add(cap);

    treeGroup.add(ornament);
  }

  // 3D Star on Top
  const starHolder = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.16, 10), brassMat);
  starHolder.position.y = 3.21;
  treeGroup.add(starHolder);

  const starMat = new THREE.MeshStandardMaterial({
    color: "#ffd66b",
    emissive: new THREE.Color("#ffcf5e"),
    emissiveIntensity: 1.5,
    roughness: 0.24,
    metalness: 0.68,
  });
  const starMesh = new THREE.Mesh(create3DStarGeometry(0.21, 0.088, 0.072), starMat);
  starMesh.position.set(0, 3.36, 0);
  starMesh.castShadow = true;
  treeGroup.add(starMesh);

  const starGlowSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: "#ffd778",
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  starGlowSprite.position.set(0, 3.36, 0.02);
  starGlowSprite.scale.set(1.15, 1.15, 1);
  treeGroup.add(starGlowSprite);

  // ============================================================================
  // 4. WOODEN NAME PLAQUE IN THE MIDDLE FRONT OF THE TREE
  // ============================================================================
  const signGroup = new THREE.Group();
  signGroup.position.set(0, 1.48, 0.78);
  signGroup.rotation.x = -0.06;
  treeGroup.add(signGroup);

  // Dark walnut backing slab
  const plaqueWidth = 0.90;
  const plaqueHeight = 0.36;
  const plaqueDepth = 0.044;
  const plaqueBodyMat = new THREE.MeshStandardMaterial({
    color: "#361e10",
    roughness: 0.64,
    metalness: 0.06,
  });
  const plaqueBody = new THREE.Mesh(
    new RoundedBoxGeometry(plaqueWidth, plaqueHeight, plaqueDepth, 4, 0.024),
    plaqueBodyMat
  );
  plaqueBody.castShadow = true;
  plaqueBody.receiveShadow = true;
  signGroup.add(plaqueBody);

  // Connecting wooden mount bracket into tree trunk/boughs so it never floats
  const signBracket = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.56, 10), trunkMat);
  signBracket.rotation.x = Math.PI / 2;
  signBracket.position.set(0, 0, -0.28);
  signGroup.add(signBracket);

  // High-res CanvasTexture front face with rounded corners
  const faceShape = new THREE.Shape();
  const fw = plaqueWidth - 0.022;
  const fh = plaqueHeight - 0.022;
  const fr = 0.028;
  faceShape.moveTo(-fw / 2 + fr, -fh / 2);
  faceShape.lineTo(fw / 2 - fr, -fh / 2);
  faceShape.quadraticCurveTo(fw / 2, -fh / 2, fw / 2, -fh / 2 + fr);
  faceShape.lineTo(fw / 2, fh / 2 - fr);
  faceShape.quadraticCurveTo(fw / 2, fh / 2, fw / 2 - fr, fh / 2);
  faceShape.lineTo(-fw / 2 + fr, fh / 2);
  faceShape.quadraticCurveTo(-fw / 2, fh / 2, -fw / 2, fh / 2 - fr);
  faceShape.lineTo(-fw / 2, -fh / 2 + fr);
  faceShape.quadraticCurveTo(-fw / 2, -fh / 2, -fw / 2 + fr, -fh / 2);

  const faceGeo = new THREE.ShapeGeometry(faceShape, 12);
  // Normalize UVs from [-fw/2..fw/2] x [-fh/2..fh/2] to [0..1] x [0..1]
  const uvAttr = faceGeo.attributes.uv;
  const posAttr = faceGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const ux = (posAttr.getX(i) + fw / 2) / fw;
    const uy = (posAttr.getY(i) + fh / 2) / fh;
    uvAttr.setXY(i, ux, uy);
  }
  uvAttr.needsUpdate = true;

  const plaqueFaceMat = new THREE.MeshStandardMaterial({
    map: signPainter.map,
    emissiveMap: signPainter.emissiveMap,
    emissive: new THREE.Color("#ffdf9e"),
    emissiveIntensity: 0.48,
    roughness: 0.84,
    metalness: 0.02,
  });
  const plaqueFace = new THREE.Mesh(faceGeo, plaqueFaceMat);
  plaqueFace.position.z = plaqueDepth / 2 + 0.0015;
  plaqueFace.receiveShadow = true;
  signGroup.add(plaqueFace);

  // ============================================================================
  // 5. SPIRAL LED STRING & GLOWING BULBS
  // ============================================================================
  const spiralPts = [];
  const spiralSteps = 140;
  const spiralTurns = 5.4;
  for (let i = 0; i <= spiralSteps; i++) {
    const u = i / spiralSteps;
    const y = 0.66 + u * 2.30;
    const baseR = 0.92 * (1 - u * 0.79) + 0.04;
    const angle = u * Math.PI * 2 * spiralTurns - 0.5;
    // Slight gentle sag wave between boughs
    const r = baseR + Math.sin(u * Math.PI * 16) * 0.015;
    spiralPts.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
  }
  const spiralCurve = new THREE.CatmullRomCurve3(spiralPts);

  const wireMesh = new THREE.Mesh(
    new THREE.TubeGeometry(spiralCurve, 220, 0.0065, 6, false),
    new THREE.MeshStandardMaterial({ color: "#152b1b", roughness: 0.75 })
  );
  treeGroup.add(wireMesh);

  const BULB_COUNT = 96;
  const bulbGeo = new THREE.SphereGeometry(0.022, 10, 10);
  const bulbs = [];

  for (let i = 0; i < BULB_COUNT; i++) {
    const u = (i + 0.5) / BULB_COUNT;
    const pt = spiralCurve.getPointAt(u);

    // Skip bulbs right in front of the wooden plaque so the name stays 100% unobstructed
    if (pt.y > 1.24 && pt.y < 1.72 && pt.z > 0.58 && Math.abs(pt.x) < 0.52) {
      continue;
    }

    const mat = new THREE.MeshStandardMaterial({
      color: "#fff3d1",
      emissive: new THREE.Color("#ffbe4f"),
      emissiveIntensity: 1.6,
      roughness: 0.25,
      metalness: 0.1,
    });

    const mesh = new THREE.Mesh(bulbGeo, mat);
    mesh.position.copy(pt);
    treeGroup.add(mesh);

    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: "#ffbe4f",
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sprite.position.copy(pt);
    sprite.scale.set(0.16, 0.16, 1);
    treeGroup.add(sprite);

    bulbs.push({
      mesh,
      mat,
      sprite,
      u,
      idx: bulbs.length,
      phase: (i * 1.6180339) % (Math.PI * 2),
      freq: 2.2 + ((i * 7) % 11) * 0.24,
    });
  }

  // ============================================================================
  // 6. GIFT BOXES UNDER THE TREE (Largest right = Greeting Card, 3 Choice Boxes)
  // ============================================================================
  const giftSpecs = [
    {
      id: "greeting",
      label: "Thiệp lời chúc",
      pos: [0.62, 0.024, 0.78],
      rotY: -0.34,
      w: 0.42,
      h: 0.28,
      d: 0.42,
      lidH: 0.082,
      ribbonW: 0.068,
      bowScale: 1.0,
      wrapTex: giftTex,
      wrapRough: 0.45,
      ribbonColor: "#e6b84d",
      ribbonRough: 0.26,
      ribbonMetal: 0.72,
      tag: null, // Keep the largest greeting gift box on the right unchanged
    },
    {
      id: "ysl",
      label: "Son YSL",
      pos: [-0.76, 0.024, 0.64],
      rotY: 0.42,
      w: 0.24,
      h: 0.21,
      d: 0.24,
      lidH: 0.056,
      ribbonW: 0.038,
      bowScale: 0.64,
      wrapTex: createChoiceWrapTexture("ysl", maxAniso),
      wrapRough: 0.42,
      ribbonColor: "#e8c468",
      ribbonRough: 0.24,
      ribbonMetal: 0.80,
      tag: { text: "Son YSL", w: 0.185, h: 0.068, theme: "ysl" },
    },
    {
      id: "bag",
      label: "Túi xách",
      pos: [-0.34, 0.024, 0.92],
      rotY: 0.16,
      w: 0.34,
      h: 0.19,
      d: 0.26,
      lidH: 0.054,
      ribbonW: 0.044,
      bowScale: 0.72,
      wrapTex: createChoiceWrapTexture("bag", maxAniso),
      wrapRough: 0.48,
      ribbonColor: "#f0dfc0",
      ribbonRough: 0.34,
      ribbonMetal: 0.45,
      tag: { text: "Túi xách", w: 0.21, h: 0.076, theme: "bag" },
    },
    {
      id: "bracelet",
      label: "Vòng tay",
      pos: [0.12, 0.024, 0.96],
      rotY: -0.12,
      w: 0.21,
      h: 0.145,
      d: 0.21,
      lidH: 0.044,
      ribbonW: 0.034,
      bowScale: 0.58,
      wrapTex: createChoiceWrapTexture("bracelet", maxAniso),
      wrapRough: 0.40,
      ribbonColor: "#cf8273",
      ribbonRough: 0.28,
      ribbonMetal: 0.68,
      tag: { text: "Vòng tay", w: 0.175, h: 0.062, theme: "bracelet" },
    },
  ];

  const gifts = [];
  const giftMeshes = [];
  const tagFaceMats = [];

  for (const spec of giftSpecs) {
    const group = new THREE.Group();
    group.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    group.rotation.y = spec.rotY;
    scene.add(group);

    const wrapMat = new THREE.MeshStandardMaterial({
      map: spec.wrapTex,
      roughness: spec.wrapRough,
      metalness: 0.08,
    });
    const ribMat = new THREE.MeshStandardMaterial({
      color: spec.ribbonColor,
      roughness: spec.ribbonRough,
      metalness: spec.ribbonMetal,
    });

    const base = new THREE.Mesh(
      new RoundedBoxGeometry(spec.w, spec.h, spec.d, 3, 0.014),
      wrapMat
    );
    base.position.y = spec.h / 2;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const lid = new THREE.Mesh(
      new RoundedBoxGeometry(spec.w + 0.024, spec.lidH, spec.d + 0.024, 3, 0.013),
      wrapMat
    );
    lid.position.y = spec.h - 0.008;
    lid.castShadow = true;
    lid.receiveShadow = true;
    group.add(lid);

    // Crossed ribbons on box + lid
    const totalRibH = spec.h + spec.lidH * 0.52;
    const rib1 = new THREE.Mesh(
      new THREE.BoxGeometry(spec.ribbonW, totalRibH, spec.d + 0.032),
      ribMat
    );
    rib1.position.y = totalRibH / 2;
    rib1.castShadow = true;
    group.add(rib1);

    const rib2 = new THREE.Mesh(
      new THREE.BoxGeometry(spec.w + 0.032, totalRibH, spec.ribbonW),
      ribMat
    );
    rib2.position.y = totalRibH / 2;
    rib2.castShadow = true;
    group.add(rib2);

    // 3D Ribbon Bow on top of the lid
    const bs = spec.bowScale;
    const bowCenterY = spec.h + spec.lidH * 0.5 - 0.004;
    const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.036 * bs, 14, 14), ribMat);
    bowKnot.position.set(0, bowCenterY + 0.012 * bs, 0);
    bowKnot.scale.set(1.1, 0.78, 1.1);
    group.add(bowKnot);

    for (let l = 0; l < 4; l++) {
      const loop = new THREE.Mesh(
        new THREE.TorusGeometry(0.064 * bs, 0.017 * bs, 10, 22),
        ribMat
      );
      const a = (l * Math.PI) / 2 + Math.PI / 4;
      loop.position.set(Math.cos(a) * 0.056 * bs, bowCenterY + 0.032 * bs, Math.sin(a) * 0.056 * bs);
      loop.rotation.y = -a;
      loop.rotation.x = Math.PI / 2 - 0.48;
      loop.scale.set(1.25, 0.85, 0.65);
      loop.castShadow = true;
      group.add(loop);
    }

    // Crisp embossed front boutique tag on the 3 choice boxes
    if (spec.tag) {
      const { map: tagMap, emissiveMap: tagEm } = createGiftTagTexture(
        spec.tag.text,
        spec.tag.theme,
        maxAniso
      );
      const tagBack = new THREE.Mesh(
        new RoundedBoxGeometry(spec.tag.w, spec.tag.h, 0.010, 2, 0.003),
        ribMat
      );
      tagBack.position.set(0, spec.h * 0.44, spec.d / 2 + 0.022);
      group.add(tagBack);

      const tagFaceMat = new THREE.MeshStandardMaterial({
        map: tagMap,
        emissiveMap: tagEm,
        emissive: new THREE.Color("#fff0cf"),
        emissiveIntensity: 0.45,
        roughness: 0.72,
        metalness: 0.05,
      });
      tagFaceMats.push(tagFaceMat);

      const tagFace = new THREE.Mesh(
        new THREE.PlaneGeometry(spec.tag.w - 0.006, spec.tag.h - 0.006),
        tagFaceMat
      );
      tagFace.position.set(0, spec.h * 0.44, spec.d / 2 + 0.028);
      group.add(tagFace);
    }

    group.traverse((obj) => {
      if (obj.isMesh) {
        obj.userData.giftId = spec.id;
        obj.userData.giftLabel = spec.label;
        giftMeshes.push(obj);
      }
    });

    gifts.push({ id: spec.id, label: spec.label, group, h: spec.h });
  }

  // ============================================================================
  // 7. REALISTIC DYNAMIC ROOM LIGHTING (Warm Night-Light vs Cool Moonlight)
  // ============================================================================
  const hemiLight = new THREE.HemisphereLight("#6e533b", "#1e1612", 0.55);
  scene.add(hemiLight);

  // Soft moonlight streaming from outside the window into the room
  const moonDirLight = new THREE.DirectionalLight("#7aa8e8", 0.42);
  moonDirLight.position.set(-1.1, 4.2, -4.6);
  moonDirLight.target.position.set(0.2, 0.6, 0.8);
  moonDirLight.castShadow = true;
  moonDirLight.shadow.mapSize.set(1024, 1024);
  moonDirLight.shadow.camera.near = 0.5;
  moonDirLight.shadow.camera.far = 14;
  moonDirLight.shadow.camera.left = -2.8;
  moonDirLight.shadow.camera.right = 2.8;
  moonDirLight.shadow.camera.top = 3.8;
  moonDirLight.shadow.camera.bottom = -1.0;
  moonDirLight.shadow.bias = -0.0012;
  scene.add(moonDirLight);
  scene.add(moonDirLight.target);

  // Tree star top light
  const starLight = new THREE.PointLight("#ffd075", 2.0, 7.5, 1.4);
  starLight.position.set(0, 3.44, 0.28);
  scene.add(starLight);

  // Tree mid glow light (illuminates tree snow, wooden sign, back/left walls)
  const treeMidLight = new THREE.PointLight("#ffad42", 3.6, 10.0, 1.25);
  treeMidLight.position.set(-0.32, 2.06, 1.32);
  treeMidLight.castShadow = true;
  treeMidLight.shadow.mapSize.set(1024, 1024);
  treeMidLight.shadow.bias = -0.0015;
  scene.add(treeMidLight);

  // Tree lower room bounce light (illuminates rug, wood floor, gift box, lower boughs)
  const treeLowLight = new THREE.PointLight("#ff9e38", 2.2, 8.5, 1.3);
  treeLowLight.position.set(0.32, 0.96, 1.38);
  scene.add(treeLowLight);

  // Cool blue window moonlight interior bounce (active when LEDs are turned OFF)
  const windowMoonBounce = new THREE.PointLight("#79a9f5", 0.3, 9.5, 1.25);
  windowMoonBounce.position.set(-0.2, 2.35, -1.35);
  scene.add(windowMoonBounce);

  // Subtle front-right fill so the wooden sign and gift remain distinct without washing shadows
  const cozyFillLight = new THREE.PointLight("#ffe3b8", 0.55, 10, 1.5);
  cozyFillLight.position.set(1.6, 2.2, 3.1);
  scene.add(cozyFillLight);

  // ============================================================================
  // 8. STATE, RAYCASTING & ANIMATION LOOP
  // ============================================================================
  const state = {
    lightsOn: true,
    colorMode: "warm", // "warm" | "multi" | "ice"
    effectMode: "steady", // "steady" | "pulse" | "chase" | "twinkle"
    name: "",
    hoveredGiftId: null,
    selectedGiftId: null,
    autoShowcase: false,
  };
  let userDragging = false;
  let showcasePhase = 0;

  let lightPower = 1.0; // smooth 0..1 transition on toggle
  const currentMidColor = new THREE.Color("#ffad42");
  const currentLowColor = new THREE.Color("#ff9e38");
  const currentStarColor = new THREE.Color("#ffd075");
  const targetMidColor = new THREE.Color();
  const targetLowColor = new THREE.Color();
  const targetStarColor = new THREE.Color();
  const tempColor = new THREE.Color();
  const multiCycleA = new THREE.Color();
  const multiCycleB = new THREE.Color();

  // Pointer tap vs OrbitControls drag detection for the single gift box
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  let pointerDownInfo = null;
  let activePointers = 0;

  function updateNdc(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  function hitTestGift(clientX, clientY) {
    updateNdc(clientX, clientY);
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(giftMeshes, false);
    if (!hits.length) return null;
    const obj = hits[0].object;
    return { id: obj.userData.giftId, label: obj.userData.giftLabel };
  }

  const onPointerDown = (e) => {
    userDragging = true;
    activePointers++;
    if (activePointers === 1 && e.isPrimary !== false) {
      pointerDownInfo = {
        x: e.clientX,
        y: e.clientY,
        time: performance.now(),
        pointerId: e.pointerId,
      };
    } else {
      // Multi-touch pinch/zoom cancels gift tap
      pointerDownInfo = null;
    }
  };

  const onPointerMove = (e) => {
    if (e.pointerType === "mouse") {
      const hit = hitTestGift(e.clientX, e.clientY);
      const nextId = hit ? hit.id : null;
      if (nextId !== state.hoveredGiftId) {
        state.hoveredGiftId = nextId;
        renderer.domElement.style.cursor = nextId ? "pointer" : "grab";
      }
      if (typeof onGiftHover === "function") {
        onGiftHover(hit ? hit.id : null, hit ? hit.label : "", e.clientX, e.clientY);
      }
    }
  };

  const onPointerUp = (e) => {
    activePointers = Math.max(0, activePointers - 1);
    if (activePointers === 0) userDragging = false;
    if (!pointerDownInfo || e.pointerId !== pointerDownInfo.pointerId) return;
    const dx = e.clientX - pointerDownInfo.x;
    const dy = e.clientY - pointerDownInfo.y;
    const dist = Math.hypot(dx, dy);
    const elapsed = performance.now() - pointerDownInfo.time;
    pointerDownInfo = null;

    // Strict distinction between OrbitControls drag and a deliberate tap/click (< 8px, < 450ms)
    if (dist < 8 && elapsed < 450) {
      const hit = hitTestGift(e.clientX, e.clientY);
      if (hit && typeof onGiftSelect === "function") onGiftSelect(hit.id, hit.label);
    }
  };

  const onPointerCancel = () => {
    activePointers = Math.max(0, activePointers - 1);
    pointerDownInfo = null;
  };

  renderer.domElement.style.cursor = "grab";
  renderer.domElement.addEventListener("pointerdown", onPointerDown);
  renderer.domElement.addEventListener("pointermove", onPointerMove);
  renderer.domElement.addEventListener("pointerup", onPointerUp);
  renderer.domElement.addEventListener("pointercancel", onPointerCancel);

  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const aspect = w / h;
    camera.fov = computeResponsiveFov(aspect);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
  };
  window.addEventListener("resize", onResize);

  let rafId = 0;
  let lastTime = performance.now();
  let simTime = 0;

  function animate(now) {
    rafId = requestAnimationFrame(animate);
    const dt = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
    lastTime = now;
    simTime += dt;

    // 1. Update 3D outdoor falling snow behind window
    const snowAttr = snowGeo.attributes.position;
    for (let i = 0; i < SNOW_COUNT; i++) {
      const sd = snowData[i];
      let y = snowAttr.getY(i) - sd.speed * dt;
      if (y < 0.65) {
        y = 4.18;
      }
      const x = sd.baseX + Math.sin(simTime * sd.swayFreq + sd.phase) * sd.swayAmp;
      snowAttr.setXY(i, x, y);
    }
    snowAttr.needsUpdate = true;

    // 2. Smooth LED power fade
    const targetPower = state.lightsOn ? 1.0 : 0.0;
    lightPower += (targetPower - lightPower) * Math.min(1, dt * 6.5);

    // 3. Determine target room light colors based on active colorMode
    if (state.colorMode === "warm") {
      targetMidColor.set("#ffad42");
      targetLowColor.set("#ff9830");
      targetStarColor.set("#ffd470");
    } else if (state.colorMode === "ice") {
      targetMidColor.set("#9ad9ff");
      targetLowColor.set("#6bbcff");
      targetStarColor.set("#e2f5ff");
    } else {
      // "multi": gentle warm festive drift across cozy amber-gold, coral-rose, and soft emerald-teal
      const multiPalette = [
        new THREE.Color("#ffb444"),
        new THREE.Color("#ff6e6e"),
        new THREE.Color("#ffd05b"),
        new THREE.Color("#52d68a"),
        new THREE.Color("#5cb2ff"),
      ];
      const n = multiPalette.length;
      const cyclePos = (((simTime * 0.22) % n) + n) % n;
      const idxA = Math.floor(cyclePos) % n;
      const idxB = (idxA + 1) % n;
      const mix = cyclePos - Math.floor(cyclePos);
      multiCycleA.copy(multiPalette[idxA]).lerp(multiPalette[idxB], mix);

      const idxC = (idxA + 2) % n;
      const idxD = (idxA + 3) % n;
      multiCycleB.copy(multiPalette[idxC]).lerp(multiPalette[idxD], mix);

      targetMidColor.copy(multiCycleA);
      targetLowColor.copy(multiCycleB);
      targetStarColor.set("#ffe08a").lerp(multiCycleA, 0.25);
    }

    currentMidColor.lerp(targetMidColor, Math.min(1, dt * 4.5));
    currentLowColor.lerp(targetLowColor, Math.min(1, dt * 4.5));
    currentStarColor.lerp(targetStarColor, Math.min(1, dt * 4.5));

    // 4. Update LED bulbs + glow sprites
    const palette = COLOR_PALETTES[state.colorMode] || COLOR_PALETTES.warm;
    const palLen = palette.length;
    let avgBulbIntensity = 0;

    for (let i = 0; i < bulbs.length; i++) {
      const b = bulbs[i];
      let baseCol;
      if (state.colorMode === "multi") {
        // Slowly rotate colors in chase mode, fixed per bulb otherwise
        const offset = state.effectMode === "chase" ? Math.floor(simTime * 1.4) : 0;
        baseCol = palette[(b.idx + offset) % palLen];
      } else {
        baseCol = palette[b.idx % palLen];
      }

      let fx = 1.0;
      if (state.effectMode === "steady") {
        fx = 0.94 + 0.06 * Math.sin(simTime * 1.6 + b.phase);
      } else if (state.effectMode === "pulse") {
        fx = 0.16 + 0.84 * (0.5 + 0.5 * Math.sin(simTime * 1.9));
      } else if (state.effectMode === "chase") {
        const wave = Math.sin(b.u * Math.PI * 12 - simTime * 4.6);
        fx = 0.14 + 0.86 * Math.pow(Math.max(0, 0.5 + 0.5 * wave), 1.8);
      } else if (state.effectMode === "twinkle") {
        const tw = 0.5 + 0.5 * Math.sin(simTime * b.freq + b.phase * 3.1);
        const tw2 = 0.5 + 0.5 * Math.cos(simTime * (b.freq * 0.7) + b.phase);
        fx = 0.15 + 0.85 * Math.pow(tw * tw2, 1.35);
      }

      const activeLevel = fx * lightPower;
      avgBulbIntensity += activeLevel;

      tempColor.copy(baseCol);
      // Dark bulb shell when off, bright glowing filament when on
      b.mat.color.copy(tempColor).lerp(new THREE.Color("#2a2d33"), 1 - lightPower);
      b.mat.emissive.copy(tempColor);
      b.mat.emissiveIntensity = activeLevel * 2.55;

      b.sprite.material.color.copy(tempColor);
      b.sprite.material.opacity = activeLevel * 0.72;
      const haloSize = 0.11 + activeLevel * 0.065;
      b.sprite.scale.set(haloSize, haloSize, 1);
    }

    avgBulbIntensity = bulbs.length ? avgBulbIntensity / bulbs.length : lightPower;
    const roomLightScale = lightPower * (0.4 + 0.6 * avgBulbIntensity);

    // 5. Update 3D Star & Room Lights
    starMat.emissive.copy(currentStarColor);
    starMat.emissiveIntensity = lightPower * (1.85 + 0.25 * Math.sin(simTime * 2.1));
    starGlowSprite.material.color.copy(currentStarColor);
    starGlowSprite.material.opacity = lightPower * 0.78;
    const starHaloScale = 0.85 + lightPower * 0.36;
    starGlowSprite.scale.set(starHaloScale, starHaloScale, 1);
    starMesh.rotation.y = Math.sin(simTime * 0.45) * 0.14;

    starLight.color.copy(currentStarColor);
    starLight.intensity = 2.2 * lightPower;

    treeMidLight.color.copy(currentMidColor);
    treeMidLight.intensity = 3.8 * roomLightScale;

    treeLowLight.color.copy(currentLowColor);
    treeLowLight.intensity = 2.3 * roomLightScale;

    cozyFillLight.color.copy(currentMidColor).lerp(new THREE.Color("#ffe5c4"), 0.45);
    cozyFillLight.intensity = 0.18 + 0.48 * lightPower;

    // Hemisphere + Moonlight balance: warm cozy room when ON, cool winter moonlight when OFF
    const warmHemiSky = currentMidColor.clone().lerp(new THREE.Color("#8d745d"), 0.45);
    const coolHemiSky = new THREE.Color("#4f78b8");
    hemiLight.color.copy(coolHemiSky).lerp(warmHemiSky, lightPower);
    hemiLight.groundColor.set("#121a2a").lerp(new THREE.Color("#291c14"), lightPower);
    hemiLight.intensity = 0.56 + 0.22 * lightPower;

    // Moonlight stays soft & visible when lights are OFF, subtler when indoor LEDs dominate
    moonDirLight.intensity = 1.45 - 1.02 * lightPower;
    windowMoonBounce.intensity = 2.45 - 2.15 * lightPower;
    moonHalo.material.opacity = 0.70 - 0.22 * lightPower;

    // Keep wooden sign & gift tags subtly visible in moonlight and warm-lit when LEDs are ON
    plaqueFaceMat.emissiveIntensity = 0.56 + 0.08 * lightPower;
    for (const tm of tagFaceMats) {
      tm.emissiveIntensity = 0.62 + 0.14 * lightPower;
    }

    // Subtle hover scale feedback per gift box (no box opening!)
    for (const g of gifts) {
      const targetGiftScale = state.hoveredGiftId === g.id ? 1.045 : 1.0;
      const curScale = g.group.scale.x;
      const nextScale = curScale + (targetGiftScale - curScale) * Math.min(1, dt * 10);
      g.group.scale.setScalar(nextScale);
    }

    // Flickering window-sill candle
    const flick = 0.88 + 0.12 * Math.sin(simTime * 11.4) + 0.07 * Math.cos(simTime * 19.7);
    candleFlame.position.x = Math.sin(simTime * 7.2) * 0.004;
    candleFlame.scale.set(0.7, 1.55 + flick * 0.25, 0.7);
    candleHalo.material.opacity = 0.56 + flick * 0.24;
    candleLight.intensity = 0.78 * flick + (1 - lightPower) * 0.35;

    // Animated cozy fireplace flames, embers, light flicker & rising sparks
    const fireFlick =
      0.86 +
      0.14 * Math.sin(simTime * 10.2) +
      0.08 * Math.cos(simTime * 17.5) +
      0.05 * Math.sin(simTime * 27.1);
    for (const fm of flameMeshes) {
      const sy = 0.82 + 0.28 * (0.5 + 0.5 * Math.sin(simTime * fm.speed + fm.phase));
      const sx = 0.90 + 0.18 * Math.cos(simTime * (fm.speed * 0.75) + fm.phase);
      fm.mesh.scale.set(sx, sy, sx);
      fm.mesh.position.x = fm.baseX + Math.sin(simTime * (fm.speed * 0.6) + fm.phase) * 0.014;
      fm.mesh.rotation.z = Math.sin(simTime * (fm.speed * 0.5) + fm.phase) * 0.10;
    }
    emberBedMat.emissiveIntensity = 1.25 + fireFlick * 0.65;
    fireHalo.material.opacity = 0.44 + fireFlick * 0.26;
    const fireScale = 0.88 + fireFlick * 0.18;
    fireHalo.scale.set(fireScale, fireScale * 0.88, 1);
    fireLight.intensity = 2.65 * fireFlick + (1 - lightPower) * 0.95;

    const spAttr = sparkGeo.attributes.position;
    for (let i = 0; i < SPARK_COUNT; i++) {
      const sd = sparkData[i];
      let sy = spAttr.getY(i) + sd.speed * dt;
      if (sy > 0.80) sy = 0.20;
      const sx = sd.baseX + Math.sin(simTime * 3.8 + sd.phase) * 0.04;
      spAttr.setXY(i, sx, sy);
    }
    spAttr.needsUpdate = true;

    // Gentle indoor magic dust motes
    const moteAttr = moteGeo.attributes.position;
    for (let i = 0; i < MOTE_COUNT; i++) {
      const md = moteData[i];
      const ang = md.angle + simTime * md.speed;
      const y = md.baseY + Math.sin(simTime * md.bobFreq + md.phase) * 0.14;
      moteAttr.setXYZ(i, Math.cos(ang) * md.radius, y, Math.sin(ang) * md.radius * 0.85);
    }
    moteAttr.needsUpdate = true;
    moteMat.color.copy(currentMidColor).lerp(new THREE.Color("#fff1cc"), 0.45);
    moteMat.opacity = 0.18 + 0.36 * lightPower + 0.08 * Math.sin(simTime * 1.8);

    // Pulsing champagne-gold ring under the chosen gift box
    if (state.selectedGiftId) {
      const chosen = gifts.find((item) => item.id === state.selectedGiftId);
      if (chosen) {
        selectionRing.visible = true;
        selectionRing.position.x = chosen.group.position.x;
        selectionRing.position.z = chosen.group.position.z;
        const pulse = 0.5 + 0.5 * Math.sin(simTime * 3.1);
        const s = 0.94 + pulse * 0.14;
        selectionRing.scale.set(s, s, 1);
        selectionRingMat.opacity = 0.36 + pulse * 0.34;
      }
    } else {
      selectionRing.visible = false;
    }

    // Smooth gentle showcase camera sway inside the room corner
    if (state.autoShowcase && !userDragging) {
      showcasePhase += dt * 0.28;
      const targetAz = Math.sin(showcasePhase) * 0.34 + 0.10;
      const dx = camera.position.x - controls.target.x;
      const dz = camera.position.z - controls.target.z;
      const horizR = Math.hypot(dx, dz);
      camera.position.x = controls.target.x + Math.sin(targetAz) * horizR;
      camera.position.z = controls.target.z + Math.cos(targetAz) * horizR;
    }

    controls.update();
    composer.render();
  }

  rafId = requestAnimationFrame(animate);

  return {
    setName(name) {
      state.name = String(name ?? "");
      signPainter.updateText(state.name);
    },
    setLightsOn(on) {
      state.lightsOn = Boolean(on);
    },
    setColorMode(mode) {
      if (COLOR_PALETTES[mode]) state.colorMode = mode;
    },
    setEffectMode(mode) {
      if (["steady", "pulse", "chase", "twinkle"].includes(mode)) {
        state.effectMode = mode;
      }
    },
    setSelectedGift(giftId) {
      state.selectedGiftId = giftId || null;
    },
    setAutoShowcase(enabled) {
      state.autoShowcase = Boolean(enabled);
    },
    getState() {
      return { ...state };
    },
    getGiftScreenPoint(giftId = "greeting") {
      const g = gifts.find((item) => item.id === giftId) || gifts[0];
      const p = g.group.position.clone();
      p.y += g.h * 0.55;
      p.project(camera);
      const rect = renderer.domElement.getBoundingClientRect();
      return {
        x: rect.left + ((p.x + 1) / 2) * rect.width,
        y: rect.top + ((-p.y + 1) / 2) * rect.height,
      };
    },
    getGiftScreenPoints() {
      const rect = renderer.domElement.getBoundingClientRect();
      const out = {};
      for (const g of gifts) {
        const p = g.group.position.clone();
        p.y += g.h * 0.55;
        p.project(camera);
        out[g.id] = {
          x: rect.left + ((p.x + 1) / 2) * rect.width,
          y: rect.top + ((-p.y + 1) / 2) * rect.height,
        };
      }
      return out;
    },
    dispose() {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointercancel", onPointerCancel);
      controls.dispose();
      renderer.dispose();
    },
  };
}
