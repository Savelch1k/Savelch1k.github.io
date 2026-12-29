import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ===================== SEEDED RNG =====================
// Один seed на всю сцену: силуэт дерева и раскладка шаров стабильны между загрузками.
// Нужна новая раскладка при каждой загрузке — замените rng() на Math.random().
const SEED = 20250101;
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(SEED);

// ===================== SCENE =====================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x03040a);
scene.fog = new THREE.FogExp2(0x03040a, 0.008);

const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 300);
camera.position.set(9, 9, 15);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;
document.body.appendChild(renderer.domElement);

renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());

// ===================== LIGHTS =====================
scene.add(new THREE.AmbientLight(0x8b9cc2, 0.34));
scene.add(new THREE.HemisphereLight(0xc3d8ff, 0x1a3420, 0.58));

const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
keyLight.position.set(10, 22, 14);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xcfe0ff, 0.55);
fillLight.position.set(12, 8, 18);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0x88aaff, 0.78);
rimLight.position.set(-12, 14, -12);
scene.add(rimLight);

const glowPoints = [
  { pos: [0, 18, 0],   color: 0xffcc77, intensity: 16, distance: 20 },
  { pos: [6, 8, 10],   color: 0xffaa55, intensity: 10, distance: 22 },
  { pos: [-6, 11, -8], color: 0xffbb66, intensity: 8,  distance: 20 },
  { pos: [0, 5, 0],    color: 0xffaa66, intensity: 6,  distance: 15 },
];
glowPoints.forEach(({ pos, color, intensity, distance }) => {
  const l = new THREE.PointLight(color, intensity, distance, 2);
  l.position.set(...pos);
  scene.add(l);
});

// ===================== TREE GEOMETRY =====================
const TREE_TIERS = [
  { y: 0,    radius: 4.5, height: 5.0 },
  { y: 3.5,  radius: 3.8, height: 4.5 },
  { y: 6.5,  radius: 3.0, height: 4.5 },
  { y: 9.5,  radius: 2.2, height: 4.0 },
  { y: 12.0, radius: 1.4, height: 3.5 },
  { y: 14.5, radius: 0.7, height: 3.0 },
];

function outerRadiusAtY(y) {
  let maxR = 0;
  for (const t of TREE_TIERS) {
    if (y >= t.y && y <= t.y + t.height) {
      const hf = (y - t.y) / t.height;
      const r = t.radius * (1 - hf);
      if (r > maxR) maxR = r;
    }
  }
  return maxR;
}

// ===================== DISTANCE HELPERS =====================
function distPointSegment(point, a, b) {
  const ab = new THREE.Vector3().subVectors(b, a);
  const ap = new THREE.Vector3().subVectors(point, a);
  const t = THREE.MathUtils.clamp(ap.dot(ab) / Math.max(ab.lengthSq(), 1e-6), 0, 1);
  const proj = a.clone().addScaledVector(ab, t);
  return point.distanceTo(proj);
}

function segSegDist(p1, q1, p2, q2) {
  const d1 = new THREE.Vector3().subVectors(q1, p1);
  const d2 = new THREE.Vector3().subVectors(q2, p2);
  const r  = new THREE.Vector3().subVectors(p1, p2);
  const a = d1.dot(d1);
  const e = d2.dot(d2);
  const f = d2.dot(r);
  let s, t;

  if (a <= 1e-6 && e <= 1e-6) return p1.distanceTo(p2);
  if (a <= 1e-6) {
    s = 0;
    t = THREE.MathUtils.clamp(f / e, 0, 1);
  } else {
    const c = d1.dot(r);
    if (e <= 1e-6) {
      t = 0;
      s = THREE.MathUtils.clamp(-c / a, 0, 1);
    } else {
      const b = d1.dot(d2);
      const denom = a * e - b * b;
      if (denom !== 0) s = THREE.MathUtils.clamp((b * f - c * e) / denom, 0, 1);
      else s = 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = THREE.MathUtils.clamp(-c / a, 0, 1);
      } else if (t > 1) {
        t = 1;
        s = THREE.MathUtils.clamp((b - c) / a, 0, 1);
      }
    }
  }
  const c1 = p1.clone().addScaledVector(d1, s);
  const c2 = p2.clone().addScaledVector(d2, t);
  return c1.distanceTo(c2);
}

// ===================== GREETINGS & CONSTANTS =====================
const greetings = [
  { color: 0xcc2233, text: 'Поздравляю с Новым годом! Желаю счастья, здоровья и удачи!' },
  { color: 0x2244cc, text: 'С праздником! Желаю чтобы следующий год был таким же хорошим, как прошлый!' },
  { color: 0x228844, text: 'С Новым годом! Пусть в новом году каждый день был лучше прежнего!' },
  { color: 0xddaa22, text: 'С 2027 годом! Пусть проблем будет меньше, а счастья - больше!' },
  { color: 0xaa22cc, text: 'С Новым годом! Желаю чтобы в 2027 году все мечты сбылись! ' },
  { color: 0xcc6622, text: 'С праздником! Успехов во всём и побольше ярких моментов!' },
  { color: 0x22aacc, text: 'Поздравляю с Новым годом! Пусть в нем будет больше радости и веселья!' },
  { color: 0xcc2288, text: 'С праздником! Пусть год принесёт успехи и новые победы.' },
];

const BALL_RADIUS = 0.62;
const FLY_DISTANCE = 2.45;
const LIFT = 2.0;
const HANG_GAP = 0.42;
const CORRIDOR_LENGTH = LIFT + FLY_DISTANCE + 1.6;
const BALL_CLEAR = BALL_RADIUS + 0.45;
const CORRIDOR_CLEAR = 0.95;
const CORRIDOR_BALL_CLEAR = 1.55;

function safeBallRadius(y) {
  let maxR = 0;
  const steps = 24;
  for (let i = 0; i <= steps; i++) {
    const dy = -BALL_RADIUS + (2 * BALL_RADIUS * i) / steps;
    const yy = y + dy;
    const hRadius = Math.sqrt(Math.max(0, BALL_RADIUS * BALL_RADIUS - dy * dy));
    const coneR = outerRadiusAtY(yy);
    maxR = Math.max(maxR, coneR + hRadius);
  }
  return maxR + 0.22;
}

// ===================== RANDOM BALL PLACEMENT =====================
function generateBallInfos(count) {
  const MIN_Y = 4.2;
  const MAX_Y = 12.0;
  const MIN_DIST = 2.0;
  const MAX_ATTEMPTS = 250;
  const MIN_FRONT = 3;
  const MAX_REGENS = 12;

  const camDir = new THREE.Vector3(9, 0, 15).normalize();
  const tmpOut = new THREE.Vector3();
  const tmpEnd = new THREE.Vector3();

  function corridorClear(candidate, candEnd, placed) {
    for (const p of placed) {
      if (distPointSegment(p.position, candidate, candEnd) < CORRIDOR_BALL_CLEAR) return false;
      tmpOut.set(p.position.x, 0, p.position.z).normalize();
      tmpEnd.copy(p.position).addScaledVector(tmpOut, CORRIDOR_LENGTH);
      if (distPointSegment(candidate, p.position, tmpEnd) < CORRIDOR_BALL_CLEAR) return false;
    }
    return true;
  }

  function tryGenerate() {
    const placed = [];

    for (let i = 0; i < count; i++) {
      let chosen = null;

      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const y = MIN_Y + rng() * (MAX_Y - MIN_Y);
        const angle = rng() * Math.PI * 2;
        const r = safeBallRadius(y);
        const candidate = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);

        let ok = true;
        for (const p of placed) {
          if (candidate.distanceTo(p.position) < MIN_DIST) { ok = false; break; }
        }
        if (ok) {
          tmpOut.set(candidate.x, 0, candidate.z).normalize();
          tmpEnd.copy(candidate).addScaledVector(tmpOut, CORRIDOR_LENGTH);
          if (!corridorClear(candidate, tmpEnd, placed)) ok = false;
        }

        if (ok) {
          chosen = { y, angle, position: candidate };
          break;
        }
      }

      if (!chosen) {
        let best = null;
        let bestScore = -Infinity;
        for (let a = 0; a < 40; a++) {
          const y = MIN_Y + rng() * (MAX_Y - MIN_Y);
          const angle = rng() * Math.PI * 2;
          const r = safeBallRadius(y);
          const pos = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
          let minD = Infinity;
          for (const p of placed) minD = Math.min(minD, pos.distanceTo(p.position));
          if (minD > bestScore) {
            bestScore = minD;
            best = { y, angle, position: pos };
          }
        }
        chosen = best;
      }

      placed.push(chosen);
    }

    return placed;
  }

  let chosen = null;
  let bestFront = -1;

  for (let regen = 0; regen < MAX_REGENS; regen++) {
    const attempt = tryGenerate();
    let frontCount = 0;
    for (const p of attempt) {
      const out = new THREE.Vector3(p.position.x, 0, p.position.z).normalize();
      if (out.dot(camDir) > 0.15) frontCount++;
    }
    if (frontCount > bestFront) {
      bestFront = frontCount;
      chosen = attempt;
    }
    if (frontCount >= MIN_FRONT) break;
  }

  return chosen.map((p, i) => {
    const position = p.position;
    const outward = new THREE.Vector3(position.x, 0, position.z).normalize();
    const showcasePos = position.clone().addScaledVector(outward, LIFT);
    const anchor = position.clone().add(
      new THREE.Vector3(0, BALL_RADIUS + 0.17 + HANG_GAP, 0)
    );
    const corridorEnd = position.clone().addScaledVector(outward, CORRIDOR_LENGTH);

    return {
      y: p.y,
      angle: p.angle,
      greeting: greetings[i % greetings.length],
      outward,
      position,
      showcasePos,
      anchor,
      corridorEnd,
    };
  });
}

const ballInfos = generateBallInfos(greetings.length);

// ===================== TREE WITH BRANCHES =====================
function createTree(ballInfos) {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x1e5a2c,
    roughness: 0.86,
    metalness: 0.02,
    emissive: 0x020a04,
    emissiveIntensity: 0.15,
  });

  const branchMat = new THREE.MeshStandardMaterial({
    color: 0x2c703c,
    roughness: 0.88,
    metalness: 0.02,
    emissive: 0x031006,
    emissiveIntensity: 0.15,
    flatShading: true,
  });

  TREE_TIERS.forEach(t => {
    const geo = new THREE.ConeGeometry(t.radius, t.height, 28, 3);
    const mesh = new THREE.Mesh(geo, bodyMat);
    mesh.position.y = t.y + t.height / 2;
    group.add(mesh);
  });

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.8, 2.4, 10),
    new THREE.MeshStandardMaterial({ color: 0x4a301c, roughness: 0.9 })
  );
  trunk.position.y = -0.8;
  group.add(trunk);

  const branchGeo = new THREE.ConeGeometry(1, 1, 7, 1);
  branchGeo.translate(0, 0.5, 0);

  const matrices = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const branchDir = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const tip = new THREE.Vector3();

  TREE_TIERS.forEach(tier => {
    const rows = 4;
    for (let row = 0; row < rows; row++) {
      const hf = 0.08 + (row / rows) * 0.68;
      const yWorld = tier.y + tier.height * hf;
      const r = tier.radius * (1 - hf);
      const count = Math.max(10, Math.floor(tier.radius * 6.5));

      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + row * 0.45 + rng() * 0.3;
        dir.set(Math.cos(angle), 0, Math.sin(angle));

        const tiltUp = 0.28 + rng() * 0.32;
        branchDir.copy(dir).multiplyScalar(Math.cos(tiltUp))
          .addScaledVector(up, Math.sin(tiltUp)).normalize();

        const length = (1.5 + rng() * 1.0) * (0.45 + tier.radius * 0.13);
        const baseRadius = length * 0.19;

        p.set(dir.x * r * 0.88, yWorld, dir.z * r * 0.88);
        tip.copy(p).addScaledVector(branchDir, length);

        let blocked = false;
        for (const bi of ballInfos) {
          if (distPointSegment(bi.position, p, tip) < BALL_CLEAR) {
            blocked = true;
            break;
          }
          if (segSegDist(p, tip, bi.position, bi.corridorEnd) < CORRIDOR_CLEAR) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;

        q.setFromUnitVectors(up, branchDir);
        s.set(baseRadius, length, baseRadius);
        m.compose(p, q, s);
        matrices.push(m.clone());
      }
    }
  });

  const instanced = new THREE.InstancedMesh(branchGeo, branchMat, matrices.length);
  matrices.forEach((mat, i) => instanced.setMatrixAt(i, mat));
  instanced.instanceMatrix.needsUpdate = true;
  group.add(instanced);

  // Опорные сучки-подвесы
  ballInfos.forEach(bi => {
    const coneY = bi.y + 0.95;
    const coneR = outerRadiusAtY(coneY) + 0.05;
    const conePoint = new THREE.Vector3(bi.outward.x * coneR, coneY, bi.outward.z * coneR);
    const dirSeg = bi.anchor.clone().sub(conePoint);
    const len = dirSeg.length();
    if (len > 0.01) {
      const twig = new THREE.Mesh(branchGeo, branchMat);
      twig.position.copy(conePoint);
      twig.quaternion.setFromUnitVectors(up, dirSeg.normalize());
      twig.scale.set(0.075, len, 0.075);
      group.add(twig);
    }
  });

  return group;
}

scene.add(createTree(ballInfos));

// ===================== STAR =====================
function createStarGeometry(outerR = 0.92, innerR = 0.38, depth = 0.24) {
  const shape = new THREE.Shape();
  const spikes = 5;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = Math.PI / 2 + (i * Math.PI) / spikes;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geo.center();
  return geo;
}

const star = new THREE.Mesh(
  createStarGeometry(),
  new THREE.MeshStandardMaterial({
    color: 0xffd75e,
    emissive: 0xffa51f,
    emissiveIntensity: 1.7,
    metalness: 0.85,
    roughness: 0.18,
  })
);
star.position.y = 18.0;
scene.add(star);

function createGlowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255, 240, 180, 1)');
  g.addColorStop(0.25, 'rgba(255, 210, 100, 0.65)');
  g.addColorStop(0.6, 'rgba(255, 170, 40, 0.18)');
  g.addColorStop(1, 'rgba(255, 150, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const starHalo = new THREE.Sprite(new THREE.SpriteMaterial({
  map: createGlowTexture(),
  color: 0xffcc77,
  blending: THREE.AdditiveBlending,
  transparent: true,
  opacity: 0.8,
  depthWrite: false,
}));
starHalo.scale.set(4.0, 4.0, 1);
starHalo.position.copy(star.position);
scene.add(starHalo);

// ===================== SNOW =====================
function createSnowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.8)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const SNOW_COUNT = 800;
const snowGeo = new THREE.BufferGeometry();
const snowPositions = new Float32Array(SNOW_COUNT * 3);
const snowSpeeds = new Float32Array(SNOW_COUNT);
for (let i = 0; i < SNOW_COUNT; i++) {
  snowPositions[i * 3]     = (Math.random() - 0.5) * 40;
  snowPositions[i * 3 + 1] = Math.random() * 30;
  snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 40;
  snowSpeeds[i] = 0.5 + Math.random() * 0.8;
}
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({
  map: createSnowTexture(),
  color: 0xffffff,
  size: 0.17,
  transparent: true,
  opacity: 0.72,
  alphaTest: 0.02,
  depthWrite: false,
}));
scene.add(snow);

// ===================== ORNAMENTS =====================
function wrapText(ctx, text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function createOrnamentBall(colorHex, text) {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');

  const hex = '#' + colorHex.toString(16).padStart(6, '0');

  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 640);
  grad.addColorStop(0, 'rgba(255,255,255,0.22)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.04)');
  grad.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const maxWidth = canvas.width * 0.25;
  const maxHeight = canvas.height * 0.52;

  let fontSize = 44;
  let lines = [];
  let lineHeight = 0;

  while (fontSize >= 24) {
    ctx.font = `bold ${fontSize}px Georgia, serif`;
    lines = wrapText(ctx, text, maxWidth);
    lineHeight = Math.round(fontSize * 1.22);
    if (lines.length * lineHeight <= maxHeight) break;
    fontSize -= 2;
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.78)';
  ctx.lineWidth = Math.max(4, fontSize * 0.14);
  ctx.fillStyle = '#fff3c9';

  const totalH = lines.length * lineHeight;
  const startY = cy - totalH / 2 + lineHeight / 2;

  lines.forEach((line, i) => {
    const y = startY + i * lineHeight;
    ctx.strokeText(line, cx, y);
    ctx.fillText(line, cx, y);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const mat = new THREE.MeshStandardMaterial({
    map: texture,
    emissive: 0xffffff,
    emissiveMap: texture,
    emissiveIntensity: 0.26,
    metalness: 0.3,
    roughness: 0.32,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_RADIUS, 64, 32), mat);

  const capMat = new THREE.MeshStandardMaterial({
    color: 0xe6d39a,
    metalness: 0.9,
    roughness: 0.22,
    emissive: 0x665522,
    emissiveIntensity: 0.25,
  });

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 10), capMat);
  cap.position.y = BALL_RADIUS + 0.06;
  mesh.add(cap);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 6, 14), capMat);
  ring.position.y = BALL_RADIUS + 0.17;
  ring.rotation.x = Math.PI / 2;
  mesh.add(ring);

  return mesh;
}

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const ornaments = [];
const ornamentGroup = new THREE.Group();
scene.add(ornamentGroup);

const tetherGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 6);
tetherGeo.translate(0, 0.5, 0);
const tetherMat = new THREE.MeshStandardMaterial({
  color: 0xffd88a,
  emissive: 0xffaa33,
  emissiveIntensity: 0.55,
  metalness: 0.8,
  roughness: 0.3,
});

ballInfos.forEach(info => {
  const ball = createOrnamentBall(info.greeting.color, info.greeting.text);

  const inwardAngle = Math.atan2(-info.outward.z, -info.outward.x);
  const initialQuat = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, -inwardAngle);

  const outAngle = Math.atan2(info.outward.z, info.outward.x);
  const textQuat = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, -outAngle);

  ball.position.copy(info.position);
  ball.quaternion.copy(initialQuat);

  const tether = new THREE.Mesh(tetherGeo, tetherMat);
  ornamentGroup.add(tether);

  ball.userData = {
    initialPos: info.position.clone(),
    showcasePos: info.showcasePos.clone(),
    initialQuat: initialQuat.clone(),
    textQuat: textQuat.clone(),
    outward: info.outward.clone(),
    anchor: info.anchor.clone(),
    tether,
    greeting: info.greeting.text,
  };

  ornaments.push(ball);
  ornamentGroup.add(ball);
});

// Предвыделенные временные векторы — без аллокаций в кадре
const _tStart = new THREE.Vector3();
const _tEnd = new THREE.Vector3();
const _tDelta = new THREE.Vector3();
const UP_Y = new THREE.Vector3(0, 1, 0);

function updateTether(ball) {
  const tether = ball.userData.tether;
  if (!tether) return;
  _tStart.copy(ball.userData.anchor);
  _tEnd.copy(ball.position);
  _tEnd.y += BALL_RADIUS + 0.17;
  _tDelta.subVectors(_tEnd, _tStart);
  const len = Math.max(_tDelta.length(), 0.01);
  tether.position.copy(_tStart);
  tether.scale.set(1, len, 1);
  tether.quaternion.setFromUnitVectors(UP_Y, _tDelta.normalize());
}

ornaments.forEach(updateTether);

// ===================== CONTROLS =====================
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 9, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minDistance = 1.2;
controls.maxDistance = 35;
controls.minPolarAngle = 0.2;
controls.maxPolarAngle = Math.PI - 0.2;

// ===================== INTERACTION / FLIGHT =====================
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const hintEl = document.getElementById('hint');
const backBtn = document.getElementById('backBtn');

let activeBall = null;
let savedCamPos = null;
let savedTarget = null;

let animating = false;
let animProgress = 0;
const ANIM_DURATION = 1.15;

const anim = {
  mode: 'to',
  ball: null,
  p0: new THREE.Vector3(),
  ctrl: new THREE.Vector3(),
  p1: new THREE.Vector3(),
  startTarget: new THREE.Vector3(),
  endTarget: new THREE.Vector3(),
  startQuat: new THREE.Quaternion(),
  endQuat: new THREE.Quaternion(),
  startBallPos: new THREE.Vector3(),
  endBallPos: new THREE.Vector3(),
};

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function computeArcControl(p0, p1) {
  const mid = p0.clone().add(p1).multiplyScalar(0.5);
  const horiz = new THREE.Vector2(mid.x, mid.z);
  const r = horiz.length();
  const minR = 10.5;
  if (r < minR && r > 0.0001) {
    horiz.multiplyScalar(minR / r);
  } else if (r <= 0.0001) {
    horiz.set(minR, 0);
  }
  mid.x = horiz.x;
  mid.z = horiz.y;
  mid.y = Math.max(p0.y, p1.y) + 1.8;
  return mid;
}

function bezierPos(t, p0, c, p1, out) {
  const u = 1 - t;
  out.x = u * u * p0.x + 2 * u * t * c.x + t * t * p1.x;
  out.y = u * u * p0.y + 2 * u * t * c.y + t * t * p1.y;
  out.z = u * u * p0.z + 2 * u * t * c.z + t * t * p1.z;
  return out;
}

function startFlight(ball) {
  if (!savedCamPos) {
    savedCamPos = camera.position.clone();
    savedTarget = controls.target.clone();
  }

  if (activeBall && activeBall !== ball) {
    activeBall.quaternion.copy(activeBall.userData.initialQuat);
  }

  activeBall = ball;
  const showcase = ball.userData.showcasePos;
  const outward = ball.userData.outward;

  anim.mode = 'to';
  anim.ball = ball;
  anim.p0.copy(camera.position);
  anim.p1.copy(showcase).addScaledVector(outward, FLY_DISTANCE);
  anim.ctrl.copy(computeArcControl(anim.p0, anim.p1));
  anim.startTarget.copy(controls.target);
  anim.endTarget.copy(showcase);
  anim.startQuat.copy(ball.quaternion);
  anim.endQuat.copy(ball.userData.textQuat);
  anim.startBallPos.copy(ball.position);
  anim.endBallPos.copy(showcase);

  animating = true;
  animProgress = 0;
  controls.enabled = false;
  hintEl?.classList.add('hidden');
  backBtn?.classList.add('visible');
}

function startReturn() {
  if (!activeBall || !savedCamPos) return;
  if (animating && anim.mode === 'from') return;

  const ball = activeBall;

  anim.mode = 'from';
  anim.ball = ball;
  anim.p0.copy(camera.position);
  anim.p1.copy(savedCamPos);
  anim.ctrl.copy(computeArcControl(anim.p0, anim.p1));
  anim.startTarget.copy(controls.target);
  anim.endTarget.copy(savedTarget);
  anim.startQuat.copy(ball.quaternion);
  anim.endQuat.copy(ball.userData.initialQuat);
  anim.startBallPos.copy(ball.position);
  anim.endBallPos.copy(ball.userData.initialPos);

  animating = true;
  animProgress = 0;
  controls.enabled = false;
  backBtn?.classList.remove('visible');
}

// Защита от ложного клика при вращении камеры
let pointerDownInfo = null;

renderer.domElement.addEventListener('pointerdown', e => {
  if (e.button !== 0) {
    pointerDownInfo = null;
    return;
  }
  pointerDownInfo = { x: e.clientX, y: e.clientY, t: performance.now() };
});

renderer.domElement.addEventListener('pointerup', e => {
  if (!pointerDownInfo) return;
  const dx = e.clientX - pointerDownInfo.x;
  const dy = e.clientY - pointerDownInfo.y;
  const dt = performance.now() - pointerDownInfo.t;
  const moved = Math.hypot(dx, dy);
  pointerDownInfo = null;

  if (moved > 6 || dt > 500) return;
  if (animating || activeBall) return;

  pointer.x = (e.clientX / innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  const hits = raycaster.intersectObjects(ornaments, true);
  if (hits.length > 0) {
    let obj = hits[0].object;
    while (obj && !ornaments.includes(obj)) obj = obj.parent;
    if (obj) startFlight(obj);
  }
});

backBtn?.addEventListener('click', () => startReturn());

addEventListener('keydown', e => {
  if (e.key === 'Escape' && activeBall && !(animating && anim.mode === 'from')) {
    startReturn();
  }
});

// ===================== ANIMATE =====================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);

  if (animating) {
    animProgress += delta / ANIM_DURATION;
    if (animProgress >= 1) animProgress = 1;

    const t = easeInOut(animProgress);

    bezierPos(t, anim.p0, anim.ctrl, anim.p1, camera.position);
    controls.target.lerpVectors(anim.startTarget, anim.endTarget, t);

    if (anim.ball) {
      anim.ball.position.lerpVectors(anim.startBallPos, anim.endBallPos, t);
      anim.ball.quaternion.slerpQuaternions(anim.startQuat, anim.endQuat, t);
    }

    camera.lookAt(controls.target);

    if (animProgress >= 1) {
      animating = false;
      controls.enabled = true;

      if (anim.mode === 'to') {
        controls.target.copy(anim.endTarget);
        controls.minDistance = 1.15;
        controls.maxDistance = FLY_DISTANCE + 2.2;
        controls.update();
      } else {
        if (anim.ball) {
          anim.ball.position.copy(anim.ball.userData.initialPos);
          anim.ball.quaternion.copy(anim.ball.userData.initialQuat);
        }
        activeBall = null;
        savedCamPos = null;
        savedTarget = null;
        controls.target.copy(anim.endTarget);
        controls.minDistance = 1.2;
        controls.maxDistance = 35;
        controls.update();
        hintEl?.classList.remove('hidden');
      }
    }
  } else {
    controls.update();
  }

  ornaments.forEach(updateTether);

  star.rotation.y += delta * 0.55;
  const pulse = 1 + Math.sin(performance.now() * 0.002) * 0.05;
  starHalo.scale.set(4.0 * pulse, 4.0 * pulse, 1);

  const pos = snowGeo.attributes.position.array;
  const time = performance.now() * 0.001;
  for (let i = 0; i < SNOW_COUNT; i++) {
    pos[i * 3 + 1] -= delta * snowSpeeds[i];
    pos[i * 3]     += Math.sin(time + i) * delta * 0.1;
    if (pos[i * 3 + 1] < -2) {
      pos[i * 3 + 1] = 28;
      pos[i * 3]     = (Math.random() - 0.5) * 40;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 40;
    }
  }
  snowGeo.attributes.position.needsUpdate = true;

  renderer.render(scene, camera);
}
animate();

// ===================== RESIZE =====================
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
