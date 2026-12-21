(function (global) {
  'use strict';

  function createState(cols = 20, rows = 20) {
    const cx = Math.floor(cols / 2);
    const cy = Math.floor(rows / 2);
    const snake = [
      { x: cx,     y: cy },
      { x: cx - 1, y: cy },
      { x: cx - 2, y: cy }
    ];
    return {
      cols, rows, snake,
      dir: { x: 1, y: 0 },
      pendingDir: null,
      food: null,
      score: 0,
      foodEaten: 0,
      length: snake.length,
      alive: true,
      won: false
    };
  }

  function spawnFood(state, rng = Math.random) {
    const occupied = new Set(state.snake.map(s => s.x + ',' + s.y));
    const free = [];
    for (let y = 0; y < state.rows; y++) {
      for (let x = 0; x < state.cols; x++) {
        if (!occupied.has(x + ',' + y)) free.push({ x, y });
      }
    }
    state.food = free.length ? free[Math.floor(rng() * free.length)] : null;
  }

  function setDirection(state, dir) {
    if (!state.alive || state.won) return false;
    if (!dir || (dir.x === 0 && dir.y === 0)) return false;
    const base = state.pendingDir || state.dir;
    if (base.x === dir.x && base.y === dir.y) return false;
    if (base.x === -dir.x && base.y === -dir.y) return false;
    if (state.dir.x === -dir.x && state.dir.y === -dir.y) return false;
    state.pendingDir = { x: dir.x, y: dir.y };
    return true;
  }

  function step(state) {
    if (!state.alive || state.won) return { event: 'noop' };

    if (state.pendingDir) { state.dir = state.pendingDir; state.pendingDir = null; }

    const head = state.snake[0];
    const nx = head.x + state.dir.x;
    const ny = head.y + state.dir.y;

    if (nx < 0 || ny < 0 || nx >= state.cols || ny >= state.rows) {
      state.alive = false;
      return { event: 'die', reason: 'wall' };
    }

    const willGrow = !!(state.food && state.food.x === nx && state.food.y === ny);
    const limit = willGrow ? state.snake.length : state.snake.length - 1;
    for (let i = 0; i < limit; i++) {
      if (state.snake[i].x === nx && state.snake[i].y === ny) {
        state.alive = false;
        return { event: 'die', reason: 'self' };
      }
    }

    state.snake.unshift({ x: nx, y: ny });

    if (willGrow) {
      state.score += 1;
      state.foodEaten += 1;
      state.length = state.snake.length;
      spawnFood(state);
      if (!state.food) {
        state.won = true;
        return { event: 'win', score: state.score };
      }
      return { event: 'eat', score: state.score };
    }
    state.snake.pop();
    return { event: 'move' };
  }

  const api = { createState, spawnFood, setDirection, step };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (global) global.SnakeLogic = api;
})(typeof window !== 'undefined' ? window : null);