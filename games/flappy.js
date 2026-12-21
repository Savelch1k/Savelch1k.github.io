(function () {
  'use strict';
  const $ = id => document.getElementById(id);

  const W = 420, H = 640;
  const GROUND_H = 72;
  const GRAVITY = 1500;
  const FLAP_V = -430;
  const MAX_FALL = 620;
  const PIPE_W = 66;

  let canvas, ctx;
  let rafId = null;
  let lastTime = 0;
  let running = false;

  let phase = 'ready'; // ready | playing | over
  let bird, pipes, clouds, score, bestScore = 0;
  let groundOffset = 0;
  let spawnTimer = 0;
  let pipeSpeed = 165;
  let flapAnim = 0;
  let onEnd = null;
  let keysBound = false;

  function resetGame() {
    phase = 'ready';
    bird = { x: 110, y: H * 0.42, vy: 0, r: 14, rot: 0 };
    pipes = [];
    clouds = [
      { x: 80,  y: 110, s: 1.0 },
      { x: 280, y: 170, s: 0.7 },
      { x: 180, y: 70,  s: 0.85 },
      { x: 360, y: 250, s: 0.6 }
    ];
    score = 0;
    groundOffset = 0;
    spawnTimer = 0;
    pipeSpeed = 165;
    flapAnim = 0;
    updateHud();
  }

  function updateHud() {
    const sc = $('flappy-score');
    if (sc) sc.textContent = score;
    const bs = $('flappy-best');
    if (bs) bs.textContent = bestScore;
    const ov = $('flappy-overlay');
    if (ov) {
      if (phase === 'ready') {
        ov.classList.remove('hidden');
        $('flappy-ov-title').textContent = 'Готов?';
        $('flappy-ov-text').textContent = 'Пробел, клик или тап — взмах крылом';
        $('flappy-ov-btn').textContent = 'Старт';
      } else if (phase === 'over') {
        ov.classList.remove('hidden');
        $('flappy-ov-title').textContent = 'Игра окончена';
        $('flappy-ov-text').textContent = `Счёт: ${score} · Рекорд: ${bestScore}`;
        $('flappy-ov-btn').textContent = 'Ещё раз';
      } else {
        ov.classList.add('hidden');
      }
    }
  }

  function flap() {
    if (phase === 'ready') {
      phase = 'playing';
      spawnTimer = 0.6;
      updateHud();
    }
    if (phase !== 'playing') return;
    bird.vy = FLAP_V;
    flapAnim = 1;
  }

  function spawnPipe() {
    const margin = 90;
    const gap = Math.max(132, 168 - Math.floor(score / 6) * 4);
    const minY = margin;
    const maxY = H - GROUND_H - margin - gap;
    const gapY = minY + Math.random() * (maxY - minY);
    pipes.push({ x: W + 20, gapY, gap, passed: false });
  }

  function circleRectHit(cx, cy, cr, rx, ry, rw, rh) {
    const nx = Math.max(rx, Math.min(cx, rx + rw));
    const ny = Math.max(ry, Math.min(cy, ry + rh));
    const dx = cx - nx, dy = cy - ny;
    return dx * dx + dy * dy < cr * cr;
  }

  function update(dt) {
    for (const c of clouds) {
      c.x -= (14 * c.s) * dt;
      if (c.x < -90) {
        c.x = W + 60 + Math.random() * 80;
        c.y = 60 + Math.random() * 200;
        c.s = 0.55 + Math.random() * 0.5;
      }
    }

    if (phase === 'ready') {
      bird.y = H * 0.42 + Math.sin(performance.now() / 260) * 10;
      bird.vy = 0;
      bird.rot = 0;
      groundOffset = (groundOffset + 90 * dt) % 36;
      return;
    }

    if (phase === 'over') {
      bird.vy = Math.min(MAX_FALL, bird.vy + GRAVITY * dt);
      bird.y += bird.vy * dt;
      bird.rot = Math.min(1.35, bird.rot + 4.5 * dt);
      const floor = H - GROUND_H - bird.r;
      if (bird.y > floor) {
        bird.y = floor;
        bird.vy = 0;
      }
      return;
    }

    groundOffset = (groundOffset + pipeSpeed * dt) % 36;
    pipeSpeed = Math.min(245, 165 + score * 2.2);

    if (flapAnim > 0) flapAnim = Math.max(0, flapAnim - dt * 6);

    bird.vy = Math.min(MAX_FALL, bird.vy + GRAVITY * dt);
    bird.y += bird.vy * dt;
    bird.rot = Math.max(-0.45, Math.min(1.25, bird.vy / 520));

    if (bird.y < bird.r) {
      bird.y = bird.r;
      bird.vy = 0;
    }

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnPipe();
      spawnTimer = Math.max(1.15, 1.55 - score * 0.015);
    }

    for (let i = pipes.length - 1; i >= 0; i--) {
      const p = pipes[i];
      p.x -= pipeSpeed * dt;

      if (!p.passed && p.x + PIPE_W < bird.x - bird.r) {
        p.passed = true;
        score++;
        if (score > bestScore) bestScore = score;
        updateHud();
      }

      const topH = p.gapY;
      const botY = p.gapY + p.gap;
      const botH = H - GROUND_H - botY;
      if (
        circleRectHit(bird.x, bird.y, bird.r, p.x, 0, PIPE_W, topH) ||
        circleRectHit(bird.x, bird.y, bird.r, p.x, botY, PIPE_W, botH)
      ) {
        die();
        return;
      }

      if (p.x + PIPE_W < -10) pipes.splice(i, 1);
    }

    if (bird.y + bird.r >= H - GROUND_H) {
      bird.y = H - GROUND_H - bird.r;
      die();
    }
  }

  function die() {
    if (phase === 'over') return;
    phase = 'over';
    flapAnim = 0;
    updateHud();
    if (onEnd) onEnd({ score, best: bestScore, pipes: score });
  }

  function drawCloud(c) {
    const s = c.s;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(c.x, c.y, 22 * s, 0, Math.PI * 2);
    ctx.arc(c.x + 24 * s, c.y + 4 * s, 18 * s, 0, Math.PI * 2);
    ctx.arc(c.x - 22 * s, c.y + 6 * s, 16 * s, 0, Math.PI * 2);
    ctx.arc(c.x + 4 * s, c.y - 12 * s, 18 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPipe(p) {
    const topH = p.gapY;
    const botY = p.gapY + p.gap;
    const botH = H - GROUND_H - botY;

    const grad = ctx.createLinearGradient(p.x, 0, p.x + PIPE_W, 0);
    grad.addColorStop(0, '#5a8f28');
    grad.addColorStop(0.25, '#9ce659');
    grad.addColorStop(0.55, '#73bf2e');
    grad.addColorStop(1, '#3f6b18');

    ctx.fillStyle = grad;
    ctx.fillRect(p.x, 0, PIPE_W, topH);
    ctx.fillRect(p.x, botY, PIPE_W, botH);

    ctx.strokeStyle = '#2c4a12';
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x + 1, -2, PIPE_W - 2, topH + 2);
    ctx.strokeRect(p.x + 1, botY, PIPE_W - 2, botH + 2);

    const capH = 26, capOver = 5;
    ctx.fillStyle = grad;
    ctx.fillRect(p.x - capOver, topH - capH, PIPE_W + capOver * 2, capH);
    ctx.strokeRect(p.x - capOver, topH - capH, PIPE_W + capOver * 2, capH);
    ctx.fillRect(p.x - capOver, botY, PIPE_W + capOver * 2, capH);
    ctx.strokeRect(p.x - capOver, botY, PIPE_W + capOver * 2, capH);

    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(p.x + 8, 4, 8, Math.max(0, topH - capH - 8));
    ctx.fillRect(p.x + 8, botY + capH + 4, 8, Math.max(0, botH - capH - 8));
  }

  function drawBird() {
    const x = bird.x, y = bird.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(bird.rot);

    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(2, bird.r + 4, bird.r * 0.9, bird.r * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffd93b';
    ctx.strokeStyle = '#2b2b2b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, bird.r + 3, bird.r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fff4b0';
    ctx.beginPath();
    ctx.ellipse(2, 4, bird.r * 0.75, bird.r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    const wingAngle = phase === 'playing'
      ? Math.sin(performance.now() / 70) * 0.5 - flapAnim * 0.8
      : Math.sin(performance.now() / 260) * 0.25;
    ctx.save();
    ctx.translate(-3, 1);
    ctx.rotate(wingAngle);
    ctx.fillStyle = '#fff4b0';
    ctx.strokeStyle = '#2b2b2b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(-4, 0, 9, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#2b2b2b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(6, -5, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(8, -5, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ff8c42';
    ctx.strokeStyle = '#2b2b2b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(12, 1);
    ctx.lineTo(24, 4);
    ctx.lineTo(12, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function draw() {
    if (!ctx) return;

    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#4ec0ca');
    sky.addColorStop(0.7, '#9be7ff');
    sky.addColorStop(1, '#d9f6ff');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(120, 200, 170, 0.35)';
    ctx.beginPath();
    ctx.moveTo(0, H - GROUND_H);
    for (let x = 0; x <= W; x += 40) {
      const h = Math.sin((x + 40) / 90) * 18 + Math.cos(x / 55) * 10;
      ctx.lineTo(x, H - GROUND_H - 30 + h);
    }
    ctx.lineTo(W, H - GROUND_H);
    ctx.closePath();
    ctx.fill();

    for (const c of clouds) drawCloud(c);
    for (const p of pipes) drawPipe(p);

    const groundY = H - GROUND_H;
    ctx.fillStyle = '#ded895';
    ctx.fillRect(0, groundY, W, GROUND_H);

    ctx.fillStyle = '#73bf2e';
    ctx.fillRect(0, groundY, W, 12);
    ctx.fillStyle = '#5a8f28';
    ctx.fillRect(0, groundY + 12, W, 4);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, groundY + 16, W, GROUND_H - 16);
    ctx.clip();
    ctx.strokeStyle = '#c9c286';
    ctx.lineWidth = 6;
    for (let x = -60 - groundOffset; x < W + 60; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, groundY + 16);
      ctx.lineTo(x + 22, H);
      ctx.stroke();
    }
    ctx.restore();

    drawBird();
  }

  function tick(now) {
    if (!running) { rafId = null; return; }
    const dt = Math.min(0.033, (now - lastTime) / 1000 || 0);
    lastTime = now;
    update(dt);
    draw();
    rafId = requestAnimationFrame(tick);
  }

  function onKeyDown(e) {
    const view = $('flappy-view');
    if (!view || view.classList.contains('hidden')) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;

    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW' || e.key === ' ') {
      e.preventDefault();
      if (phase === 'over') {
        resetGame();
        flap();
      } else {
        flap();
      }
    }
  }

  function onPointer(e) {
    const view = $('flappy-view');
    if (!view || view.classList.contains('hidden')) return;
    if (e.target && e.target.id === 'flappy-ov-btn') return;
    e.preventDefault();
    if (phase === 'over') {
      resetGame();
      flap();
    } else {
      flap();
    }
  }

  function bindEvents() {
    if (keysBound) return;
    keysBound = true;
    window.addEventListener('keydown', onKeyDown);
    if (canvas) {
      canvas.addEventListener('mousedown', onPointer);
      canvas.addEventListener('touchstart', onPointer, { passive: false });
    }
  }

  function resizeCanvas() {
    if (!canvas) return;
    const wrap = canvas.parentElement;
    if (!wrap) return;
    const scale = Math.min(wrap.clientWidth / W, wrap.clientHeight / H) || 1;
    canvas.style.width = Math.floor(W * scale) + 'px';
    canvas.style.height = Math.floor(H * scale) + 'px';
  }

  function start(initialBest) {
    stop();
    canvas = $('flappy-canvas');
    if (!canvas) {
      console.error('[flappy] canvas #flappy-canvas не найден в DOM');
      return;
    }
    ctx = canvas.getContext('2d');
    canvas.width = W;
    canvas.height = H;

    if (typeof initialBest === 'number') bestScore = initialBest;
    resetGame();
    resizeCanvas();
    running = true;
    lastTime = performance.now();
    bindEvents();
    rafId = requestAnimationFrame(tick);
  }

  function stop() {
    running = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (keysBound) {
      window.removeEventListener('keydown', onKeyDown);
      keysBound = false;
    }
  }

  function setOnEnd(cb) { onEnd = cb; }
  function setBest(v) { bestScore = v || 0; updateHud(); }

  function initOnce() {
    const btn = $('flappy-ov-btn');
    if (btn) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (phase === 'over') resetGame();
        flap();
      });
    }
    window.addEventListener('resize', resizeCanvas);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initOnce);
  else initOnce();

  window.FlappyGame = { start, stop, setOnEnd, setBest };
})();