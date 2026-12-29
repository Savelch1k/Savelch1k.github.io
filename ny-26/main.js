import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ===================== SCENE =====================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x03040a);
scene.fog = new THREE.FogExp2(0x03040a, 0.010);

const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 300);
camera.position.set(9, 9, 15);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
document.body.appendChild(renderer.domElement);

// ===================== LIGHTS =====================
scene.add(new THREE.AmbientLight(0x404870, 0.7));

const keyLight = new THREE.DirectionalLight(0xfff0d8, 1.8);
keyLight.position.set(8, 20, 12);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x6688ff, 0.6);
rimLight.position.set(-10, 15, -8);
scene.add(rimLight);

const topGlow = new THREE.PointLight(0xffcc88, 4, 40);
topGlow.position.set(0, 20, 0);
scene.add(topGlow);

// ===================== TREE =====================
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

function createTree() {
  const group = new THREE.Group();

  const bodyMat   = new THREE.MeshStandardMaterial({ color: 0x1e5c28, roughness: 0.85, metalness: 0.05, flatShading: true });
  const branchMat = new THREE.MeshStandardMaterial({ color: 0x0e3a18, roughness: 0.90, metalness: 0.05, flatShading: true });

  // Тело: ярусы-конусы
  TREE_TIERS.forEach(t => {
    const geo  = new THREE.ConeGeometry(t.radius, t.height, 20, 4);
    const mesh = new THREE.Mesh(geo, bodyMat);
    mesh.position.y = t.y + t.height / 2;
    group.add(mesh);
  });

  // Ствол
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.7, 2, 8),
    new THREE.MeshStandardMaterial({ color: 0x3a2515, roughness: 0.95 })
  );
  trunk.position.y = -0.5;
  group.add(trunk);

  // Ветки: инстансированный конус-«иголка»
  const branchGeo = new THREE.ConeGeometry(1, 1, 6, 1);
  branchGeo.translate(0, 0.5, 0); // основание в (0,0,0), вершина в (0,1,0)

  const matrices = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const branchDir = new THREE.Vector3();

  TREE_TIERS.forEach(tier => {
    const rows = 3;
    for (let row = 0; row < rows; row++) {
      const hf = 0.1 + (row / rows) * 0.7;
      const yWorld = tier.y + tier.height * hf;
      const r = tier.radius * (1 - hf);
      const count = Math.max(8, Math.floor(tier.radius * 5));

      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + row * 0.4 + Math.random() * 0.25;
        dir.set(Math.cos(angle), 0, Math.sin(angle));

        const tiltUp = 0.35 + Math.random() * 0.30;
        branchDir.copy(dir).multiplyScalar(Math.cos(tiltUp))
          .addScaledVector(up, Math.sin(tiltUp)).normalize();

        const length = (1.6 + Math.random() * 1.0) * (0.4 + tier.radius * 0.15);
        const baseRadius = length * 0.28;

        p.set(dir.x * r * 0.9, yWorld, dir.z * r * 0.9);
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
scene.add(createTree());

// ===================== STAR =====================
const star = new THREE.Mesh(
  new THREE.OctahedronGeometry(0.8, 0),
  new THREE.MeshStandardMaterial({
    color: 0xffd700, emissive: 0xffaa00, emissiveIntensity: 1.8,
    metalness: 0.9, roughness: 0.15, flatShading: true,
  })
);
star.position.y = 18.2;
scene.add(star);

// ===================== ORNAMENTS =====================
// Поздравления — редактируйте свободно. Имена, тексты, цвета.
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

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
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

function createOrnamentBall(color, text) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Фон = цвет шара
  ctx.fillStyle = '#' + color.toString(16).padStart(6, '0');
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Мягкий градиент для «глубины»
  const grad = ctx.createRadialGradient(
    canvas.width / 2, canvas.height / 2, 100,
    canvas.width / 2, canvas.height / 2, canvas.width / 2
  );
  grad.addColorStop(0, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Текст — по центру канваса (=> +X в локальных координатах сферы)
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 6;

  const maxWidth = canvas.width * 0.72;
  const lines = wrapText(ctx, text, maxWidth);
  const lineHeight = 52;
  const totalH = lines.length * lineHeight;
  const startY = canvas.height / 2 - totalH / 2 + lineHeight / 2;

  lines.forEach((line, i) => {
    ctx.fillText(line, canvas.width / 2, startY + i * lineHeight);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const mat = new THREE.MeshStandardMaterial({
    map: texture,
    metalness: 0.55,
    roughness: 0.35,
    emissive: new THREE.Color(color),
    emissiveIntensity: 0.12,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.55, 64, 32), mat);

  // Колпачок + колечко сверху
  const capMat = new THREE.MeshStandardMaterial({ color: 0xddcc88, metalness: 0.9, roughness: 0.2 });
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 8), capMat);
  cap.position.y = 0.6;
  mesh.add(cap);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.015, 6, 12), capMat);
  ring.position.y = 0.7;
  ring.rotation.x = Math.PI / 2;
  mesh.add(ring);

  return mesh;
}

const ornaments = [];
const ornamentGroup = new THREE.Group();
scene.add(ornamentGroup);

// Позиции шаров: высота и угол вокруг ёлки
const ballPlacements = [
  { y: 4.5,  angle: 0.4 },
  { y: 5.5,  angle: 2.3 },
  { y: 7.5,  angle: 4.7 },
  { y: 8.5,  angle: 1.0 },
  { y: 10.5, angle: 3.3 },
  { y: 11.5, angle: 5.5 },
  { y: 6.5,  angle: 3.9 },
  { y: 9.5,  angle: 5.9 },
];

const DEFAULT_CAMERA_POS = new THREE.Vector3(9, 9, 15);
const TEXT_LOCAL_DIR = new THREE.Vector3(1, 0, 0);

ballPlacements.forEach((bp, i) => {
  const g = greetings[i % greetings.length];
  const ball = createOrnamentBall(g.color, g.text);

  const r = radiusAtY(bp.y) * 1.05;
  ball.position.set(Math.cos(bp.angle) * r, bp.y, Math.sin(bp.angle) * r);

  // Разворачиваем текст «от» камеры по умолчанию
  const camDir = DEFAULT_CAMERA_POS.clone().sub(ball.position).normalize();
  const awayHorizontal = new THREE.Vector3(-camDir.x, 0, -camDir.z).normalize();
  const q0 = new THREE.Quaternion().setFromUnitVectors(TEXT_LOCAL_DIR, awayHorizontal);
  ball.quaternion.copy(q0);

  ball.userData = {
    initialQuat: ball.quaternion.clone(),
    greeting: g.text,
  };

  ornaments.push(ball);
  ornamentGroup.add(ball);
});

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
  color: 0xffffff, size: 0.15, transparent: true, opacity: 0.7, depthWrite: false,
}));
scene.add(snow);

// ===================== CONTROLS =====================
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 9, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minDistance = 4;
controls.maxDistance = 35;
controls.minPolarAngle = 0.2;
controls.maxPolarAngle = Math.PI - 0.2;

// ===================== INTERACTION =====================
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

let activeBall = null;
let savedCamPos = null;
let savedTarget = null;
let animating = false;
let animProgress = 0;
const ANIM_DURATION = 1.2;

const animState = {
  startCam: new THREE.Vector3(),
  endCam: new THREE.Vector3(),
  startTarget: new THREE.Vector3(),
  endTarget: new THREE.Vector3(),
  startQuat: new THREE.Quaternion(),
  endQuat: new THREE.Quaternion(),
  ball: null,
  returning: false,
};

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function startFlight(ball) {
  if (!savedCamPos) {
    savedCamPos = camera.position.clone();
    savedTarget = controls.target.clone();
  }

  animState.ball = ball;
  animState.returning = false;
  animState.startCam.copy(camera.position);
  animState.startTarget.copy(controls.target);
  animState.startQuat.copy(ball.quaternion);

  // Куда летит камера
  const dirToCam = camera.position.clone().sub(ball.position).normalize();
  animState.endCam.copy(ball.position).addScaledVector(dirToCam, 2.4);
  animState.endTarget.copy(ball.position);

  // Куда должен смотреть текст: на целевую камеру, по горизонтали
  const currentTextWorld = TEXT_LOCAL_DIR.clone().applyQuaternion(ball.quaternion);
  const desiredDir = animState.endCam.clone().sub(ball.position).normalize();
  const desiredHorizontal = new THREE.Vector3(desiredDir.x, 0, desiredDir.z).normalize();
  const rotQ = new THREE.Quaternion().setFromUnitVectors(currentTextWorld, desiredHorizontal);
  animState.endQuat.copy(rotQ).multiply(ball.quaternion);

  animating = true;
  animProgress = 0;
  controls.enabled = false;
}

function startReturn() {
  if (!activeBall) return;

  animState.ball = activeBall;
  animState.returning = true;
  animState.startCam.copy(camera.position);
  animState.startTarget.copy(controls.target);
  animState.startQuat.copy(activeBall.quaternion);

  animState.endCam.copy(savedCamPos);
  animState.endTarget.copy(savedTarget);
  animState.endQuat.copy(activeBall.userData.initialQuat);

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
    if (ball === activeBall) return;

    // Если был активный другой шар — вернём его в исходное положение
    if (activeBall) {
      activeBall.quaternion.copy(activeBall.userData.initialQuat);
    }

    activeBall = ball;
    startFlight(ball);
    document.getElementById('hint')?.classList.add('hidden');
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

  // Полёт камеры + разворот шара
  if (animating) {
    animProgress += delta / ANIM_DURATION;
    if (animProgress >= 1) {
      animProgress = 1;
      animating = false;
      controls.enabled = true;
      if (animState.returning) activeBall = null;
    }
    const t = easeInOut(animProgress);

    camera.position.lerpVectors(animState.startCam, animState.endCam, t);
    controls.target.lerpVectors(animState.startTarget, animState.endTarget, t);

    if (animState.ball) {
      animState.ball.quaternion.slerpQuaternions(animState.startQuat, animState.endQuat, t);
    }
  } else {
    controls.update();
  }

  // Звезда вращается
  star.rotation.y += delta * 0.6;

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
