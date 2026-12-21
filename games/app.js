(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const API = {
    async request(path, opts = {}) {
      const res = await fetch(path, {
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        ...opts
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Ошибка сервера');
      return data;
    },
    register(username, password) { return this.request('/api/register', { method: 'POST', body: JSON.stringify({ username, password }) }); },
    login(username, password)    { return this.request('/api/login',    { method: 'POST', body: JSON.stringify({ username, password }) }); },
    logout()                     { return this.request('/api/logout',   { method: 'POST' }); },
    me()                         { return this.request('/api/me'); },
    saveProgress(gameId, payload){ return this.request('/api/progress', { method: 'POST', body: JSON.stringify({ gameId, ...payload }) }); }
  };

  const state = {
    user: null,
    progress: {},
    currentGame: null,
    authMode: 'login',
    // snake runtime
    snake: null,
    snakeTimer: null,
    snakeLastTick: 0,
    snakePaused: false,
    snakeStarted: false
  };

  // ---------- Views ----------
  function showView(name) {
    for (const id of ['boot', 'auth-view', 'menu-view', 'game-view', 'chess-view', 'survivors-view', 'flappy-view']) {
      const el = $(id);
      if (el) el.classList.add('hidden');
    }
    if (name === 'auth') { $('auth-view').classList.remove('hidden'); $('auth-form').username.focus(); }
    if (name === 'menu') { $('menu-view').classList.remove('hidden'); }
    if (name === 'game') { $('game-view').classList.remove('hidden'); }
    if (name === 'chess') { $('chess-view').classList.remove('hidden'); }
    if (name === 'survivors') { $('survivors-view').classList.remove('hidden'); }
    if (name === 'flappy') { $('flappy-view').classList.remove('hidden'); }
  }

  // ---------- Auth ----------
  function setAuthMode(mode) {
    state.authMode = mode;
    document.querySelectorAll('.auth-tab').forEach(t => {
      t.classList.toggle('active', t.dataset.tab === mode);
    });
    $('auth-submit').textContent = mode === 'login' ? 'Войти' : 'Создать аккаунт';
    $('auth-form').password.autocomplete = mode === 'login' ? 'current-password' : 'new-password';
  }

  async function onAuthSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const username = form.username.value.trim();
    const password = form.password.value;
    const errEl = $('auth-error');
    errEl.textContent = '';
    $('auth-submit').disabled = true;
    try {
      const data = state.authMode === 'login'
        ? await API.login(username, password)
        : await API.register(username, password);
      state.user = data.username;
      state.progress = data.progress || {};
      form.reset();
      enterMenu();
    } catch (err) {
      errEl.textContent = err.message;
    } finally {
      $('auth-submit').disabled = false;
    }
  }

  // ---------- Menu ----------
  function enterMenu() {
    $('menu-username').textContent = state.user;
    $('game-username').textContent = state.user;
    showView('menu');
    buildCarousel();
  }

  function buildCarousel() {
    Carousel.init($('carousel'), window.GAME_REGISTRY, {
      onChange(game) {
        renderMenuInfo(game);
        const play = $('play-btn');
        play.disabled = !game.available;
        play.textContent = game.available ? 'Играть' : 'Скоро';
      },
      onSelect(game) {
        if (game.id === 'snake') startSnake();

        else if (game.id === 'chess') {
          stopSnakeLoop();
          state.snakeStarted = false;
          $('chess-username').textContent = state.user;
          showView('chess');
          ChessGame.start();
          ChessGame.setOnWin(async () => {
            try {
              const data = await API.saveProgress('chess', {
                score: (state.progress.chess?.best || 0) + 1,
                food: 0,
                length: 0
              });
              state.progress.chess = data.progress;
              renderMenuInfo(window.GAME_REGISTRY.find(g => g.id === 'chess'));
            } catch (e) {
              console.warn('Не удалось сохранить победу:', e.message);
            }
          });
        }

        else if (game.id === 'survivors') {
          stopSnakeLoop();
          state.snakeStarted = false;
          if (window.SurvivorsGame && SurvivorsGame.stop) SurvivorsGame.stop();
          $('surv-username').textContent = state.user;
          showView('survivors');
          SurvivorsGame.start();
          SurvivorsGame.setOnEnd(async (finalState) => {
            const timeSec = Math.floor(finalState.time);
            try {
              const data = await API.saveProgress('survivors', {
                score: timeSec,
                food: finalState.kills,
                length: finalState.player.level
              });
              state.progress.survivors = data.progress;
              renderMenuInfo(window.GAME_REGISTRY.find(g => g.id === 'survivors'));
            } catch (e) {
              console.warn('Не удалось сохранить прогресс:', e.message);
            }
          });
        }

        else if (game.id === 'flappy') {
          stopSnakeLoop();
          state.snakeStarted = false;
          if (window.SurvivorsGame && SurvivorsGame.stop) SurvivorsGame.stop();
          $('flappy-username').textContent = state.user;
          showView('flappy');
          FlappyGame.setBest(state.progress.flappy?.best || 0);
          FlappyGame.start(state.progress.flappy?.best || 0);
          FlappyGame.setOnEnd(async (finalState) => {
            try {
              const data = await API.saveProgress('flappy', {
                score: finalState.score,
                food: finalState.score,
                length: finalState.score
              });
              state.progress.flappy = data.progress;
              FlappyGame.setBest(data.progress.best || finalState.best);
              renderMenuInfo(window.GAME_REGISTRY.find(g => g.id === 'flappy'));
            } catch (e) {
              console.warn('Не удалось сохранить прогресс:', e.message);
            }
          });
        }
      }
    });
  }

  function renderMenuInfo(game) {
    $('info-title').textContent = game.title;
    $('info-desc').textContent = game.description;
    const best = state.progress[game.id]?.best || 0;
    $('info-meta').innerHTML = `
      <span>${game.year}</span>
      <span>${game.developer}</span>
      ${game.available ? `<span class="accent">Рекорд: ${best}</span>` : `<span class="soon">${game.tagline}</span>`}
    `;
  }

  // ---------- Snake game ----------
  function startSnake() {
    state.currentGame = 'snake';
    $('game-title').textContent = 'Змейка';
    showView('game');
    resetSnake();
  }

  function resetSnake() {
    stopSnakeLoop();
    state.snake = SnakeLogic.createState(20, 20);
    state.snakePaused = false;
    state.snakeStarted = false;
    state.snakeLastTick = 0;
    SnakeLogic.spawnFood(state.snake);
    updateSnakeStats();
    drawSnake();
    showOverlay('Змейка', 'Enter / Старт — начать игру. Стрелки или WASD — управление. P / Esc — пауза.', 'Старт');
  }

  function startSnakeLoop() {
    state.snakeStarted = true;
    state.snakePaused = false;
    hideOverlay();
    state.snakeLastTick = performance.now();
    cancelAnimationFrame(state.snakeTimer);
    const loop = (now) => {
      if (state.snakePaused || !state.snakeStarted) return;
      const interval = Math.max(60, 150 - state.snake.foodEaten * 6);
      if (now - state.snakeLastTick >= interval) {
        state.snakeLastTick = now;
        const r = SnakeLogic.step(state.snake);
        drawSnake();
        updateSnakeStats();
        if (r.event === 'die' || r.event === 'win') {
          onSnakeEnd(r);
          return;
        }
      }
      state.snakeTimer = requestAnimationFrame(loop);
    };
    state.snakeTimer = requestAnimationFrame(loop);
  }

  function stopSnakeLoop() {
    cancelAnimationFrame(state.snakeTimer);
    state.snakeTimer = null;
  }

  function togglePause() {
    if (!state.snakeStarted || !state.snake.alive || state.snake.won) return;
    state.snakePaused = !state.snakePaused;
    if (state.snakePaused) {
      stopSnakeLoop();
      showOverlay('Пауза', 'P / Esc или Enter — продолжить', 'Продолжить');
    } else {
      state.snakeLastTick = performance.now();
      hideOverlay();
      startSnakeLoop();
    }
  }

  async function onSnakeEnd(result) {
    stopSnakeLoop();
    state.snakeStarted = false;
    drawSnake();
    const s = state.snake;
    if (result.event === 'win') {
      showOverlay('Победа!', `Счёт: ${s.score}. Поле заполнено!`, 'Ещё раз');
    } else {
      showOverlay('Игра окончена', `Счёт: ${s.score} · Еды: ${s.foodEaten} · Длина: ${s.length}`, 'Ещё раз');
    }
    try {
      const data = await API.saveProgress('snake', {
        score: s.score,
        food: s.foodEaten,
        length: s.length
      });
      state.progress.snake = data.progress;
      renderMenuInfo({ ...window.GAME_REGISTRY[0] });
      updateSnakeStats();
    } catch (e) {
      console.warn('Не удалось сохранить прогресс:', e.message);
    }
  }

  function updateSnakeStats() {
    const s = state.snake;
    if (!s) return;
    $('score-value').textContent = s.score;
    $('best-value').textContent = state.progress.snake?.best || 0;
    $('stat-games').textContent  = state.progress.snake?.games || 0;
    $('stat-food').textContent   = state.progress.snake?.totalFood || 0;
    $('stat-length').textContent = s.length;
  }

  function drawSnake() {
    const c = $('game-canvas');
    const ctx = c.getContext('2d');
    const s = state.snake;
    if (!s) return;
    const cell = c.width / s.cols;
    ctx.fillStyle = '#9bbc0f';
    ctx.fillRect(0, 0, c.width, c.height);

    // лёгкая сетка
    ctx.fillStyle = 'rgba(15,56,15,0.06)';
    for (let i = 0; i <= s.cols; i++) {
      ctx.fillRect(i * cell, 0, 1, c.height);
      ctx.fillRect(0, i * cell, c.width, 1);
    }

    // еда
    if (s.food) {
      ctx.fillStyle = '#0f380f';
      ctx.fillRect(s.food.x * cell + 2, s.food.y * cell + 2, cell - 4, cell - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(s.food.x * cell + 2, s.food.y * cell + 2, (cell - 4) / 2, (cell - 4) / 2);
    }

    // змейка
    s.snake.forEach((seg, i) => {
      ctx.fillStyle = i === 0 ? '#0f380f' : '#1f5220';
      ctx.fillRect(seg.x * cell + 1, seg.y * cell + 1, cell - 2, cell - 2);
    });

    // «глаза» головы
    if (s.snake[0]) {
      const h = s.snake[0];
      ctx.fillStyle = '#9bbc0f';
      const ex = s.dir.x, ey = s.dir.y;
      const cx = h.x * cell + cell / 2;
      const cy = h.y * cell + cell / 2;
      ctx.fillRect(cx + ex * 3 - 2 + ey * 3, cy + ey * 3 - 2 + ex * 3, 2, 2);
      ctx.fillRect(cx + ex * 3 - 2 - ey * 3, cy + ey * 3 - 2 - ex * 3, 2, 2);
    }
  }

  function showOverlay(title, text, btn) {
    $('overlay-title').textContent = title;
    $('overlay-text').textContent = text;
    $('overlay-btn').textContent = btn;
    $('overlay').classList.remove('hidden');
  }
  function hideOverlay() { $('overlay').classList.add('hidden'); }

  function onOverlayBtn() {
    if (!state.snake) return;
    if (!state.snake.alive || state.snake.won) { resetSnake(); startSnakeLoop(); return; }
    if (state.snakePaused) { togglePause(); return; }
    if (!state.snakeStarted) startSnakeLoop();
  }

  // ---------- Input ----------
  const KEY_DIRS = {
    ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
    ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 },
    w: { x: 0, y: -1 }, s: { x: 0, y: 1 }, a: { x: -1, y: 0 }, d: { x: 1, y: 0 },
    W: { x: 0, y: -1 }, S: { x: 0, y: 1 }, A: { x: -1, y: 0 }, D: { x: 1, y: 0 }
  };

  document.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const inGame = !$('game-view').classList.contains('hidden');
    const inMenu = !$('menu-view').classList.contains('hidden');

    if (inMenu) {
      if (e.key === 'ArrowLeft')  { Carousel.prev(); e.preventDefault(); }
      if (e.key === 'ArrowRight') { Carousel.next(); e.preventDefault(); }
      if (e.key === 'Enter')      { Carousel.select(); e.preventDefault(); }
      return;
    }

    if (!inGame) return;

    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (state.snakeStarted) { togglePause(); e.preventDefault(); }
      return;
    }
    if (e.key === 'Enter') {
      if (!state.snakeStarted || state.snakePaused || !state.snake.alive) onOverlayBtn();
      e.preventDefault();
      return;
    }
    const dir = KEY_DIRS[e.key];
    if (dir) {
      if (!state.snakeStarted) startSnakeLoop();
      SnakeLogic.setDirection(state.snake, dir);
      e.preventDefault();
    }
  });

  // ---------- Touch / swipe на карусели ----------
  let touchStartX = null;
  $('carousel-stage').addEventListener('touchstart', (e) => {
    touchStartX = e.touches[0].clientX;
  }, { passive: true });
  $('carousel-stage').addEventListener('touchend', (e) => {
    if (touchStartX == null) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 40) dx < 0 ? Carousel.next() : Carousel.prev();
    touchStartX = null;
  });

  // колесо мыши
  let wheelLock = 0;
  $('carousel-stage').addEventListener('wheel', (e) => {
    const now = Date.now();
    if (now - wheelLock < 250) return;
    if (Math.abs(e.deltaX) < 10 && Math.abs(e.deltaY) < 10) return;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (delta > 0) Carousel.next(); else Carousel.prev();
    wheelLock = now;
    e.preventDefault();
  }, { passive: false });

  // свайпы на канвасе змейки
  let snakeTouch = null;
  $('game-canvas').addEventListener('touchstart', (e) => {
    snakeTouch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }, { passive: true });
  $('game-canvas').addEventListener('touchend', (e) => {
    if (!snakeTouch) return;
    const dx = e.changedTouches[0].clientX - snakeTouch.x;
    const dy = e.changedTouches[0].clientY - snakeTouch.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
    let dir;
    if (Math.abs(dx) > Math.abs(dy)) dir = dx > 0 ? { x: 1, y: 0 } : { x: -1, y: 0 };
    else dir = dy > 0 ? { x: 0, y: 1 } : { x: 0, y: -1 };
    if (!state.snakeStarted) startSnakeLoop();
    SnakeLogic.setDirection(state.snake, dir);
    snakeTouch = null;
  });

  // ---------- Wiring ----------
  $('auth-form').addEventListener('submit', onAuthSubmit);
  document.querySelectorAll('.auth-tab').forEach(tab => {
    tab.addEventListener('click', () => setAuthMode(tab.dataset.tab));
  });
  $('logout-btn').addEventListener('click', async () => {
    try { await API.logout(); } catch {}
    state.user = null; state.progress = {};
    showView('auth');
  });
  $('prev-btn').addEventListener('click', () => Carousel.prev());
  $('next-btn').addEventListener('click', () => Carousel.next());
  $('play-btn').addEventListener('click', () => Carousel.select());
  $('back-btn').addEventListener('click', () => {
    stopSnakeLoop();
    state.snakeStarted = false;
    enterMenu();
  });
  $('overlay-btn').addEventListener('click', onOverlayBtn);
  $('pause-btn').addEventListener('click', togglePause);
  $('chess-back-btn').addEventListener('click', () => showView('menu'));

  $('surv-back-btn').addEventListener('click', () => {
    if (window.SurvivorsGame && SurvivorsGame.stop) SurvivorsGame.stop();
    showView('menu');
  });

  const flappyBack = $('flappy-back-btn');
  if (flappyBack) flappyBack.addEventListener('click', () => {
    if (window.FlappyGame && FlappyGame.stop) FlappyGame.stop();
    showView('menu');
  });

  document.querySelectorAll('#dpad button').forEach(b => {
    b.addEventListener('click', () => {
      const map = {
        up: { x: 0, y: -1 }, down: { x: 0, y: 1 },
        left: { x: -1, y: 0 }, right: { x: 1, y: 0 }
      };
      if (!state.snake) return;
      if (!state.snakeStarted) startSnakeLoop();
      SnakeLogic.setDirection(state.snake, map[b.dataset.dir]);
    });
  });

  // ---------- Boot ----------
  (async function boot() {
    showView('boot');
    try {
      const data = await API.me();
      state.user = data.username;
      state.progress = data.progress || {};
      setTimeout(() => enterMenu(), 350);
    } catch {
      setTimeout(() => { showView('auth'); setAuthMode('login'); }, 350);
    }
  })();
})();