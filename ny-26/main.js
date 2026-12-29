import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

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
renderer.toneMappingExposure = 1.3;
document.body.appendChild(renderer.domElement);

// ===================== LIGHTS =====================
scene.add(new THREE.AmbientLight(0x9fb0d0, 0.75));
scene.add(new THREE.HemisphereLight(0xcfe2ff, 0x244a2c, 1.35));

const keyLight = new THREE.DirectionalLight(0xfff2dc, 2.7);
keyLight.position.set(10, 22, 14);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xdfe9ff, 1.25);
fillLight.position.set(12, 9, 18);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0x88aaff, 1.1);
rimLight.position.set(-12, 14, -12);
scene.add(rimLight);

// Тёплые точки для объёма
const glowPoints = [
  { pos: [0, 18, 0],   color: 0xffcc77, intensity: 45, distance: 20 },
  { pos: [6, 8, 10],   color: 0xffaa55, intensity: 35, distance: 24 },
  { pos: [-6, 11, -8], color: 0xffbb66, intensity: 28, distance: 22 },
  { pos: [0, 5, 0],    color: 0xffaa66, intensity: 20, distance: 16 },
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

function radiusAtY(y) {
  for (let i = TREE_TIERS.length - 1; i >= 0; i--) {
    const t = TREE_TIERS[i];
    if (y >= t.y && y <= t.y + t.height) {
      const hf = (y - t.y) / t.height;
      return t.radius * (1 - hf);
    }
  }
  return 0;
}

// ===================== GREETINGS & BALL PLACEMENTS =====================
const greetings = [
  { color: 0xcc2233, text: 'Мамочка, с Новым годом! Пусть каждый день будет наполнен теплом и радостью.' },
  { color: 0x2244cc, text: 'Папа, с праздником! Спасибо за поддержку и мудрость весь этот год.' },
  { color: 0x228844, text: 'Бабушка, с Новым годом! Твоя забота — наше главное богатство.' },
  { color: 0xddaa22, text: 'Дедушка, с праздником! Здоровья тебе и долгих лет.' },
  { color: 0xaa22cc, text: 'Сестрёнка, с Новым годом! Пусть сбудутся самые смелые мечты.' },
  { color: 0xcc6622, text: 'Брат, с праздником! Успехов во всём и побольше ярких моментов.' },
  { color: 0x22aacc, text: 'Тётя, с Новым годом! Счастья, любви и вдохновения.' },
  { color: 0xcc2288, text: 'Дядя, с праздником! Пусть год принесёт удачу и новые победы.' },
];

const ballPlacements = [
  { y: 4.2,  angle: 0.4 },
  { y: 5.8,  angle: 2.3 },
  { y: 7.4,  angle: 4.7 },
  { y: 8.7,  angle: 1.0 },
  { y: 10.2, angle: 3.3 },
  { y: 11.4, angle: 5.5 },
  { y: 6.6,  angle: 3.9 },
  { y: 9.4,  angle: 5.9 },
];

const BALL_RADIUS = 0.62;

// Вычисляем позиции шаров заранее — нужно для вырезания веток вокруг них
const ballInfos = ballPlacements.map((bp, i) => {
  const r = radiusAtY(bp.y) * 1.15 + 0.35;
  const position = new THREE.Vector3(
    Math.cos(bp.angle) * r,
    bp.y,
    Math.sin(bp.angle) * r
  );
  const outward = new THREE.Vector3(Math.cos(bp.angle), 0, Math.sin(bp.angle)).normalize();
  return {
    ...bp,
    greeting: greetings[i % greetings.length],
    position,
    outward,
  };
});

// Расстояние от точки до отрезка
function distPointSegment(point, a, b) {
  const ab = new THREE.Vector3().subVectors(b, a);
  const ap = new THREE.Vector3().subVectors(point, a);
  const t = THREE.MathUtils.clamp(ap.dot(ab) / Math.max(ab.lengthSq(), 1e-6), 0, 1);
  const proj = a.clone().addScaledVector(ab, t);
  return point.distanceTo(proj);
}

// ===================== TREE WITH BRANCHES =====================
function createTree(ballInfos) {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x2a7038,
    roughness: 0.8,
    metalness: 0.02,
    emissive: 0x031208,
    emissiveIntensity: 0.4,
  });

  const branchMat = new THREE.MeshStandardMaterial({
    color: 0x368046,
    roughness: 0.82,
    metalness: 0.02,
    emissive: 0x041609,
    emissiveIntensity: 0.4,
  });

  // Тело из конусов-ярусов
  TREE_TIERS.forEach(t => {
    const geo = new THREE.ConeGeometry(t.radius, t.height, 24, 3);
    const mesh = new THREE.Mesh(geo, bodyMat);
    mesh.position.y = t.y + t.height / 2;
    group.add(mesh);
  });

  // Ствол
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.8, 2.4, 10),
    new THREE.MeshStandardMaterial({ color: 0x4a301c, roughness: 0.9 })
  );
  trunk.position.y = -0.8;
  group.add(trunk);

  // Зоны, где ветки не должны появляться:
  // сфера вокруг каждого шара + коридор наружу от шара (чтобы камера видела шар без помех)
  const BALL_CLEAR = 1.18;
  const CORRIDOR_CLEAR = 0.85;
  const corridorPoints = [];
  ballInfos.forEach(b => {
    [1.5, 2.0, 2.5, 3.0, 3.5].forEach(d => {
      corridorPoints.push(b.position.clone().addScaledVector(b.outward, d));
    });
  });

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
        const angle = (i / count) * Math.PI * 2 + row * 0.45 + Math.random() * 0.3;
        dir.set(Math.cos(angle), 0, Math.sin(angle));

        const tiltUp = 0.28 + Math.random() * 0.32;
        branchDir.copy(dir).multiplyScalar(Math.cos(tiltUp))
          .addScaledVector(up, Math.sin(tiltUp)).normalize();

        const length = (1.5 + Math.random() * 1.0) * (0.45 + tier.radius * 0.13);
        const baseRadius = length * 0.19;

        p.set(dir.x * r * 0.88, yWorld, dir.z * r * 0.88);
        tip.copy(p).addScaledVector(branchDir, length);

        // Проверка: не мешает ли ветка шару или обзору
        let blocked = false;
        for (let bi = 0; bi < ballInfos.length; bi++) {
          if (distPointSegment(ballInfos[bi].position, p, tip) < BALL_CLEAR) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          for (let ci = 0; ci < corridorPoints.length; ci++) {
            if (distPointSegment(corridorPoints[ci], p, tip) < CORRIDOR_CLEAR) {
              blocked = true;
              break;
            }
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
    emissiveIntensity: 1.9,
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
  opacity: 0.85,
  depthWrite: false,
}));
starHalo.scale.set(4.2, 4.2, 1);
starHalo.position.copy(star.position);
scene.add(starHalo);

// ===================== SNOW =====================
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
  color: 0xffffff,
  size: 0.15,
  transparent: true,
  opacity: 0.75,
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

  // Фон
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Объёмный градиент в области текста
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 620);
  grad.addColorStop(0, 'rgba(255,255,255,0.22)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.04)');
  grad.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Текст строго в центральной части канваса (≈86° по горизонтали),
  // чтобы он весь помещался на видимой передней полусфере
  const maxWidth = canvas.width * 0.24;
  const maxHeight = canvas.height * 0.46;

  let fontSize = 40;
  let lines = [];
  let lineHeight = 0;

  while (fontSize >= 22) {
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
    emissiveIntensity: 0.28,
    metalness: 0.3,
    roughness: 0.32,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_RADIUS, 64, 32), mat);

  // Колпачок и колечко
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xe6d39a,
    metalness: 0.9,
    roughness: 0.22,
    emissive: 0x665522,
    emissiveIntensity: 0.25,
  });

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.12, 10), capMat);
  cap.position.y = BALL_RADIUS + 0.06;
  mesh.add(cap);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.016, 6, 14), capMat);
  ring.position.y = BALL_RADIUS + 0.17;
  ring.rotation.x = Math.PI / 2;
  mesh.add(ring);

  return mesh;
}

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const ornaments = [];
const ornamentGroup = new THREE.Group();
scene.add(ornamentGroup);

ballInfos.forEach(info => {
  const ball = createOrnamentBall(info.greeting.color, info.greeting.text);

  // Изначально текст смотрит внутрь ёлки — снаружи видна «изнанка» шара.
  // Поворот строго вокруг Y, поэтому текст всегда остаётся ровным.
  const inward = info.outward.clone().multiplyScalar(-1);
  const inwardAngle = Math.atan2(inward.z, inward.x);
  const initialQuat = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, -inwardAngle);

  // При подлёте камера встаёт снаружи, и шар разворачивается текстом к ней
  const outAngle = Math.atan2(info.outward.z, info.outward.x);
  const textQuat = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, -outAngle);

  ball.position.copy(info.position);
  ball.quaternion.copy(initialQuat);

  ball.userData = {
    initialQuat,
    textQuat,
    outward: info.outward.clone(),
    greeting: info.greeting.text,
  };

  ornaments.push(ball);
  ornamentGroup.add(ball);
});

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

let activeBall = null;
let savedCamPos = null;
let savedTarget = null;

let animating = false;
let animProgress = 0;
const ANIM_DURATION = 1.15;
const FLY_DISTANCE = 2.75;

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
};

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

// Контрольная точка дуги полёта — снаружи ёлки, чтобы не пролетать сквозь ветки
function computeArcControl(p0, p1) {
  const mid = p0.clone().add(p1).multiplyScalar(0.5);
  const horiz = new THREE.Vector2(mid.x, mid.z);
  const r = horiz.length();
  const minR = 10;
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

  // Камера встаёт с внешней стороны шара, на уровне его центра
  const targetCamPos = ball.position.clone()
    .addScaledVector(ball.userData.outward, FLY_DISTANCE);

  anim.mode = 'to';
  anim.ball = ball;
  anim.p0.copy(camera.position);
  anim.p1.copy(targetCamPos);
  anim.ctrl.copy(computeArcControl(anim.p0, anim.p1));
  anim.startTarget.copy(controls.target);
  anim.endTarget.copy(ball.position);
  anim.startQuat.copy(ball.quaternion);
  anim.endQuat.copy(ball.userData.textQuat);

  animating = true;
  animProgress = 0;
  controls.enabled = false;
  hintEl?.classList.add('hidden');
}

function startReturn() {
  if (!activeBall || !savedCamPos) return;

  const ball = activeBall;
  activeBall = null;

  anim.mode = 'from';
  anim.ball = ball;
  anim.p0.copy(camera.position);
  anim.p1.copy(savedCamPos);
  anim.ctrl.copy(computeArcControl(anim.p0, anim.p1));
  anim.startTarget.copy(controls.target);
  anim.endTarget.copy(savedTarget);
  anim.startQuat.copy(ball.quaternion);
  anim.endQuat.copy(ball.userData.initialQuat);

  animating = true;
  animProgress = 0;
  controls.enabled = false;

  savedCamPos = null;
  savedTarget = null;
}

function handleClick(event) {
  if (animating) return;

  pointer.x = (event.clientX / innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  const hits = raycaster.intersectObjects(ornaments, false);

  if (hits.length > 0) {
    const ball = hits[0].object;
    if (ball === activeBall) {
      startReturn();
    } else {
      startFlight(ball);
    }
  } else if (activeBall) {
    startReturn();
  }
}

renderer.domElement.addEventListener('click', handleClick);
addEventListener('keydown', e => {
  if (e.key === 'Escape' && activeBall && !animating) startReturn();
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
      anim.ball.quaternion.slerpQuaternions(anim.startQuat, anim.endQuat, t);
    }

    camera.lookAt(controls.target);

    if (animProgress >= 1) {
      animating = false;
      controls.enabled = true;
      controls.update();
    }
  } else {
    controls.update();
  }

  // Звезда и ореол
  star.rotation.y += delta * 0.55;
  const pulse = 1 + Math.sin(performance.now() * 0.002) * 0.05;
  starHalo.scale.set(4.2 * pulse, 4.2 * pulse, 1);

  // Снег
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
