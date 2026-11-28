/* חיייזר בחלל — Yotzor flies through space, shoots red plasma up at evil aliens,
   dodges them and their shots, and eats chicken to keep his strength up.
   World units: 540 tall, width follows the screen. Waves get harder every 30 seconds,
   and every fifth wave is the alien mothership. */
(() => {
  'use strict';

  // ---------- Tunables ----------
  const H = 540;
  const S = 0.68;                 // Yotzor's drawing scale
  const SPEED = 400;              // flying speed
  const MAX_HEARTS = 3;
  const STRENGTH_MAX = 100, STRENGTH_DRAIN = 2.6, CHICKEN_FOOD = 22;
  const FIRE_EVERY = 0.16, BOLT_SPEED = 760;
  const WAVE_TIME = 30;           // seconds per wave
  const DOUBLE_TIME = 8;          // golden chicken: double plasma
  const FONT = '"Fredoka", "Varela Round", system-ui, sans-serif';
  const INK = YotzorArt.C.ink;

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    hud: $('hud'), hearts: $('hearts'), strengthFill: $('strengthFill'), score: $('score'), waveName: $('waveName'),
    title: $('titleScreen'), over: $('overScreen'), pause: $('pauseScreen'),
    bestTitle: $('bestTitle'), bestOver: $('bestOver'), overTitle: $('overTitle'),
    oWave: $('oWave'), oAliens: $('oAliens'), oScore: $('oScore'),
    startBtn: $('startBtn'), againBtn: $('againBtn'), resumeBtn: $('resumeBtn'), pauseBtn: $('pauseBtn'), muteBtn: $('muteBtn'),
  };
  const strengthBox = ui.strengthFill.closest('.energy');

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } },
  };
  const reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Canvas sizing ----------
  let W = 960, scale = 1;
  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    scale = canvas.height / H;
    W = canvas.width / scale;
  }
  window.addEventListener('resize', resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
  resize();

  // ---------- Helpers ----------
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // ---------- Sound ----------
  let actx = null;
  let muted = store.get('hidki.muted', false);
  function audio() {
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
    if (actx && actx.state === 'suspended') actx.resume();
    return actx;
  }
  function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null, delay = 0) {
    if (muted) return;
    const a = audio(); if (!a) return;
    const t = a.currentTime + delay;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t); o.stop(t + dur + 0.03);
  }
  const sfx = {
    shoot: () => tone(1100, 0.07, 'square', 0.025, 500),
    pop: () => { tone(260, 0.16, 'square', 0.07, 90); tone(900, 0.08, 'triangle', 0.06, null, 0.03); },
    hitAlien: () => tone(500, 0.05, 'square', 0.04, 300),
    eat: () => { tone(520, 0.08, 'triangle', 0.12); tone(780, 0.1, 'triangle', 0.1, null, 0.06); },
    gold: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.12, 'triangle', 0.1, null, i * 0.06)),
    hurt: () => { tone(220, 0.35, 'sawtooth', 0.09, 70); tone(110, 0.3, 'square', 0.05, 55); },
    alienShot: () => tone(300, 0.1, 'sine', 0.04, 600),
    wave: () => [523, 659, 784].forEach((f, i) => tone(f, 0.16, 'triangle', 0.09, null, i * 0.09)),
    boss: () => [196, 185, 175, 165].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.06, null, i * 0.22)),
    win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.16, 'triangle', 0.1, null, i * 0.11)),
    over: () => [523, 440, 349, 262].forEach((f, i) => tone(f, 0.25, 'triangle', 0.1, null, i * 0.16)),
    low: () => tone(330, 0.12, 'square', 0.05),
  };
  function syncMute() { ui.muteBtn.classList.toggle('muted', muted); ui.muteBtn.setAttribute('aria-label', muted ? 'הפעלת צלילים' : 'השתקה'); }
  syncMute();

  // ---------- Background ----------
  const starLayers = [0.25, 0.55, 1].map((sp, i) => ({
    speed: 40 + sp * 160, size: 0.6 + i * 0.6, alpha: 0.4 + i * 0.25,
    stars: Array.from({ length: 70 - i * 15 }, () => ({ x: Math.random(), y: rand(0, H), tw: rand(0, 6) })),
  }));
  const planets = [];
  let planetT = 2;

  // ---------- State ----------
  let state = 'title';   // title | play | paused | over
  let best = store.get('yotzor.space.best', 0);
  let p, bolts, aliens, alienShots, chickens, particles, texts, banner;
  let time, wave, spawnT, chickenT, chickenCount, score, aliensKilled, hearts, shake, boss, bossDoneWave;
  const keys = { left: false, right: false, up: false, down: false, fire: false };
  let touch = null; // {id, sx, sy, px, py}

  function reset() {
    p = { x: W / 2, y: H - 110, vx: 0, vy: 0, invuln: 1.5, strength: STRENGTH_MAX, fireT: 0, double: 0, phase: 0, lowBeep: 0 };
    bolts = []; aliens = []; alienShots = []; chickens = []; particles = []; texts = []; banner = null;
    time = 0; wave = 1; spawnT = 1.5; chickenT = 3; chickenCount = 0; score = 0; aliensKilled = 0; hearts = MAX_HEARTS; shake = 0; boss = null; bossDoneWave = 0;
  }
  reset();

  function start() {
    audio();
    reset();
    state = 'play';
    ui.title.hidden = true; ui.over.hidden = true; ui.pause.hidden = true; ui.hud.hidden = false;
    showBanner('גל 1', 2);
    updateHud(true);
  }
  function togglePause() {
    if (state === 'play') { state = 'paused'; ui.pause.hidden = false; ui.resumeBtn.focus(); }
    else if (state === 'paused') { state = 'play'; ui.pause.hidden = true; last = performance.now(); for (const k in keys) keys[k] = false; }
  }
  function gameOver() {
    state = 'over';
    const isRecord = score > best;
    if (isRecord) { best = score; store.set('yotzor.space.best', best); }
    ui.overTitle.textContent = wave >= 5 ? 'טיסה מצוינת, חיייזר!' : 'החייזרים ניצחו הפעם';
    ui.oWave.textContent = wave;
    ui.oAliens.textContent = aliensKilled;
    ui.oScore.textContent = score;
    ui.bestOver.textContent = isRecord ? 'שיא חדש! כל הכבוד' : `השיא: ${best}`;
    ui.bestOver.classList.toggle('record', isRecord);
    ui.over.hidden = false; ui.hud.hidden = true;
    sfx.over();
    ui.againBtn.focus();
  }
  ui.bestTitle.textContent = best > 0 ? `השיא שלכם: ${best}` : '';

  // ---------- Input ----------
  const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'fire', KeyX: 'fire', KeyZ: 'fire' };
  window.addEventListener('keydown', (e) => {
    const k = KEYMAP[e.code];
    if (k) {
      if (e.target instanceof HTMLButtonElement && state !== 'play') return;
      e.preventDefault();
      if (state === 'title' && k === 'fire') { start(); return; }
      keys[k] = true;
    } else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyM') toggleMute();
  });
  window.addEventListener('keyup', (e) => { const k = KEYMAP[e.code]; if (k) keys[k] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; touch = null; });

  // Touch / mouse: drag anywhere to fly (relative to where the finger went down); fires while held.
  function toWorld(e) { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; }
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault(); audio();
    if (state === 'title') { start(); }
    if (state !== 'play') return;
    const w = toWorld(e);
    touch = { id: e.pointerId, sx: w.x, sy: w.y, px: p.x, py: p.y };
    canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!touch || e.pointerId !== touch.id) return;
    const w = toWorld(e);
    touch.tx = touch.px + (w.x - touch.sx) * 1.3;
    touch.ty = touch.py + (w.y - touch.sy) * 1.3;
  });
  const endTouch = (e) => { if (touch && e.pointerId === touch.id) touch = null; };
  canvas.addEventListener('pointerup', endTouch);
  canvas.addEventListener('pointercancel', endTouch);

  ui.startBtn.addEventListener('click', start);
  ui.againBtn.addEventListener('click', start);
  ui.resumeBtn.addEventListener('click', togglePause);
  ui.pauseBtn.addEventListener('click', togglePause);
  ui.muteBtn.addEventListener('click', toggleMute);
  document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') togglePause(); });
  function toggleMute() { muted = !muted; store.set('hidki.muted', muted); syncMute(); if (!muted) tone(880, 0.08, 'triangle', 0.08); }

  // ---------- HUD ----------
  const HEART = '<svg viewBox="0 0 24 22" class="CLS"><path d="M12 21s-9-5.6-9-12A5 5 0 0 1 12 6a5 5 0 0 1 9 3c0 6.4-9 12-9 12z"/></svg>';
  let hudCache = '';
  function updateHud(force) {
    const st = Math.round(p.strength);
    const key = `${hearts}|${st}|${score}|${wave}|${!!boss}`;
    if (!force && key === hudCache) return;
    hudCache = key;
    let h = '';
    for (let i = 0; i < MAX_HEARTS; i++) h += HEART.replace('CLS', i < hearts ? 'full' : 'empty');
    ui.hearts.innerHTML = h;
    ui.hearts.setAttribute('aria-label', `${hearts} לבבות`);
    ui.strengthFill.style.width = `${st}%`;
    strengthBox.classList.toggle('low', st < 25);
    ui.score.textContent = score;
    ui.waveName.textContent = boss ? `גל ${wave} · חללית האם` : `גל ${wave}`;
  }

  // ---------- Effects ----------
  function burst(x, y, n, colors, spd, life, size) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), v = rand(spd * 0.3, spd);
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, col: pick(colors), r: rand(size * 0.6, size * 1.3) });
    }
  }
  function floatText(x, y, txt, col) { texts.push({ x, y, txt, col, life: 0.9 }); }
  function showBanner(txt, life = 2) { banner = { txt, life, max: life }; }

  // ---------- Aliens ----------
  const ALIEN_TYPES = {
    saucer: { r: 24, hp: 1, pts: 10 },
    squid: { r: 22, hp: 2, pts: 20 },
    diver: { r: 16, hp: 1, pts: 15 },
    crab: { r: 26, hp: 3, pts: 30 },
  };
  function spawnAlien(type) {
    const d = ALIEN_TYPES[type];
    const a = { type, r: d.r, hp: d.hp + (wave >= 6 && type !== 'diver' ? 1 : 0), pts: d.pts, x: rand(50, W - 50), y: -40, t: rand(0, 6), flash: 0, shootT: rand(1.2, 2.4) };
    a.baseX = a.x;
    if (type === 'diver') { a.mode = 'aim'; a.aimT = rand(0.8, 1.3); }
    if (type === 'crab') { a.targetY = rand(70, 170); a.dir = Math.random() < 0.5 ? -1 : 1; a.life = rand(9, 13); }
    aliens.push(a);
  }
  function chooseType() {
    const pool = ['saucer', 'saucer'];
    if (wave >= 2) pool.push('squid', 'diver');
    if (wave >= 3) pool.push('crab', 'diver');
    if (wave >= 4) pool.push('squid', 'crab');
    return pick(pool);
  }
  function spawnBoss() {
    boss = { x: W / 2, y: -120, targetY: 110, r: 70, hp: 24 + wave * 3, max: 24 + wave * 3, t: 0, shootT: 2, minionT: 4, flash: 0, dead: false, deadT: 0 };
    boss.max = boss.hp;
    showBanner('חללית האם!', 2.4);
    sfx.boss();
  }

  function alienShoot(x, y, speed = 250, spread = 0) {
    const dx = p.x - x, dy = p.y - 40 - y, d = Math.hypot(dx, dy) || 1;
    const a = Math.atan2(dy, dx) + spread;
    alienShots.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 7 });
    sfx.alienShot();
  }

  // ---------- Update ----------
  function update(dt) {
    // background always drifts
    for (const L of starLayers) for (const s of L.stars) { s.y += L.speed * dt * (state === 'play' ? 1 : 0.4); if (s.y > H) { s.y -= H; s.x = Math.random(); } }
    planetT -= dt;
    if (planetT <= 0) { planetT = rand(12, 20); planets.push({ x: rand(0.1, 0.9), y: -140, r: rand(40, 90), col: pick(['#ff9fc8', '#8fd3ff', '#ffc65c', '#a8e6a1', '#c9a2ff']), ring: Math.random() < 0.5, sp: rand(18, 30) }); }
    for (const pl of planets) pl.y += pl.sp * dt;
    while (planets.length && planets[0].y > H + 200) planets.shift();
    if (banner) { banner.life -= dt; if (banner.life <= 0) banner = null; }

    if (state === 'title') { p.phase += dt * 2; p.x = W * 0.25 + Math.sin(time * 0.8) * 40; p.y = H * 0.55 + Math.sin(time * 1.3) * 25; time += dt; updateParticles(dt); return; }
    if (state !== 'play') { updateParticles(dt); return; }
    time += dt;

    // waves
    const newWave = 1 + Math.floor(time / WAVE_TIME);
    if (newWave !== wave && !boss) {
      wave = newWave;
      if (wave % 5 === 0 && bossDoneWave !== wave) spawnBoss();
      else { showBanner(`גל ${wave}`, 2); sfx.wave(); }
    }

    // --- Yotzor ---
    let dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (touch && touch.tx !== undefined) {
      const ox = touch.tx - p.x, oy = touch.ty - p.y;
      const dist = Math.hypot(ox, oy);
      if (dist > 4) { dx = ox / Math.max(dist, 60); dy = oy / Math.max(dist, 60); }
    }
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    p.vx += (dx * SPEED - p.vx) * Math.min(1, dt * 10);
    p.vy += (dy * SPEED - p.vy) * Math.min(1, dt * 10);
    p.x = clamp(p.x + p.vx * dt, 30, W - 30);
    p.y = clamp(p.y + p.vy * dt, 175, H - 30);
    p.phase += dt * 1.4;
    p.invuln = Math.max(0, p.invuln - dt);
    p.double = Math.max(0, p.double - dt);

    // plasma
    p.fireT = Math.max(0, p.fireT - dt);
    if ((keys.fire || touch) && p.fireT === 0) {
      p.fireT = FIRE_EVERY;
      const top = p.y - 150 * S; // just above his head
      if (p.double > 0) { bolts.push({ x: p.x - 12, y: top, vx: -40 }); bolts.push({ x: p.x + 12, y: top, vx: 40 }); }
      else bolts.push({ x: p.x, y: top, vx: 0 });
      sfx.shoot();
    }
    for (const b of bolts) { b.y -= BOLT_SPEED * dt; b.x += b.vx * dt; }
    bolts = bolts.filter((b) => b.y > -30 && !b.dead);

    // strength
    p.strength = Math.max(0, p.strength - STRENGTH_DRAIN * dt);
    if (p.strength < 25) { p.lowBeep -= dt; if (p.lowBeep <= 0) { sfx.low(); p.lowBeep = 1.2; } }
    if (p.strength <= 0) { hurt('נגמר הכוח! אוכלים עוף'); p.strength = 60; }

    // spawning
    if (!boss || boss.dead) {
      spawnT -= dt;
      if (spawnT <= 0) {
        const n = wave >= 4 && Math.random() < 0.35 ? 2 : 1;
        for (let i = 0; i < n; i++) spawnAlien(chooseType());
        spawnT = Math.max(0.45, 1.5 - wave * 0.12) * rand(0.8, 1.2);
      }
    }
    chickenT -= dt;
    if (chickenT <= 0) {
      chickenCount++;
      chickens.push({ x: rand(50, W - 50), y: -30, t: rand(0, 6), gold: chickenCount % 6 === 0 });
      chickenT = (p.strength < 40 ? 2.6 : 4.2) * rand(0.8, 1.2);
    }
    for (const c of chickens) { c.t += dt; c.y += 95 * dt; c.x += Math.sin(c.t * 2) * 30 * dt; }
    chickens = chickens.filter((c) => c.y < H + 40 && !c.eaten);

    // aliens
    for (const a of aliens) {
      a.t += dt;
      a.flash = Math.max(0, a.flash - dt);
      switch (a.type) {
        case 'saucer': a.y += (70 + wave * 7) * dt; a.x = a.baseX + Math.sin(a.t * 2) * 80; break;
        case 'squid': a.y += (85 + wave * 6) * dt; a.x += Math.sin(a.t * 3) * 90 * dt; break;
        case 'diver':
          if (a.mode === 'aim') { a.y += (120 - a.y) * Math.min(1, dt * 2); a.x += (p.x - a.x) * Math.min(1, dt * 1.5); a.aimT -= dt; if (a.aimT <= 0) a.mode = 'dive'; }
          else a.y += (380 + wave * 15) * dt;
          break;
        case 'crab':
          if (a.y < a.targetY) a.y += 120 * dt;
          a.x += a.dir * (70 + wave * 5) * dt;
          if (a.x < 40) { a.x = 40; a.dir = 1; } if (a.x > W - 40) { a.x = W - 40; a.dir = -1; }
          a.shootT -= dt;
          if (a.shootT <= 0 && a.y >= a.targetY - 5) { a.shootT = Math.max(1, 2.2 - wave * 0.1); alienShoot(a.x, a.y + 18); }
          a.life -= dt;
          if (a.life <= 0) a.y += 200 * dt; // gives up and drops away
          break;
      }
      a.x = clamp(a.x, 20, W - 20);
    }
    aliens = aliens.filter((a) => a.y < H + 60 && !a.dead);

    if (boss) updateBoss(dt);

    for (const s of alienShots) { s.x += s.vx * dt; s.y += s.vy * dt; }
    alienShots = alienShots.filter((s) => s.y < H + 20 && s.y > -40 && s.x > -20 && s.x < W + 20 && !s.dead);

    collisions();
    updateParticles(dt);
    shake = Math.max(0, shake - dt);
    updateHud(false);
  }

  function updateBoss(dt) {
    const b = boss;
    b.t += dt; b.flash = Math.max(0, b.flash - dt);
    if (b.dead) {
      b.deadT += dt;
      if (Math.random() < dt * 25) burst(b.x + rand(-80, 80), b.y + rand(-40, 30), 6, ['#ffd34d', '#ffffff', '#c9a2ff', '#ff5d73'], 280, 0.6, 5);
      if (b.deadT > 2.2) { boss = null; bossDoneWave = wave; showBanner(`גל ${wave}`, 1.6); }
      return;
    }
    if (b.y < b.targetY) b.y += 80 * dt;
    b.x = W / 2 + Math.sin(b.t * 0.5) * (W / 2 - 150);
    b.shootT -= dt;
    if (b.shootT <= 0 && b.y >= b.targetY - 5) {
      b.shootT = 2.1;
      for (let i = -2; i <= 2; i++) alienShoot(b.x + i * 18, b.y + 40, 230, i * 0.22);
    }
    b.minionT -= dt;
    if (b.minionT <= 0) { b.minionT = 4.5; spawnAlien('diver'); }
  }

  function hurt(msg) {
    if (p.invuln > 0) return;
    hearts--; p.invuln = 1.8; shake = reduceMotion ? 0 : 0.3; sfx.hurt();
    burst(p.x, p.y - 40, 18, ['#ff5d73', '#ffd1d8', '#ffffff'], 260, 0.6, 4);
    if (msg) showBanner(msg, 1.8);
    updateHud(true);
    if (hearts <= 0) gameOver();
  }

  // Yotzor's body as two circles (head and body), in world space.
  function playerCircles() {
    const by = p.y - YotzorArt.FOOT_OFFSET * S; // middle of his body
    return [{ x: p.x, y: by - 60 * S, r: 22 * S + 2 }, { x: p.x, y: by, r: 18 * S + 2 }];
  }
  const touches = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < (a.r + b.r) ** 2;

  function collisions() {
    // plasma vs aliens and boss
    for (const b of bolts) {
      const bc = { x: b.x, y: b.y, r: 6 };
      for (const a of aliens) {
        if (a.dead || b.dead || !touches(bc, a)) continue;
        b.dead = true; a.hp--; a.flash = 0.12;
        if (a.hp <= 0) {
          a.dead = true; aliensKilled++; score += a.pts; sfx.pop();
          floatText(a.x, a.y - 20, `+${a.pts}`, '#ffd34d');
          burst(a.x, a.y, 18, ['#ff5d73', '#ffd34d', '#ffffff', '#9be36b'], 260, 0.55, 4);
        } else sfx.hitAlien();
      }
      if (boss && !boss.dead && !b.dead && Math.abs(b.x - boss.x) < 100 && Math.abs(b.y - boss.y) < 45) {
        b.dead = true; boss.hp--; boss.flash = 0.1; score += 2; sfx.hitAlien();
        burst(b.x, b.y, 4, ['#ff5d73', '#ffd34d'], 140, 0.3, 3);
        if (boss.hp <= 0) { boss.dead = true; boss.deadT = 0; score += 500; aliensKilled++; sfx.win(); showBanner('ניצחת את חללית האם!', 2.4); alienShots = []; }
      }
    }
    // plasma can knock alien shots out of the air
    for (const b of bolts) for (const s of alienShots) if (!b.dead && !s.dead && touches({ x: b.x, y: b.y, r: 6 }, s)) { b.dead = true; s.dead = true; burst(s.x, s.y, 6, ['#9be36b', '#ffffff'], 120, 0.3, 3); }

    const pcs = playerCircles();
    // chicken
    for (const c of chickens) {
      if (c.eaten) continue;
      if (pcs.some((pc) => touches(pc, { x: c.x, y: c.y, r: 18 }))) {
        c.eaten = true;
        p.strength = Math.min(STRENGTH_MAX, p.strength + CHICKEN_FOOD);
        score += 5;
        if (c.gold) { p.double = DOUBLE_TIME; sfx.gold(); floatText(c.x, c.y - 24, 'ירי כפול!', '#ffb000'); }
        else { sfx.eat(); floatText(c.x, c.y - 24, 'יאמי!', '#d9701f'); }
        burst(c.x, c.y, 12, ['#ffd38a', '#c8742f', '#ffffff'], 200, 0.45, 3.5);
      }
    }
    if (p.invuln > 0 || state !== 'play') return;
    for (const a of aliens) if (!a.dead && pcs.some((pc) => touches(pc, a))) { a.dead = true; burst(a.x, a.y, 14, ['#9be36b', '#ffffff'], 220, 0.5, 4); return hurt('אאוץ׳! חייזר'); }
    for (const s of alienShots) if (!s.dead && pcs.some((pc) => touches(pc, s))) { s.dead = true; return hurt(); }
    if (boss && !boss.dead && pcs.some((pc) => touches(pc, { x: boss.x, y: boss.y, r: 70 }))) return hurt('אאוץ׳! חללית האם');
  }

  function updateParticles(dt) {
    for (const q of particles) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.98; q.vy *= 0.98; }
    particles = particles.filter((q) => q.life > 0);
    for (const t of texts) { t.life -= dt; t.y -= 50 * dt; }
    texts = texts.filter((t) => t.life > 0);
  }

  // ---------- Render ----------
  function drawBackground() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0b0826'); g.addColorStop(0.6, '#1d1450'); g.addColorStop(1, '#33206e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // soft nebula
    const ng = ctx.createRadialGradient(W * 0.75, H * 0.3, 10, W * 0.75, H * 0.3, H * 0.6);
    ng.addColorStop(0, 'rgba(255,111,168,0.18)'); ng.addColorStop(1, 'rgba(255,111,168,0)');
    ctx.fillStyle = ng; ctx.fillRect(0, 0, W, H);
    for (const pl of planets) {
      const x = pl.x * W;
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = pl.col; ctx.beginPath(); ctx.arc(x, pl.y, pl.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.arc(x + pl.r * 0.25, pl.y + pl.r * 0.2, pl.r * 0.9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(x - pl.r * 0.3, pl.y - pl.r * 0.35, pl.r * 0.35, pl.r * 0.15, -0.5, 0, Math.PI * 2); ctx.fill();
      if (pl.ring) { ctx.strokeStyle = 'rgba(255,230,160,0.7)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(x, pl.y, pl.r * 1.6, pl.r * 0.35, -0.3, 0.1 * Math.PI, 0.9 * Math.PI, true); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    for (const L of starLayers) {
      ctx.fillStyle = '#ffffff';
      for (const s of L.stars) {
        ctx.globalAlpha = L.alpha * (0.7 + 0.3 * Math.sin(time * 3 + s.tw));
        ctx.beginPath(); ctx.arc(s.x * W, s.y, L.size, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawYotzor() {
    if (p.invuln > 0 && state === 'play' && Math.floor(p.invuln * 14) % 2 === 0) return;
    // a soft glow behind him so his dark outline shows against space
    const gy = p.y - 62 * S;
    const glow = ctx.createRadialGradient(p.x, gy, 6, p.x, gy, 110 * S);
    glow.addColorStop(0, 'rgba(200,230,255,0.42)'); glow.addColorStop(1, 'rgba(200,230,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.ellipse(p.x, gy, 80 * S, 120 * S, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(clamp(p.vx / 2200, -0.18, 0.18));
    ctx.scale(S, S);
    const bodyY = -YotzorArt.FOOT_OFFSET; // feet at p.y
    // jet flame under his feet
    const fl = 1 + Math.sin(time * 40) * 0.15 + Math.sin(time * 23) * 0.1;
    const fy = 0;
    ctx.fillStyle = 'rgba(255,122,47,0.9)';
    ctx.beginPath(); ctx.moveTo(-14, fy - 4); ctx.quadraticCurveTo(0, fy + 60 * fl, 14, fy - 4); ctx.fill();
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath(); ctx.moveTo(-8, fy - 4); ctx.quadraticCurveTo(0, fy + 34 * fl, 8, fy - 4); ctx.fill();
    ctx.translate(0, bodyY);
    YotzorArt.draw(ctx, p.phase, time);
    ctx.restore();
    // double plasma: a glow around him
    if (p.double > 0 && (p.double > 1.5 || Math.floor(p.double * 8) % 2 === 0)) {
      ctx.strokeStyle = 'rgba(255,211,77,0.7)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(p.x, p.y - 62 * S, 46 * S + 6, 92 * S, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }

  function drawBolt(b) {
    ctx.fillStyle = 'rgba(255,60,80,0.35)';
    ctx.beginPath(); ctx.ellipse(b.x, b.y, 9, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff2f4f';
    ctx.beginPath(); ctx.ellipse(b.x, b.y, 4.5, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd9de';
    ctx.beginPath(); ctx.ellipse(b.x, b.y - 2, 2, 7, 0, 0, Math.PI * 2); ctx.fill();
  }

  function angryEyes(x, y, s, n = 2) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const xs = n === 3 ? [-8, 0, 8] : [-5, 5];
    for (const ex of xs) {
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ex, 0, 3.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#17112e'; ctx.beginPath(); ctx.arc(ex, 1, 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#17112e'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath();
    if (n === 3) { ctx.moveTo(-12, -6); ctx.lineTo(-4, -3); ctx.moveTo(12, -6); ctx.lineTo(4, -3); }
    else { ctx.moveTo(-9, -6); ctx.lineTo(-1, -3); ctx.moveTo(9, -6); ctx.lineTo(1, -3); }
    ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 10, 4, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.restore();
  }

  function drawAlien(a) {
    ctx.save(); ctx.translate(a.x, a.y);
    if (a.flash) ctx.globalAlpha = 0.5;
    switch (a.type) {
      case 'saucer': { // flying saucer with a grumpy green alien in the dome
        ctx.fillStyle = 'rgba(190,240,255,0.55)'; ctx.strokeStyle = '#7fb8d0'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(0, -6, 14, 14, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#7bd85a'; ctx.beginPath(); ctx.arc(0, -6, 9, 0, Math.PI * 2); ctx.fill();
        angryEyes(0, -8, 0.6);
        ctx.fillStyle = '#b8c2d6'; ctx.strokeStyle = '#5a6582'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(0, 2, 26, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        for (let i = -2; i <= 2; i++) { ctx.fillStyle = Math.floor(a.t * 6 + i) % 2 ? '#ffd34d' : '#ff5d73'; ctx.beginPath(); ctx.arc(i * 9, 4, 2.2, 0, Math.PI * 2); ctx.fill(); }
        break;
      }
      case 'squid': { // purple alien with tentacles
        ctx.strokeStyle = '#7a3fc9'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath(); ctx.moveTo(i * 6, 6);
          for (let k = 1; k <= 4; k++) ctx.lineTo(i * 6 + Math.sin(a.t * 6 + k + i) * 4, 6 + k * 6);
          ctx.stroke();
        }
        ctx.fillStyle = '#b46cff'; ctx.strokeStyle = '#7a3fc9'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(0, -2, 20, 17, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        angryEyes(0, -4, 0.8, 3);
        break;
      }
      case 'diver': { // small red horned alien that dives down
        ctx.fillStyle = '#ff5d4a'; ctx.strokeStyle = '#a8261a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-10, -10); ctx.lineTo(-14, -20); ctx.lineTo(-5, -13); ctx.lineTo(5, -13); ctx.lineTo(14, -20); ctx.lineTo(10, -10); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-15, -6); ctx.quadraticCurveTo(0, -18, 15, -6); ctx.lineTo(0, 16); ctx.closePath(); ctx.fill(); ctx.stroke();
        angryEyes(0, -5, 0.6);
        if (a.mode === 'dive') { ctx.fillStyle = 'rgba(255,200,120,0.6)'; ctx.beginPath(); ctx.moveTo(-6, -16); ctx.lineTo(0, -34); ctx.lineTo(6, -16); ctx.fill(); }
        break;
      }
      case 'crab': { // orange crab alien with eye stalks that shoots
        ctx.strokeStyle = '#b5561c'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-8, -12); ctx.lineTo(-11, -24); ctx.moveTo(8, -12); ctx.lineTo(11, -24); ctx.stroke();
        for (const s of [-1, 1]) {
          ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(s * 11, -26, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#17112e'; ctx.beginPath(); ctx.arc(s * 11, -25, 2.2, 0, Math.PI * 2); ctx.fill();
          // claws
          ctx.fillStyle = '#ff8a3d';
          ctx.beginPath(); ctx.arc(s * 28, 2 + Math.sin(a.t * 5) * 3, 8, s > 0 ? -2.4 : -0.7, s > 0 ? 2.4 : 3.8); ctx.lineTo(s * 28, 2); ctx.fill(); ctx.stroke();
        }
        ctx.fillStyle = '#ff8a3d';
        ctx.beginPath(); ctx.ellipse(0, 0, 22, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#17112e'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-7, -6); ctx.lineTo(-2, -3); ctx.moveTo(7, -6); ctx.lineTo(2, -3); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 6, 4, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
        break;
      }
    }
    ctx.restore();
  }

  function drawBoss() {
    const b = boss;
    if (b.dead && b.deadT > 0.9) return;
    ctx.save(); ctx.translate(b.x, b.y);
    if (b.dead) { ctx.globalAlpha = 1 - b.deadT / 0.9; ctx.rotate(b.deadT * 2); }
    else if (b.flash) ctx.globalAlpha = 0.7;
    // dome with a big grumpy alien
    ctx.fillStyle = 'rgba(190,240,255,0.45)'; ctx.strokeStyle = '#7fb8d0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, -18, 46, 42, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5ab84a'; ctx.beginPath(); ctx.arc(0, -22, 30, 0, Math.PI * 2); ctx.fill();
    angryEyes(0, -28, 2.2, 3);
    // the ship
    const g = ctx.createLinearGradient(0, -20, 0, 40);
    g.addColorStop(0, '#8a7ad0'); g.addColorStop(1, '#3b2a7a');
    ctx.fillStyle = g; ctx.strokeStyle = '#231a52'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(0, 4, 110, 30, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    for (let i = -4; i <= 4; i++) { ctx.fillStyle = Math.floor(b.t * 5 + i) % 2 ? '#ffd34d' : '#ff5d73'; ctx.beginPath(); ctx.arc(i * 22, 10, 4.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(155,227,107,0.35)';
    ctx.beginPath(); ctx.moveTo(-30, 32); ctx.lineTo(30, 32); ctx.lineTo(50, 60); ctx.lineTo(-50, 60); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawChicken(c) {
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(Math.sin(c.t * 2) * 0.3 - 0.6);
    if (c.gold) { ctx.fillStyle = 'rgba(255,214,90,0.4)'; ctx.beginPath(); ctx.arc(0, 0, 28 + Math.sin(c.t * 6) * 3, 0, Math.PI * 2); ctx.fill(); }
    // bone
    ctx.fillStyle = '#fff8ec'; ctx.strokeStyle = '#a89a80'; ctx.lineWidth = 2;
    rr(6, -3.5, 16, 7, 3.5); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(23, -4, 4.2, 0, Math.PI * 2); ctx.arc(23, 4, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // drumstick
    ctx.fillStyle = c.gold ? '#ffc531' : '#c8742f'; ctx.strokeStyle = c.gold ? '#b98a00' : '#7d4518'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(-6, 0, 15, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(-10, -5, 6, 3, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawAlienShot(s) {
    ctx.fillStyle = 'rgba(155,227,107,0.35)'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r + 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9be36b'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8ffd6'; ctx.beginPath(); ctx.arc(s.x - 2, s.y - 2, 2.5, 0, Math.PI * 2); ctx.fill();
  }

  function render() {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.save();
    if (shake > 0) ctx.translate(rand(-6, 6) * shake * 3, rand(-6, 6) * shake * 3);
    drawBackground();
    for (const c of chickens) drawChicken(c);
    for (const b of bolts) drawBolt(b);
    for (const a of aliens) drawAlien(a);
    if (boss) drawBoss();
    for (const s of alienShots) drawAlienShot(s);
    if (state !== 'over') drawYotzor();
    for (const q of particles) {
      ctx.globalAlpha = clamp(q.life / q.max, 0, 1);
      ctx.fillStyle = q.col; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    for (const t of texts) {
      ctx.globalAlpha = clamp(t.life / 0.9, 0, 1);
      ctx.font = `700 22px ${FONT}`;
      ctx.direction = /[֐-׿]/.test(t.txt) ? 'rtl' : 'ltr';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(11,8,38,0.9)'; ctx.strokeText(t.txt, t.x, t.y);
      ctx.fillStyle = t.col; ctx.fillText(t.txt, t.x, t.y);
    }
    ctx.globalAlpha = 1; ctx.direction = 'ltr';
    ctx.restore();

    if (boss && !boss.dead && state === 'play') {
      const bw = Math.min(360, W * 0.5), bx = (W - bw) / 2, by = H - 34;
      rr(bx - 3, by - 3, bw + 6, 20, 10); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
      rr(bx, by, Math.max(10, (bw * boss.hp) / boss.max), 14, 7); ctx.fillStyle = '#ff5d73'; ctx.fill();
    }
    if (banner && state !== 'title') {
      const a = clamp(Math.min(banner.life, banner.max - banner.life) * 4, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = `700 40px ${FONT}`; ctx.textAlign = 'center'; ctx.direction = 'rtl';
      const y = 150 - (1 - a) * 14;
      ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(11,8,38,0.9)'; ctx.lineJoin = 'round';
      ctx.strokeText(banner.txt, W / 2, y);
      ctx.fillStyle = '#ffffff'; ctx.fillText(banner.txt, W / 2, y);
      ctx.direction = 'ltr'; ctx.globalAlpha = 1;
    }
  }

  // ---------- Loop ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
