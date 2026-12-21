(function () {
  'use strict';
  const $ = id => document.getElementById(id);

  let state = null;
  let input = { up:false, down:false, left:false, right:false };
  let rafId = null;
  let lastTime = 0;
  let ended = false;
  let onEnd = null;
  let lastDirX = 1;
  let selectedCharacterId = 'antonio';
  let keysBound = false;

  function hash2(x, y) {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  function resize() {
    const c = $('surv-canvas');
    if (!c || !c.parentElement) return;
    const wrap = c.parentElement;
    const size = Math.min(wrap.clientWidth, wrap.clientHeight) || 600;
    c.width = size; c.height = size;
  }

  function drawGround(ctx, p, W, H, cx, cy) {
    ctx.fillStyle = '#1c2b18';
    ctx.fillRect(0, 0, W, H);

    const TILE = 96;
    const startTx = Math.floor((p.x - cx) / TILE) - 1;
    const endTx = Math.ceil((p.x + cx) / TILE) + 1;
    const startTy = Math.floor((p.y - cy) / TILE) - 1;
    const endTy = Math.ceil((p.y + cy) / TILE) + 1;

    for (let ty = startTy; ty <= endTy; ty++) {
      for (let tx = startTx; tx <= endTx; tx++) {
        const wx = tx * TILE;
        const wy = ty * TILE;
        const sx = cx + (wx - p.x);
        const sy = cy + (wy - p.y);
        if (sx > W + TILE || sx < -TILE || sy > H + TILE || sy < -TILE) continue;

        const h1 = hash2(tx * 1.3 + 11, ty * 1.7 + 5);
        const h2 = hash2(tx * 2.1 + 3, ty * 1.1 + 7);
        const h3 = hash2(tx * 0.7 + 19, ty * 2.3 + 13);

        const ox = h1 * TILE;
        const oy = h2 * TILE;
        const fx = sx + ox;
        const fy = sy + oy;

        if (h3 < 0.55) {
          ctx.fillStyle = h2 > 0.5 ? '#24381f' : '#162210';
          ctx.beginPath();
          ctx.ellipse(fx, fy, TILE * 0.35, TILE * 0.25, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        if (h3 > 0.25) {
          const blades = 2 + Math.floor(h1 * 3);
          for (let b = 0; b < blades; b++) {
            const bh = hash2(tx * 3.1 + b * 7.3, ty * 2.9 + b * 1.1);
            const bx = fx + (bh - 0.5) * TILE * 0.4;
            const by = fy + (hash2(tx + b, ty + b) - 0.5) * TILE * 0.3;
            const bladeH = 4 + bh * 5;
            const lean = (bh - 0.5) * 4;
            ctx.strokeStyle = h1 > 0.5 ? '#3a5a30' : '#4a7040';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.quadraticCurveTo(bx + lean * 0.5, by - bladeH * 0.6, bx + lean, by - bladeH);
            ctx.stroke();
          }
        }

        if (h3 > 0.85 && h3 <= 0.95) {
          const petals = 5;
          const flowerR = 4 + h2 * 2;
          const colorType = Math.floor(h1 * 3);
          const petalColor = colorType === 0 ? '#e8e0a0' : colorType === 1 ? '#d4a0c0' : '#a0c0e0';

          ctx.strokeStyle = '#3a5a30';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(fx, fy + 6);
          ctx.lineTo(fx, fy);
          ctx.stroke();

          ctx.fillStyle = petalColor;
          for (let i = 0; i < petals; i++) {
            const ang = (i / petals) * Math.PI * 2;
            ctx.beginPath();
            ctx.ellipse(fx + Math.cos(ang) * flowerR, fy + Math.sin(ang) * flowerR, 2.5, 1.5, ang, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#e0b030';
          ctx.beginPath();
          ctx.arc(fx, fy, 2, 0, Math.PI * 2);
          ctx.fill();
        }

        if (h3 > 0.95) {
          ctx.fillStyle = '#1e3018';
          ctx.beginPath();
          ctx.ellipse(fx, fy, 12, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#2a4022';
          ctx.beginPath();
          ctx.ellipse(fx - 4, fy - 3, 8, 6, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    const grad = ctx.createRadialGradient(cx, cy, Math.min(W, H) * 0.25, cx, cy, Math.max(W, H) * 0.75);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  function draw(now) {
    const c = $('surv-canvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!state) return;
    const W = c.width, H = c.height;
    const cx = W / 2, cy = H / 2;
    const p = state.player;

    drawGround(ctx, p, W, H, cx, cy);

    // Орбы опыта
    for (const o of state.xpOrbs) {
      const s = cx + (o.x - p.x), t = cy + (o.y - p.y);
      if (s < -20 || s > W + 20 || t < -20 || t > H + 20) continue;
      ctx.save();
      ctx.translate(s, t);
      ctx.rotate(Math.PI / 4);
      const grad = ctx.createLinearGradient(-5, -5, 5, 5);
      grad.addColorStop(0, '#a0e0ff');
      grad.addColorStop(1, '#2a8cff');
      ctx.fillStyle = grad;
      ctx.fillRect(-5, -5, 10, 10);
      ctx.restore();
    }

    // Враги
    for (const e of state.enemies) {
      const s = cx + (e.x - p.x), t = cy + (e.y - p.y);
      if (s < -40 || s > W + 40 || t < -40 || t > H + 40) continue;

      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(s, t + e.radius * 0.8, e.radius * 0.9, e.radius * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.color;
      ctx.beginPath();
      ctx.arc(s, t, e.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.beginPath();
      ctx.arc(s - e.radius * 0.3, t - e.radius * 0.3, e.radius * 0.4, 0, Math.PI * 2);
      ctx.fill();

      const dx = p.x - e.x, dy = p.y - e.y;
      const dl = Math.hypot(dx, dy) || 1;
      const ex = (dx / dl) * e.radius * 0.35;
      const ey = (dy / dl) * e.radius * 0.35;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.beginPath();
      ctx.arc(s + ex - 2, t + ey - 2, 2, 0, Math.PI * 2);
      ctx.arc(s + ex + 2, t + ey - 2, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Снаряды
    // Снаряды
    for (const pr of state.projectiles) {
      const s = cx + (pr.x - p.x);
      const t = cy + (pr.y - p.y);

      ctx.save();
      ctx.translate(s, t);
            if (pr.type === 'knife') {
        const ang = Math.atan2(pr.vy, pr.vx);
        ctx.rotate(ang);
        const s = pr.radius;
        ctx.fillStyle = '#e0e0e0';
        ctx.beginPath();
        ctx.moveTo(s * 1.2, 0); ctx.lineTo(-s * 0.7, s * 0.5); ctx.lineTo(-s * 0.7, -s * 0.5);
        ctx.closePath();
        ctx.fill();
      } else if (pr.type === 'axe') {
        ctx.rotate(now / 100);
        const s = pr.radius * 0.8;
        ctx.fillStyle = '#c4c4c4';
        ctx.beginPath();
        ctx.arc(0, 0, s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#6a4a2a';
        ctx.fillRect(-s * 0.25, s * 0.75, s * 0.5, s * 1.2);
      } else if (pr.type === 'wand') {
        ctx.shadowColor = '#9b6cff';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#c4a3ff';
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.type === 'bible') {
        ctx.fillStyle = '#4ea1ff';
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius * 0.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Вспышки кнута
    for (const pt of state.particles) {
      if (pt.type === 'whip') {
        const alpha = Math.max(0, Math.min(1, pt.life / 0.16));
        const arc = pt.arc || 1.1;
        ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.9})`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(cx, cy, pt.r, pt.angle - arc, pt.angle + arc);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.4})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, pt.r * 0.7, pt.angle - arc * 0.7, pt.angle + arc * 0.7);
        ctx.stroke();
      }
    }

    // Игрок
    if (p.facing.x > 0.1) lastDirX = 1;
    else if (p.facing.x < -0.1) lastDirX = -1;

    const moving = !state.paused && (input.up || input.down || input.left || input.right);
    const walkPhase = moving ? Math.sin(now / 1000 * 14) : 0;
    const bob = moving ? Math.abs(walkPhase) * 1.5 : 0;

    ctx.save();
    ctx.translate(cx, cy);

    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(lastDirX, 1);

    ctx.strokeStyle = '#2c3e50';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    const legSwing = walkPhase * 5;
    ctx.beginPath();
    ctx.moveTo(-2, 4); ctx.lineTo(-2 - legSwing, 16);
    ctx.moveTo(2, 4);  ctx.lineTo(2 + legSwing, 16);
    ctx.stroke();

    ctx.save();
    ctx.translate(0, -bob);

    ctx.fillStyle = '#3b6ea5';
    ctx.beginPath();
    ctx.ellipse(0, -1, 7, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#3b6ea5';
    ctx.lineWidth = 3;
    const armSwing = -legSwing * 0.8;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(armSwing + 4, 4);
    ctx.stroke();

    ctx.fillStyle = '#f0c8a0';
    ctx.beginPath();
    ctx.arc(0, -14, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#5a3a1a';
    ctx.beginPath();
    ctx.arc(0, -15, 7, Math.PI, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(3, -14, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();

    // HUD
    const bar = $('surv-xpbar');
    if (bar) bar.style.width = (Math.max(0, Math.min(1, p.xp / p.xpNext)) * 100) + '%';
    const hpBar = $('surv-hpbar');
    if (hpBar) hpBar.style.width = (Math.max(0, Math.min(1, p.hp / p.maxHp)) * 100) + '%';
    const lv = $('surv-level'); if (lv) lv.textContent = 'Lv ' + p.level;
    const hp = $('surv-hp'); if (hp) hp.textContent = Math.ceil(p.hp) + ' / ' + p.maxHp;
    const tm = $('surv-time');
    if (tm) tm.textContent = Math.floor(state.time / 60) + ':' + String(Math.floor(state.time % 60)).padStart(2, '0');
    const kl = $('surv-kills'); if (kl) kl.textContent = state.kills;

    const regenEl = $('surv-regen');
    if (regenEl) {
      if (p.recovery > 0) {
        regenEl.style.display = 'inline';
        regenEl.textContent = `+${p.recovery.toFixed(1)} HP/с`;
      } else {
        regenEl.style.display = 'none';
      }
    }

    const inv = $('surv-inventory');
    if (inv) {
      const parts = [];
      for (const w of p.weapons) {
        const def = SurvivorsLogic.WEAPONS[w.id];
        parts.push(`<span class="inv-tag">${def.icon} ${def.name} <b>${w.level}</b></span>`);
      }
      for (const id in p.passives) {
        if (id.startsWith('_')) continue;
        const def = SurvivorsLogic.PASSIVES[id];
        parts.push(`<span class="inv-tag passive">${def.icon} <b>${p.passives[id]}</b></span>`);
      }
      inv.innerHTML = parts.join('');
    }
  }

  function tick(now) {
    if (!state) { rafId = null; return; }
    const dt = Math.min(0.05, (now - lastTime) / 1000 || 0);
    lastTime = now;
    if (!state.paused && !state.over && !state.won) {
      SurvivorsLogic.update(state, dt, input);
    }
    draw(now);
    if (state.pendingChoice) showLevelUp();
    if (state.over) showEnd('Игра окончена', 'Вы не дожили до конца.');
    else if (state.won) showEnd('Победа!', 'Вы дожили до конца 5 минут.');
    rafId = requestAnimationFrame(tick);
  }

  function showEnd(title, text) {
    if (ended) return;
    ended = true;
    const t = $('surv-end-title'); if (t) t.textContent = title;
    const p = $('surv-end-text'); if (p) p.textContent = text;
    const m = $('surv-end'); if (m) m.classList.remove('hidden');
    if (onEnd) onEnd(state);
  }

  function showLevelUp() {
    const modal = $('surv-levelup');
    const box = $('surv-choice-box');
    if (!modal || !box) {
      console.error('[survivors] В HTML нет #surv-levelup или #surv-choice-box');
      state.paused = false;
      state.pendingChoice = null;
      return;
    }
    if (!modal.classList.contains('hidden') &&
        box.dataset.shown === JSON.stringify(state.pendingChoice)) return;

    const choices = state.pendingChoice;
    box.innerHTML = '';
    box.dataset.shown = JSON.stringify(choices);
    choices.forEach(ch => {
      let def, kindDesc, lvlDesc;
      if (ch.kind === 'weapon-new' || ch.kind === 'weapon-up') {
        def = SurvivorsLogic.WEAPONS[ch.id];
        kindDesc = ch.kind === 'weapon-new' ? 'Новое оружие' : 'Улучшение оружия';
        const w = state.player.weapons.find(x => x.id === ch.id);
        lvlDesc = ch.kind === 'weapon-up' ? `Ур. ${w.level} → ${w.level + 1}` : 'Ур. 1';
      } else {
        def = SurvivorsLogic.PASSIVES[ch.id];
        kindDesc = 'Пассивка';
        const cur = state.player.passives[ch.id] || 0;
        lvlDesc = cur > 0 ? `Ур. ${cur} → ${cur + 1}` : 'Ур. 1';
      }
      const card = document.createElement('button');
      card.className = 'surv-card';
      card.innerHTML =
        `<div class="surv-card-icon">${def.icon}</div>` +
        `<div class="surv-card-kind">${kindDesc} · ${lvlDesc}</div>` +
        `<div class="surv-card-name">${def.name}</div>` +
        `<div class="surv-card-desc">${def.desc}</div>`;
      card.addEventListener('click', () => {
        SurvivorsLogic.applyChoice(state, ch);
        box.dataset.shown = '';
        if (!state.pendingChoice) {
          modal.classList.add('hidden');
        } else {
          showLevelUp();
        }
      });
      box.appendChild(card);
    });
    modal.classList.remove('hidden');
  }

  function onKey(e, down) {
    const view = $('survivors-view');
    if (!view || view.classList.contains('hidden')) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;

    const code = e.code || '';
    const key = (e.key || '').toLowerCase();

    const isUp = code === 'KeyW' || code === 'ArrowUp' ||
                 key === 'w' || key === 'ц' || key === 'arrowup';
    const isDown = code === 'KeyS' || code === 'ArrowDown' ||
                   key === 's' || key === 'ы' || key === 'arrowdown';
    const isLeft = code === 'KeyA' || code === 'ArrowLeft' ||
                   key === 'a' || key === 'ф' || key === 'arrowleft';
    const isRight = code === 'KeyD' || code === 'ArrowRight' ||
                    key === 'd' || key === 'в' || key === 'arrowright';

    if (isUp)    { input.up = down;    e.preventDefault(); }
    if (isDown)  { input.down = down;  e.preventDefault(); }
    if (isLeft)  { input.left = down;  e.preventDefault(); }
    if (isRight) { input.right = down; e.preventDefault(); }
  }

  function bindKeys() {
    if (keysBound) return;
    keysBound = true;
    window.addEventListener('keydown', (e) => onKey(e, true));
    window.addEventListener('keyup',   (e) => onKey(e, false));
  }

  function renderCharSelect() {
    const list = $('surv-char-list');
    if (!list) return;
    list.innerHTML = '';
    const chars = SurvivorsLogic.CHARACTERS;
    for (const id in chars) {
      const ch = chars[id];
      const wdef = SurvivorsLogic.WEAPONS[ch.weapon];
      const card = document.createElement('button');
      card.className = 'surv-char-card' + (id === selectedCharacterId ? ' selected' : '');
      card.dataset.id = id;
      const bonuses = [];
      if (ch.stats.maxHp !== 100) bonuses.push(`${ch.stats.maxHp} HP`);
      if (ch.stats.armor) bonuses.push(`+${ch.stats.armor} брони`);
      if (ch.stats.might !== 1) bonuses.push(`урон ×${ch.stats.might.toFixed(1)}`);
      if (ch.stats.magnet && ch.stats.magnet !== 1) bonuses.push(`магнит ×${ch.stats.magnet.toFixed(2)}`);
      if (ch.stats.area && ch.stats.area !== 1) bonuses.push(`область ×${ch.stats.area.toFixed(1)}`);
      card.innerHTML = `
        <div class="char-weapon-icon">${wdef.icon}</div>
        <div class="char-name">${ch.name}</div>
        <div class="char-desc">${ch.desc}</div>
        <div class="char-stats">${bonuses.join(' · ') || 'Стандартные характеристики'}</div>
      `;
      card.addEventListener('click', () => {
        selectedCharacterId = id;
        renderCharSelect();
      });
      list.appendChild(card);
    }
  }

  function showCharSelect() {
    const sel = $('surv-char-select');
    const game = $('surv-game');
    if (sel) sel.classList.remove('hidden');
    if (game) game.classList.add('hidden');
    renderCharSelect();
  }

  function showGameScreen() {
    const sel = $('surv-char-select');
    const game = $('surv-game');
    if (sel) sel.classList.add('hidden');
    if (game) game.classList.remove('hidden');
  }

  function init() {
    window.addEventListener('resize', resize);
    const r = $('surv-restart');
    if (r) r.addEventListener('click', () => startGame());
    const er = $('surv-end-restart');
    if (er) er.addEventListener('click', () => {
      const m = $('surv-end'); if (m) m.classList.add('hidden');
      showCharSelect();
    });
    const startBtn = $('surv-char-start');
    if (startBtn) startBtn.addEventListener('click', () => {
      showGameScreen();
      startGame(selectedCharacterId);
    });
    bindKeys();
  }

  function startGame(characterId) {
    const charId = characterId || selectedCharacterId || 'antonio';
    selectedCharacterId = charId;

    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    ended = false;
    lastDirX = 1;
    state = SurvivorsLogic.createState(charId);
    resize();
    requestAnimationFrame(resize)
    lastTime = performance.now();
    const em = $('surv-end'); if (em) em.classList.add('hidden');
    const lm = $('surv-levelup'); if (lm) {
      lm.classList.add('hidden');
      const box = $('surv-choice-box');
      if (box) box.dataset.shown = '';
    }
    input = { up:false, down:false, left:false, right:false };
    rafId = requestAnimationFrame(tick);
  }

  function stop() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    state = null;
    input = { up:false, down:false, left:false, right:false };
  }

  function start() {
    stop();
    showCharSelect();
  }

  function setOnEnd(cb) { onEnd = cb; }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.SurvivorsGame = { start, stop, setOnEnd };
})();