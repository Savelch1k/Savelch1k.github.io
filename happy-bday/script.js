// === Получаем элементы ===
const startBtn = document.getElementById('startBtn');
const startScreen = document.getElementById('startScreen');
const celebrationScreen = document.getElementById('celebrationScreen');
const cakeEl = document.getElementById('cake');
const finalMessage = document.getElementById('finalMessage');

console.log('script.js загружен');

// === Кнопка «Начать» подключается ПЕРВОЙ ===
if (startBtn && startScreen && celebrationScreen) {
  startBtn.addEventListener('click', () => {
    document.body.classList.add('dark');
    startScreen.classList.add('hidden');
    celebrationScreen.classList.remove('hidden');
  });
} else {
  console.error('Не найдены элементы стартового экрана', {
    startBtn, startScreen, celebrationScreen
  });
}

// === Свечки ===
const CANDLE_COUNT = 5;
let extinguishedCount = 0;
let flameIdCounter = 0;

function generateCandlePositions(count) {
  const positions = [];
  const cx = 110;
  const cy = 32.5;
  const rx = 86;
  const ry = 21;

  for (let i = 0; i < count; i++) {
    let placed = false;

    for (let attempt = 0; attempt < 500; attempt++) {
      const u = (Math.random() * 2 - 1) * 0.82;
      const x = cx + u * rx;

      if (positions.some(p => Math.abs(p.x - x) < 26)) continue;

      const maxV = Math.sqrt(Math.max(0, 0.86 * 0.86 - u * u));
      const v = (Math.random() * 2 - 1) * maxV;
      const y = cy + v * ry;

      if (positions.some(p => Math.hypot(p.x - x, (p.y - y) * 1.4) < 30)) continue;

      positions.push({ x, y, v });
      placed = true;
      break;
    }

    if (!placed) {
      const slot = count > 1 ? (i / (count - 1)) * 1.44 - 0.72 : 0;
      const u = slot + (Math.random() - 0.5) * 0.1;
      const maxV = Math.sqrt(Math.max(0, 0.84 * 0.84 - u * u));
      const v = (Math.random() * 2 - 1) * maxV * 0.85;
      positions.push({
        x: cx + u * rx,
        y: cy + v * ry,
        v
      });
    }
  }

  positions.sort((a, b) => a.y - b.y);
  return positions;
}

function createFlame() {
  const id = ++flameIdCounter;
  const flame = document.createElement('div');
  flame.className = 'flame';
  flame.style.animationDelay = `${(Math.random() * 0.14).toFixed(2)}s`;
  flame.style.animationDuration = `${(0.14 + Math.random() * 0.05).toFixed(2)}s`;

  flame.innerHTML = `
    <svg class="flame-svg" viewBox="0 0 20 40" preserveAspectRatio="xMidYMax meet">
      <defs>
        <radialGradient id="fo${id}" cx="50%" cy="72%" r="55%">
          <stop offset="0%" stop-color="#fff0a8"/>
          <stop offset="30%" stop-color="#ffc233"/>
          <stop offset="68%" stop-color="#ff6600"/>
          <stop offset="100%" stop-color="#c81e00"/>
        </radialGradient>
        <radialGradient id="fi${id}" cx="50%" cy="72%" r="55%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="50%" stop-color="#fff8c4"/>
          <stop offset="100%" stop-color="#ffbb33" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <path d="M10,0 C5.8,7.5 2.8,17 4,27 C5,35 8,39.2 10,39.2 C12,39.2 15,35 16,27 C17.2,17 14.2,7.5 10,0 Z" fill="url(#fo${id})"/>
      <path d="M10,13 C8,18.5 6.8,24 7.8,29.5 C8.4,33.5 9.4,36.2 10,36.2 C10.6,36.2 11.6,33.5 12.2,29.5 C13.2,24 12,18.5 10,13 Z" fill="url(#fi${id})"/>
    </svg>
  `;

  const svg = flame.querySelector('.flame-svg');
  svg.style.animationDelay = `${(Math.random() * 0.3).toFixed(2)}s`;
  svg.style.animationDuration = `${(0.36 + Math.random() * 0.14).toFixed(2)}s`;

  return flame;
}

if (cakeEl) {
  const candlePositions = generateCandlePositions(CANDLE_COUNT);

  candlePositions.forEach((pos, index) => {
    const candle = document.createElement('div');
    candle.className = 'candle';

    const scale = 0.85 + ((pos.v + 0.9) / 1.8) * 0.26;

    candle.style.left = `${pos.x}px`;
    candle.style.top = `${pos.y}px`;
    candle.style.setProperty('--scale', scale.toFixed(3));
    candle.style.zIndex = 12 + index;

    const hit = document.createElement('div');
    hit.className = 'candle-hit';

    const shadow = document.createElement('div');
    shadow.className = 'candle-shadow';

    const flame = createFlame();

    candle.append(hit, shadow, flame);

    candle.addEventListener('click', () => {
      if (candle.classList.contains('extinguished')) return;

      [0, 160].forEach((delay, idx) => {
        setTimeout(() => {
          if (!candle.isConnected) return;
          const smoke = document.createElement('div');
          smoke.className = 'smoke';
          smoke.style.animationDuration = `${(2.6 + idx * 0.4).toFixed(2)}s`;
          candle.appendChild(smoke);
          setTimeout(() => smoke.remove(), 3200);
        }, delay);
      });

      candle.classList.add('extinguished');
      extinguishedCount++;

      if (extinguishedCount === CANDLE_COUNT) {
        setTimeout(finishCelebration, 550);
      }
    });

    cakeEl.appendChild(candle);
  });
} else {
  console.error('Не найден элемент #cake — свечки не созданы');
}

function finishCelebration() {
  document.body.classList.remove('dark');
  if (finalMessage) finalMessage.classList.remove('hidden');

  if (typeof confetti !== 'function') {
    console.warn('Библиотека конфетти не загрузилась — салют пропущен');
    return;
  }

  setTimeout(() => {
    confetti({ particleCount: 160, spread: 100, origin: { y: 0.6 } });
  }, 100);

  const duration = 2800;
  const end = Date.now() + duration;
  (function frame() {
    confetti({
      particleCount: 3,
      angle: 60,
      spread: 55,
      origin: { x: 0, y: 0.7 },
      colors: ['#ffb347', '#ff8c00', '#ff6b6b', '#fff5e6']
    });
    confetti({
      particleCount: 3,
      angle: 120,
      spread: 55,
      origin: { x: 1, y: 0.7 },
      colors: ['#ffb347', '#ff8c00', '#ff6b6b', '#fff5e6']
    });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();
}
