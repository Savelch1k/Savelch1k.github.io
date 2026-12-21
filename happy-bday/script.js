const startBtn = document.getElementById('startBtn');
const startScreen = document.getElementById('startScreen');
const celebrationScreen = document.getElementById('celebrationScreen');
const candlesContainer = document.getElementById('candles');
const finalMessage = document.getElementById('finalMessage');

const CANDLE_COUNT = 5;
let extinguishedCount = 0;
let flameIdCounter = 0;

function createFlame() {
  const id = ++flameIdCounter;
  const flame = document.createElement('div');
  flame.className = 'flame';
  // Случайная задержка, чтобы огоньки «жили» по-разному
  flame.style.animationDelay = `${Math.random() * 0.12}s`;
  flame.innerHTML = `
    <svg class="flame-svg" viewBox="0 0 20 40" preserveAspectRatio="xMidYMax meet">
      <defs>
        <radialGradient id="fo${id}" cx="50%" cy="70%" r="55%">
          <stop offset="0%" stop-color="#ffe68c"/>
          <stop offset="35%" stop-color="#ffbb33"/>
          <stop offset="70%" stop-color="#ff6600"/>
          <stop offset="100%" stop-color="#cc2200"/>
        </radialGradient>
        <radialGradient id="fi${id}" cx="50%" cy="70%" r="55%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="55%" stop-color="#fff5b0"/>
          <stop offset="100%" stop-color="#ffbb33" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <path d="M10,0 C6,8 3,17 4,27 C5,35 8,39 10,39 C12,39 15,35 16,27 C17,17 14,8 10,0 Z" fill="url(#fo${id})"/>
      <path d="M10,14 C8,19 7,24 8,29 C8.5,33 9.5,36 10,36 C10.5,36 11.5,33 12,29 C13,24 12,19 10,14 Z" fill="url(#fi${id})"/>
    </svg>
  `;
  flame.querySelector('.flame-svg').style.animationDelay = `${Math.random() * 0.3}s`;
  return flame;
}

for (let i = 0; i < CANDLE_COUNT; i++) {
  const candle = document.createElement('div');
  candle.className = 'candle';
  candle.appendChild(createFlame());

  candle.addEventListener('click', () => {
    if (candle.classList.contains('extinguished')) return;

    // Дымок
    const smoke = document.createElement('div');
    smoke.className = 'smoke';
    candle.appendChild(smoke);
    setTimeout(() => smoke.remove(), 3200);

    // Гасим свечку
    candle.classList.add('extinguished');
    extinguishedCount++;

    if (extinguishedCount === CANDLE_COUNT) {
      setTimeout(finishCelebration, 500);
    }
  });

  candlesContainer.appendChild(candle);
}

startBtn.addEventListener('click', () => {
  document.body.classList.add('dark');
  startScreen.classList.add('hidden');
  celebrationScreen.classList.remove('hidden');
});

function finishCelebration() {
  document.body.classList.remove('dark');
  finalMessage.classList.remove('hidden');

  // Конфетти: несколько залпов
  setTimeout(() => {
    confetti({ particleCount: 160, spread: 100, origin: { y: 0.6 } });
  }, 100);

  // «Дождь» с боков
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
