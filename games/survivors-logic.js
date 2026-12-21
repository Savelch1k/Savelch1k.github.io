(function (global) {
  'use strict';

  const WEAPONS = {
    whip: {
      id: 'whip', name: 'Кнут', icon: '⛓️',
      desc: 'Широкая дуга перед персонажем. Радиус заметно растёт с каждым уровнем, на 4 и 7 — бьёт в несколько сторон.',
      maxLevel: 8,
      base: { cooldown: 1.0, damage: 12, area: 80, amount: 1 },
      growth: { damage: 6, area: 30, cooldown: -0.05, amountEvery: 3 }
    },
    knives: {
      id: 'knives', name: 'Кинжалы', icon: '🗡️',
      desc: 'Быстрые снаряды в сторону движения. Каждые 2 уровня +1 кинжал, растёт размер и пробитие.',
      maxLevel: 8,
      base: { cooldown: 0.55, damage: 8, amount: 1, projSpeed: 480, projLife: 0.95, pierce: 1, radius: 6 },
      growth: { damage: 4, cooldown: -0.03, amountEvery: 2, pierceEvery: 3, radius: 0.5 }
    },
    axe: {
      id: 'axe', name: 'Топор', icon: '🪓',
      desc: 'Мощный снаряд по дуге. Каждые 2 уровня +1 топор, растёт размер.',
      maxLevel: 8,
      base: { cooldown: 1.05, damage: 18, area: 10, amount: 1, projSpeed: 320, projLife: 1.4, pierce: 3, gravity: 520 },
      growth: { damage: 8, area: 15, amountEvery: 2, pierceEvery: 2 }
    },
    wand: {
      id: 'wand', name: 'Магический жезл', icon: '✨',
      desc: 'Самонаводящийся снаряд. Каждые 2 уровня +1 жезл и растёт размер.',
      maxLevel: 8,
      base: { cooldown: 1.25, damage: 10, amount: 1, projSpeed: 380, projLife: 1.1, pierce: 1, radius: 7 },
      growth: { damage: 5, cooldown: -0.08, amountEvery: 2, pierceEvery: 4, radius: 0.5 }
    },
    bible: {
      id: 'bible', name: 'Книга', icon: '📖',
      desc: 'Орбитальные снаряды вокруг персонажа. Каждый уровень +1 книга и шире орбита.',
      maxLevel: 8,
      base: { cooldown: 3.0, damage: 10, area: 70, amount: 1, projSpeed: 220, projLife: 3.0 },
      growth: { damage: 5, area: 15, amountEvery: 1 }
    }
  };

  const PASSIVES = {
    might:    { id: 'might',    name: 'Могущество',  icon: '💪', desc: '+10% урона всего оружия.', maxLevel: 5 },
    armor:    { id: 'armor',    name: 'Броня',       icon: '🛡️', desc: '-1 к получаемому урону (мин. 1).', maxLevel: 5 },
    cooldown: { id: 'cooldown', name: 'Пустая книга', icon: '📘', desc: '-8% перезарядки оружия.', maxLevel: 5 },
    area:     { id: 'area',     name: 'Подсвечник',  icon: '🕯️', desc: '+10% области действия оружия.', maxLevel: 5 },
    speed:    { id: 'speed',    name: 'Крылья',      icon: '👟', desc: '+10% скорости передвижения.', maxLevel: 5 },
    health:   { id: 'health',   name: 'Сердце',      icon: '❤️', desc: '+20 макс. HP и лечение на 20.', maxLevel: 5 },
    magnet:   { id: 'magnet',   name: 'Магнит',      icon: '🧲', desc: '+30% радиуса сбора опыта.', maxLevel: 3 },
    recovery: { id: 'recovery', name: 'Pummarola',   icon: '🍅', desc: 'Восстанавливает 0.2 HP в секунду за уровень.', maxLevel: 5 }
  };

  const CHARACTERS = {
    antonio: {
      id: 'antonio', name: 'Антонио',
      desc: 'Сбалансированный боец. Начинает с Кнутом.',
      weapon: 'whip',
      stats: { maxHp: 120, armor: 1, might: 1.0, speed: 1.0, recovery: 0 },
      growth: { mightEvery10: 0.1 }
    },
    imelda: {
      id: 'imelda', name: 'Имельда',
      desc: 'Магичка. Начинает с Жезлом, быстрее качается.',
      weapon: 'wand',
      stats: { maxHp: 100, armor: 0, might: 1.0, speed: 1.0, growth: 1.0, recovery: 0 },
      growth: { growthEvery5: 0.1 }
    },
    gennaro: {
      id: 'gennaro', name: 'Дженнаро',
      desc: 'Мастер ножей. Начинает с Кинжалами.',
      weapon: 'knives',
      stats: { maxHp: 100, armor: 0, might: 1.0, speed: 1.0, amount: 1, recovery: 0 },
      growth: {}
    },
    arca: {
      id: 'arca', name: 'Арка',
      desc: 'Пиромант. Начинает с Жезлом.',
      weapon: 'wand',
      stats: { maxHp: 100, armor: 0, might: 1.1, speed: 1.0, recovery: 0 },
      growth: { cooldownEvery10: -0.05 }
    },
    porta: {
      id: 'porta', name: 'Порта',
      desc: 'Повелительница молний. Начинает с Топором.',
      weapon: 'axe',
      stats: { maxHp: 100, armor: 0, might: 1.0, speed: 1.0, area: 1.3, recovery: 0 },
      growth: {}
    },
    poe: {
      id: 'poe', name: 'По',
      desc: 'Старик с книгой.',
      weapon: 'bible',
      stats: { maxHp: 70, armor: 0, might: 1.0, speed: 1.0, magnet: 1.25, recovery: 0 },
      growth: {}
    }
  };

  // Плоская кривая: L1=5, L10=36, L20=71, L30=106, L50=176
  function xpForLevel(level) {
    return Math.round(5 + (level - 1) * 3.5);
  }

  function createPlayer(characterId) {
    const ch = CHARACTERS[characterId] || CHARACTERS.antonio;
    const p = {
      x: 0, y: 0,
      radius: 14,
      speed: 170 * (ch.stats.speed || 1),
      hp: ch.stats.maxHp,
      maxHp: ch.stats.maxHp,
      invuln: 0,
      level: 1,
      xp: 0,
      xpNext: xpForLevel(1),
      xpTotal: 0,
      magnet: 120 * (ch.stats.magnet || 1),
      armor: ch.stats.armor || 0,
      might: ch.stats.might || 1,
      growth: ch.stats.growth || 1,
      area: ch.stats.area || 1,
      recovery: ch.stats.recovery || 0,
      weapons: [],
      passives: {},
      facing: { x: 1, y: 0 },
      character: ch
    };
    addWeapon(p, ch.weapon);
    if (ch.stats.amount) p.passives._amountBonus = ch.stats.amount;
    return p;
  }

  function getPlayerSpeed(p) {
    return p.speed * (1 + (p.passives.speed || 0) * 0.1);
  }
  function getPlayerMagnet(p) {
    return p.magnet * (1 + (p.passives.magnet || 0) * 0.3);
  }

  function weaponStats(weapon, player) {
    const def = WEAPONS[weapon.id];
    const up = weapon.level - 1;
    let cooldown = def.base.cooldown + (def.growth.cooldown || 0) * up;
    let damage   = def.base.damage + (def.growth.damage || 0) * up;
    let area     = (def.base.area || 0) + (def.growth.area || 0) * up;
    let amount   = def.base.amount + Math.floor(up / (def.growth.amountEvery || 999));
    let pierce   = (def.base.pierce || 0) + Math.floor(up / (def.growth.pierceEvery || 999));
    let radius   = (def.base.radius || 6) + (def.growth.radius || 0) * up;

    const might = player.might * (1 + (player.passives.might || 0) * 0.1);
    const cdMult = 1 - (player.passives.cooldown || 0) * 0.08;
    const areaMult = player.area * (1 + (player.passives.area || 0) * 0.1);
    if (player.passives._amountBonus) amount += player.passives._amountBonus;

    damage = Math.round(damage * might);
    cooldown = Math.max(0.15, cooldown * cdMult);
    area = Math.round(area * areaMult);

    return {
      cooldown, damage, area, amount, pierce, radius,
      projSpeed: def.base.projSpeed || 0,
      projLife: def.base.projLife || 0,
      gravity: def.base.gravity || 0
    };
  }

  function createEnemy(x, y, type, time) {
    const defs = {
      bat:   { hp: 8,  speed: 75,  radius: 10, xp: 1, dmg: 5,  color: '#7a2d8c' },
      ghoul: { hp: 22, speed: 58,  radius: 14, xp: 2, dmg: 8,  color: '#4a6b2a' },
      ghost: { hp: 16, speed: 105, radius: 11, xp: 2, dmg: 6,  color: '#6b6b7a' },
      brute: { hp: 85, speed: 50,  radius: 18, xp: 6, dmg: 14, color: '#8c3b2d' }
    };
    const d = defs[type] || defs.bat;
    const hpScale = 1 + Math.pow((time || 0) / 60, 1.1) * 0.4;
    const hp = Math.round(d.hp * hpScale);
    // XP растёт со временем: +1 каждые 200 сек
    const xpBonus = Math.floor((time || 0) / 200);
    return {
      x, y, type, hp, maxHp: hp,
      speed: d.speed, radius: d.radius,
      xp: d.xp + xpBonus, dmg: d.dmg, color: d.color, hitFlash: 0
    };
  }

  function createState(characterId) {
    return {
      player: createPlayer(characterId),
      enemies: [], xpOrbs: [], projectiles: [], particles: [],
      time: 0, spawnBudget: 0,
      nextEventTime: 25, eventIndex: 0,
      over: false, won: false, kills: 0, paused: false,
      pendingChoice: null, levelUpQueue: []
    };
  }

  function addWeapon(player, id) {
    if (player.weapons.find(w => w.id === id)) return false;
    player.weapons.push({ id, level: 1, timer: 0 });
    return true;
  }

  function addPassive(player, id) {
    const max = PASSIVES[id].maxLevel;
    const prev = player.passives[id] || 0;
    if (prev >= max) return false;
    player.passives[id] = prev + 1;
    if (id === 'health') { player.maxHp += 20; player.hp = Math.min(player.maxHp, player.hp + 20); }
    if (id === 'recovery') player.recovery += 0.2;
    return true;
  }

  function separateEnemies(enemies) {
    const n = enemies.length;
    for (let i = 0; i < n; i++) {
      const a = enemies[i];
      for (let j = i + 1; j < n; j++) {
        const b = enemies[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const distSq = dx * dx + dy * dy;
        const minDist = a.radius + b.radius;
        if (distSq < minDist * minDist && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const overlap = (minDist - dist) * 0.5;
          const nx = dx / dist, ny = dy / dist;
          a.x -= nx * overlap; a.y -= ny * overlap;
          b.x += nx * overlap; b.y += ny * overlap;
        }
      }
    }
  }

  function update(state, dt, input) {
    if (state.paused || state.over || state.won) return;
    const p = state.player;
    state.time += dt;

    const mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (mx || my) {
      const len = Math.hypot(mx, my);
      const spd = getPlayerSpeed(p);
      p.x += (mx / len) * spd * dt;
      p.y += (my / len) * spd * dt;
      p.facing.x = mx / len; p.facing.y = my / len;
    }
    if (p.invuln > 0) p.invuln -= dt;
    if (p.recovery > 0 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + p.recovery * dt);

    // Регулярный ручеёк врагов (медленный)
    const spawnRate = 1.0 + state.time * 0.008;
    state.spawnBudget += spawnRate * dt;
    while (state.spawnBudget >= 1 && state.enemies.length < 180) {
      state.spawnBudget -= 1;
      spawnEnemyAround(state);
    }

    // События каждые 25 сек: нечётное — волна слабых, чётное — элита
    if (state.time >= state.nextEventTime) {
      state.nextEventTime += 25;
      state.eventIndex++;
      if (state.eventIndex % 2 === 1) spawnHorde(state);
      else spawnEliteWave(state);
    }

    // Движение врагов
    for (const e of state.enemies) {
      const dx = p.x - e.x, dy = p.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      e.x += (dx / d) * e.speed * dt;
      e.y += (dy / d) * e.speed * dt;
      if (e.hitFlash > 0) e.hitFlash -= dt;
    }

    separateEnemies(state.enemies);

    // Урон игроку
    for (const e of state.enemies) {
      const dx = p.x - e.x, dy = p.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < e.radius + p.radius && p.invuln <= 0) {
        const reduced = Math.max(1, e.dmg - p.armor - (p.passives.armor || 0));
        p.hp -= reduced;
        p.invuln = 0.55;
        if (p.hp <= 0) { p.hp = 0; state.over = true; return; }
      }
    }

    // Оружие
    for (const w of p.weapons) {
      w.timer -= dt;
      if (w.timer <= 0) {
        const st = weaponStats(w, p);
        w.timer = st.cooldown;
        fireWeapon(state, w.id, st);
      }
    }

    // Снаряды
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const pr = state.projectiles[i];
      pr.life -= dt;
      if (pr.orbit) {
        pr.orbit.ang += (pr.orbitSpeed || 2.5) * dt;
        pr.x = p.x + Math.cos(pr.orbit.ang) * pr.orbit.radius;
        pr.y = p.y + Math.sin(pr.orbit.ang) * pr.orbit.radius;
        pr._hitTimer = (pr._hitTimer || 0) + dt;
        if (pr._hitTimer >= 0.8) {
          pr._hitTimer = 0;
          if (pr.hitSet) pr.hitSet.clear();
        }
      } else {
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        if (pr.gravity) pr.vy += pr.gravity * dt;
      }
      let dead = pr.life <= 0;
      for (const e of state.enemies) {
        if (dead) break;
        if (Math.hypot(pr.x - e.x, pr.y - e.y) < pr.radius + e.radius) {
          if (!pr.hitSet) pr.hitSet = new Set();
          if (!pr.hitSet.has(e)) {
            pr.hitSet.add(e);
            e.hp -= pr.damage;
            e.hitFlash = 0.12;
            if (pr.pierce <= 0) dead = true;
            else pr.pierce--;
          }
        }
      }
      if (dead) state.projectiles.splice(i, 1);
    }

    // Частицы
    for (let i = state.particles.length - 1; i >= 0; i--) {
      state.particles[i].life -= dt;
      if (state.particles[i].life <= 0) state.particles.splice(i, 1);
    }

    // Смерть врагов
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      if (e.hp <= 0) {
        state.enemies.splice(i, 1);
        state.kills++;
        state.xpOrbs.push({ x: e.x, y: e.y, value: e.xp, radius: 6, age: 0 });
      }
    }

    // Опыт
    const magnet = getPlayerMagnet(p);
    for (let i = state.xpOrbs.length - 1; i >= 0; i--) {
      const o = state.xpOrbs[i];
      o.age += dt;
      const dx = p.x - o.x, dy = p.y - o.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < magnet || o.age > 1.2) {
        const pull = Math.min(520, 220 + o.age * 400);
        o.x += (dx / d) * pull * dt;
        o.y += (dy / d) * pull * dt;
      }
      if (d < p.radius + o.radius + 4) {
        const gain = o.value * p.growth;
        p.xp += gain;
        p.xpTotal += gain;
        state.xpOrbs.splice(i, 1);
      }
    }

    while (p.xp >= p.xpNext) {
      p.xp -= p.xpNext;
      p.level++;
      p.xpNext = xpForLevel(p.level);
      if (p.character.growth) {
        const g = p.character.growth;
        if (g.mightEvery10 && p.level % 10 === 0 && p.level <= 50) p.might += g.mightEvery10;
        if (g.growthEvery5 && p.level % 5 === 0 && p.level <= 15) p.growth += g.growthEvery5;
        if (g.cooldownEvery10 && p.level % 10 === 0 && p.level <= 30) p.passives.cooldown = (p.passives.cooldown || 0) + 1;
      }
      const choices = rollChoices(state);
      if (choices.length > 0) state.levelUpQueue.push(choices);
    }
    if (state.levelUpQueue.length > 0 && !state.pendingChoice) {
      state.pendingChoice = state.levelUpQueue.shift();
      state.paused = true;
    }
    if (state.time >= 300) state.won = true;
  }

  function spawnEnemyAround(state) {
    spawnEnemyAtAngle(state, Math.random() * Math.PI * 2, 460 + Math.random() * 100);
  }

  function spawnEnemyAtAngle(state, ang, dist) {
    const p = state.player;
    const x = p.x + Math.cos(ang) * dist;
    const y = p.y + Math.sin(ang) * dist;
    const r = Math.random();
    let type = 'bat';
    if (state.time >= 60 && state.time < 120) type = r < 0.5 ? 'bat' : 'ghoul';
    else if (state.time >= 120 && state.time < 180) type = r < 0.3 ? 'bat' : r < 0.7 ? 'ghoul' : 'ghost';
    else if (state.time >= 180) type = r < 0.2 ? 'bat' : r < 0.55 ? 'ghoul' : r < 0.85 ? 'ghost' : 'brute';
    state.enemies.push(createEnemy(x, y, type, state.time));
  }

  // Волна слабых врагов — фонтан опыта
  function spawnHorde(state) {
    const p = state.player;
    const count = Math.min(55, 30 + Math.floor(state.time / 15));
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const d = 400 + Math.random() * 100;
      const x = p.x + Math.cos(ang) * d;
      const y = p.y + Math.sin(ang) * d;
      state.enemies.push(createEnemy(x, y, 'bat', state.time));
    }
  }

  // Элитная волна — проверка на манёвр
  function spawnEliteWave(state) {
    const p = state.player;
    const count = Math.min(14, 6 + Math.floor(state.time / 40));
    for (let i = 0; i < count; i++) {
      let type = 'ghoul';
      if (state.time >= 90 && Math.random() < 0.5) type = 'ghost';
      if (state.time >= 180 && Math.random() < 0.4) type = 'brute';
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const d = 440 + Math.random() * 60;
      const x = p.x + Math.cos(ang) * d;
      const y = p.y + Math.sin(ang) * d;
      state.enemies.push(createEnemy(x, y, type, state.time));
    }
  }

  function fireWeapon(state, id, st) {
    const p = state.player;
    const facingAng = Math.atan2(p.facing.y, p.facing.x);

    if (id === 'whip') {
      const range = 90 + st.area * 0.45;
      const arcHalf = 1.1;
      const lashes = Math.max(1, st.amount);
      for (let i = 0; i < lashes; i++) {
        const ang = facingAng + (lashes > 1 ? (i / lashes) * Math.PI * 2 : 0);
        for (const e of state.enemies) {
          const dx = e.x - p.x, dy = e.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d > range + e.radius) continue;
          const ea = Math.atan2(dy, dx);
          let diff = Math.abs(ea - ang);
          while (diff > Math.PI) diff = Math.abs(diff - Math.PI * 2);
          if (diff <= arcHalf) { e.hp -= st.damage; e.hitFlash = 0.12; }
        }
        state.particles.push({ type: 'whip', life: 0.16, r: range, angle: ang, arc: arcHalf });
      }
    } else if (id === 'knives') {
      for (let i = 0; i < st.amount; i++) {
        const spread = (i - (st.amount - 1) / 2) * 0.16;
        const ang = facingAng + spread;
        state.projectiles.push({
          x: p.x, y: p.y, vx: Math.cos(ang) * st.projSpeed, vy: Math.sin(ang) * st.projSpeed,
          radius: st.radius, damage: st.damage, life: st.projLife, pierce: st.pierce, type: 'knife'
        });
      }
    } else if (id === 'axe') {
      const r = 10 + st.area * 0.1;
      for (let i = 0; i < st.amount; i++) {
        const spread = (i - (st.amount - 1) / 2) * 0.35;
        const ang = -Math.PI / 2 + (i % 2 === 0 ? -0.3 : 0.3) + spread * 0.3;
        state.projectiles.push({
          x: p.x, y: p.y, vx: Math.cos(ang) * st.projSpeed, vy: Math.sin(ang) * st.projSpeed,
          gravity: st.gravity, radius: r, damage: st.damage,
          life: st.projLife, pierce: st.pierce, type: 'axe'
        });
      }
    } else if (id === 'wand') {
      for (let i = 0; i < st.amount; i++) {
        let target = null, bestD = 420;
        for (const e of state.enemies) {
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d < bestD) { bestD = d; target = e; }
        }
        let ang = facingAng;
        if (target) ang = Math.atan2(target.y - p.y, target.x - p.x);
        if (st.amount > 1) ang += (i - (st.amount - 1) / 2) * 0.2;
        state.projectiles.push({
          x: p.x, y: p.y, vx: Math.cos(ang) * st.projSpeed, vy: Math.sin(ang) * st.projSpeed,
          radius: st.radius, damage: st.damage, life: st.projLife, pierce: st.pierce, type: 'wand'
        });
      }
    } else if (id === 'bible') {
      const count = st.amount;
      const radius = 60 + st.area * 0.5;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + state.time * 2;
        state.projectiles.push({
          x: p.x + Math.cos(ang) * radius,
          y: p.y + Math.sin(ang) * radius,
          vx: 0, vy: 0,
          radius: 12, damage: st.damage,
          life: st.projLife, pierce: 999, type: 'bible',
          orbit: { ang, radius }
        });
      }
    }
  }

  function rollChoices(state) {
    const p = state.player;
    const pool = [];
    for (const id in WEAPONS) {
      const w = p.weapons.find(x => x.id === id);
      if (!w && p.weapons.length < 6) pool.push({ kind: 'weapon-new', id });
      else if (w && w.level < WEAPONS[id].maxLevel) pool.push({ kind: 'weapon-up', id });
    }
    for (const id in PASSIVES) {
      const lvl = p.passives[id] || 0;
      if (lvl < PASSIVES[id].maxLevel) pool.push({ kind: 'passive', id });
    }
    if (pool.length === 0) return [];
    const pick = [];
    const copy = pool.slice();
    while (pick.length < 3 && copy.length > 0) {
      pick.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
    }
    return pick;
  }

  function applyChoice(state, choice) {
    const p = state.player;
    if (choice.kind === 'weapon-new') addWeapon(p, choice.id);
    else if (choice.kind === 'weapon-up') {
      const w = p.weapons.find(x => x.id === choice.id);
      if (w && w.level < WEAPONS[choice.id].maxLevel) w.level++;
    } else if (choice.kind === 'passive') addPassive(p, choice.id);

    if (state.levelUpQueue.length > 0) {
      state.pendingChoice = state.levelUpQueue.shift();
      state.paused = true;
    } else {
      state.pendingChoice = null;
      state.paused = false;
    }
  }

  const api = {
    WEAPONS, PASSIVES, CHARACTERS,
    createState, update, applyChoice,
    addWeapon, addPassive,
    weaponStats, xpForLevel
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof self !== 'undefined') self.SurvivorsLogic = api;
})(typeof self !== 'undefined' ? self : null);