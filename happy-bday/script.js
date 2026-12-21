const startBtn = document.getElementById('startBtn');
const startScreen = document.getElementById('startScreen');
const celebrationScreen = document.getElementById('celebrationScreen');
const candlesContainer = document.getElementById('candles');
const finalMessage = document.getElementById('finalMessage');

const CANDLE_COUNT = 5;
let extinguishedCount = 0;

// Создаём свечки
for (let i = 0; i < CANDLE_COUNT; i++) {
  const candle = document.createElement('div');
  candle.classList.add('candle');
  candle.addEventListener('click', () => {
    if (candle.classList.contains('extinguished')) return;
    candle.classList.add('extinguished');
    extinguishedCount++;
    if (extinguishedCount === CANDLE_COUNT) {
      finishCelebration();
    }
  });
  candlesContainer.appendChild(candle);
}

// Старт: выключаем свет и показываем торт
startBtn.addEventListener('click', () => {
  document.body.classList.add('dark');
  startScreen.classList.add('hidden');
  celebrationScreen.classList.remove('hidden');
});

function finishCelebration() {
  // Включаем свет
  document.body.classList.remove('dark');
  // Показываем надпись
  finalMessage.classList.remove('hidden');
  // Конфетти!
  confetti({
    particleCount: 200,
    spread: 160,
    origin: { y: 0.6 }
  });
  // Можно запустить ещё несколько залпов для красоты
  setTimeout(() => confetti({ particleCount: 100, spread: 120, origin: { x: 0.2, y: 0.5 } }), 300);
  setTimeout(() => confetti({ particleCount: 100, spread: 120, origin: { x: 0.8, y: 0.5 } }), 600);
}
