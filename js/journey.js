/* המסע של חידקי — a side-scrolling platformer in five stages, each ending with a boss.
   World units: the world is 540 units tall; the camera scrolls only forward, but Hidki
   can walk back to the left edge of the screen. Levels are generated from a fixed seed
   per stage, so each stage is the same every time it is played. */
(() => {
  'use strict';

  // ---------- Tunables ----------
  const H = 540;
  const GROUND = 452;          // default ground height
  const WATER_Y = 492;         // water surface in pits
  const S = 0.66;              // Hidki's drawing scale
  const PW = 32, PH = 44;      // Hidki's hitbox (bottom-centre anchored)
  const GRAV = 2500, JUMP_V = 930, JUMP_CUT = 0.45, MAX_FALL = 1100;
  const WALK = 240, ACCEL = 2000, AIR_ACCEL = 1500, FRICTION = 2600;
  const ENERGY_MAX = 100, ENERGY_DRAIN = 3, VIRUS_FOOD = 9;
  const LIVES = 3;
  const NET_SPEED = 640, NET_LIFE = 0.75, NET_COOLDOWN = 0.28, MAX_NETS = 2;
  const FONT = '"Fredoka", "Varela Round", system-ui, sans-serif';
  const INK = HidkiArt.C.ink;

  // Each stage: theme colours, length in world units (about 2–3 minutes), enemy types, boss.
  const STAGES = [
    {
      name: 'הפה', len: 15500, enemies: ['rod', 'cocci'], moverBias: 0.15,
      theme: { sky: ['#fff0f4', '#ffbfd1'], cell: '#ffffff', hillFar: '#ffd0dd', hill: '#ff9fbe', ground: '#fff6f8', groundTop: '#ff8fb0', groundDark: '#efb3c4', water: '#a8dcff', waterDark: '#5fb0ea', spike: '#ffffff', plat: '#ffd1de' },
      boss: { name: 'סטרפטו הרגזן', kind: 'chain', hp: 6, color: '#ff8a3d', speed: 90, jump: 3.4, shoot: 2.8, shots: 1 },
    },
    {
      name: 'הקיבה', len: 17000, enemies: ['rod', 'cocci', 'spiral'], moverBias: 0.2,
      theme: { sky: ['#fff6d8', '#ffd98a'], cell: '#fffbe8', hillFar: '#ffe7a6', hill: '#f6c25a', ground: '#fff3d6', groundTop: '#e9a83a', groundDark: '#e6c48a', water: '#c6f06a', waterDark: '#8fc93a', spike: '#fff9e8', plat: '#ffe2a6' },
      boss: { name: 'הליקו החומצי', kind: 'spiral', hp: 8, color: '#b9e33a', speed: 120, jump: 0, shoot: 2.2, shots: 2, fly: true },
    },
    {
      name: 'המעי הדק', len: 18500, enemies: ['rod', 'cocci', 'spiral', 'spitter'], moverBias: 0.25,
      theme: { sky: ['#f1e6ff', '#cdb0f5'], cell: '#ffffff', hillFar: '#dcc6f7', hill: '#b98bef', ground: '#f8f1ff', groundTop: '#9b6fe0', groundDark: '#d4c0ef', water: '#9ee7d8', waterDark: '#4fc3ad', spike: '#ffffff', plat: '#e5d6fa' },
      boss: { name: 'סלמונלה המהירה', kind: 'rod', hp: 10, color: '#ff5d73', speed: 170, jump: 2.6, shoot: 2.4, shots: 2 },
    },
    {
      name: 'זרם הדם', len: 19500, enemies: ['rod', 'cocci', 'spiral', 'spitter'], moverBias: 0.5,
      theme: { sky: ['#ffe2e2', '#ff9d9d'], cell: '#ffd0d0', hillFar: '#ffb3b3', hill: '#ef7a7a', ground: '#fff0f0', groundTop: '#d94a5a', groundDark: '#efb0b0', water: '#e2455a', waterDark: '#a8263a', spike: '#fff6f6', plat: '#ffc9c9' },
      boss: { name: 'סטפי הענק', kind: 'cluster', hp: 12, color: '#ffc531', speed: 110, jump: 2.2, shoot: 2.0, shots: 3 },
    },
    {
      name: 'המעי הגס', len: 21000, enemies: ['rod', 'cocci', 'spiral', 'spitter'], moverBias: 0.3,
      theme: { sky: ['#e2f3ff', '#9fc8ff'], cell: '#ffffff', hillFar: '#c2dcff', hill: '#7fb1f2', ground: '#f2f8ff', groundTop: '#5a8fd8', groundDark: '#bcd3ef', water: '#b49a6a', waterDark: '#7d6440', spike: '#ffffff', plat: '#d6e6ff' },
      boss: { name: 'המלך קלוסטרי', kind: 'king', hp: 15, color: '#8f5bd6', speed: 130, jump: 2.4, shoot: 1.8, shots: 3 },
    },
  ];

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    hud: $('hud'), hearts: $('hearts'), energyFill: $('energyFill'), score: $('score'),
    stageName: $('stageName'), progressFill: $('progressFill'), touch: $('touch'),
    title: $('titleScreen'), clear: $('clearScreen'), over: $('overScreen'), pause: $('pauseScreen'),
    bestTitle: $('bestTitle'), bestOver: $('bestOver'),
    clearEyebrow: $('clearEyebrow'), clearTitle: $('clearTitle'), cViruses: $('cViruses'), cEnemies: $('cEnemies'), cScore: $('cScore'),
    overEyebrow: $('overEyebrow'), overTitle: $('overTitle'), oStage: $('oStage'), oBosses: $('oBosses'), oScore: $('oScore'),
    startBtn: $('startBtn'), nextBtn: $('nextBtn'), againBtn: $('againBtn'), resumeBtn: $('resumeBtn'),
    pauseBtn: $('pauseBtn'), muteBtn: $('muteBtn'),
  };
  const energyBox = ui.energyFill.closest('.energy');

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } },
  };
  const reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touchDevice = window.matchMedia && (matchMedia('(pointer: coarse)').matches || matchMedia('(hover: none)').matches);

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
  const approach = (v, target, step) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function hash(n) { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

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
    jump: () => tone(380, 0.15, 'square', 0.05, 760),
    eat: () => { tone(880, 0.07, 'triangle', 0.12); tone(1320, 0.1, 'triangle', 0.09, null, 0.05); },
    net: () => tone(900, 0.12, 'sine', 0.08, 400),
    pop: () => { tone(300, 0.14, 'square', 0.07, 120); tone(1200, 0.1, 'triangle', 0.07, null, 0.04); },
    bossHit: () => { tone(200, 0.16, 'sawtooth', 0.09, 90); tone(700, 0.08, 'square', 0.05); },
    die: () => [600, 500, 400, 300, 200].forEach((f, i) => tone(f, 0.14, 'square', 0.06, null, i * 0.09)),
    splash: () => { tone(500, 0.3, 'sine', 0.08, 120); tone(260, 0.3, 'triangle', 0.06, 90, 0.04); },
    check: () => [659, 880].forEach((f, i) => tone(f, 0.15, 'triangle', 0.1, null, i * 0.1)),
    boss: () => [196, 185, 175, 165].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.06, null, i * 0.22)),
    win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.16, 'triangle', 0.1, null, i * 0.11)),
    low: () => tone(330, 0.12, 'square', 0.05),
  };
  function syncMute() { ui.muteBtn.classList.toggle('muted', muted); ui.muteBtn.setAttribute('aria-label', muted ? 'הפעלת צלילים' : 'השתקה'); }
  syncMute();

  // ---------- Level generation ----------
  function buildLevel(si) {
    const st = STAGES[si];
    const R = mulberry32(1234 + si * 7919);
    const rr2 = (a, b) => a + R() * (b - a);
    const pickR = (arr) => arr[Math.floor(R() * arr.length)];
    const L = { ground: [], spikes: [], plats: [], movers: [], viruses: [], enemyTpl: [], checkpoints: [], bossX: 0, arenaLeft: 0 };
    let x = 0, y = GROUND;
    let cpIndex = 0;
    const cpAt = [st.len / 3, (st.len * 2) / 3];

    const ground = (w) => { L.ground.push({ x1: x, x2: x + w, y }); x += w; };
    const gap = (w) => { x += w; };
    const virusLine = (x0, y0, n, dx = 46) => { for (let i = 0; i < n; i++) L.viruses.push({ x: x0 + i * dx, y: y0, eaten: false }); };
    const virusArc = (x0, x1, yTop, n) => { for (let i = 0; i < n; i++) { const t = n === 1 ? 0.5 : i / (n - 1); L.viruses.push({ x: x0 + (x1 - x0) * t, y: yTop + Math.pow(2 * t - 1, 2) * 60, eaten: false }); } };
    const enemy = (type, ex, ey) => L.enemyTpl.push({ type, x: ex, y: ey, spawned: false });

    // safe start
    ground(900);
    virusLine(520, y - 60, 3);

    while (x < st.len) {
      const prog = x / st.len;
      const d = clamp(si / 4 * 0.6 + prog * 0.4, 0, 1); // difficulty 0..1

      // checkpoint on a safe flat stretch
      if (cpIndex < cpAt.length && x >= cpAt[cpIndex]) {
        L.checkpoints.push({ x: x + 140, y, passed: false });
        ground(380);
        virusLine(x - 260, y - 70, 3);
        cpIndex++;
        continue;
      }

      const r = R();
      const moverChance = 0.12 + st.moverBias * 0.5 + d * 0.08;
      if (r < 0.22) {
        // flat stretch with food and an enemy
        const w = rr2(420, 760);
        const x0 = x;
        ground(w);
        if (R() < 0.6) virusArc(x0 + 80, x0 + w - 120, y - 140, 4); else virusLine(x0 + 100, y - 60, 4);
        if (R() < 0.55 + d * 0.35) enemy(pickR(st.enemies), x0 + w * rr2(0.5, 0.85), y);
      } else if (r < 0.38) {
        // water gap to jump over
        const g = rr2(80, 112 + 40 * d);
        const gx = x;
        gap(g);
        virusArc(gx - 30, gx + g + 30, y - 165, 3);
        ground(rr2(280, 460));
      } else if (r < 0.52) {
        // spikes on the ground
        const w = rr2(480, 640);
        const x0 = x;
        ground(w);
        const sw = Math.round(rr2(48, 84 + 50 * d) / 20) * 20;
        const sx = x0 + rr2(160, w - sw - 160);
        L.spikes.push({ x1: sx, x2: sx + sw, y });
        L.viruses.push({ x: sx + sw / 2, y: y - 175, eaten: false });
        if (R() < 0.3 + d * 0.3) enemy(pickR(st.enemies), x0 + w - 60, y);
      } else if (r < 0.64) {
        // step up or down
        const dy = pickR([-90, -60, 60, 90]);
        y = clamp(y + dy, GROUND - 180, GROUND);
        const x0 = x;
        ground(rr2(300, 560));
        virusLine(x0 + 80, y - 60, 3);
      } else if (r < 0.64 + moverChance) {
        // a wide stretch of water crossed on moving blood cells
        if (R() < 0.5) {
          // one cell sliding back and forth across the water
          const g = rr2(380, 560 + 120 * d);
          const gx = x;
          gap(g);
          L.movers.push({ axis: 'x', x0: gx + 14, y0: y - 6, range: g - 28 - 96, w: 96, period: rr2(3.6, 4.6) - d, phase: R() * 6, x: 0, y: 0, dx: 0, dy: 0 });
          virusLine(gx + g / 2 - 46, y - 90, 3);
          ground(rr2(300, 420));
        } else {
          // several cells bobbing up and down
          const n = 2 + (R() < 0.4 + d * 0.3 ? 1 : 0);
          const gx = x;
          const gw = 60 * 2 + (n - 1) * 185 + 96;
          for (let i = 0; i < n; i++) {
            L.movers.push({ axis: 'y', x0: gx + 60 + i * 185, y0: y + 10, range: 120, w: 96, period: rr2(2.6, 3.4) - d * 0.6, phase: i * 1.7 + R(), x: 0, y: 0, dx: 0, dy: 0 });
            L.viruses.push({ x: gx + 60 + i * 185 + 48, y: y - 150, eaten: false });
          }
          gap(gw);
          ground(rr2(300, 420));
        }
      } else if (r < 0.9) {
        // floating platforms over water (or over spikes in later stages)
        const overSpikes = si >= 1 && R() < 0.45;
        const n = 2 + (R() < 0.5 ? 1 : 0);
        const x0 = x;
        const span = 70 + n * 190;
        if (overSpikes) {
          ground(span + 60);
          L.spikes.push({ x1: x0 + 60, x2: x0 + span, y });
        } else {
          gap(span);
        }
        for (let i = 0; i < n; i++) {
          const px = x0 + 50 + i * 190, py = y - rr2(70, 125);
          L.plats.push({ x: px, y: py, w: 110 });
          L.viruses.push({ x: px + 55, y: py - 40, eaten: false });
        }
        ground(rr2(300, 420));
      } else {
        // a wave of bacteria
        const w = rr2(600, 820);
        const x0 = x;
        ground(w);
        const n = 2 + (R() < d ? 1 : 0);
        for (let i = 0; i < n; i++) enemy(pickR(st.enemies), x0 + 250 + i * rr2(140, 220), y);
        virusLine(x0 + 60, y - 60, 3);
      }
    }
    // back down to the default height before the boss
    if (y !== GROUND) { y = GROUND; }
    // a checkpoint right before the boss
    L.checkpoints.push({ x: x + 160, y, passed: false });
    ground(500);
    virusLine(x - 300, y - 60, 4);
    L.arenaLeft = x;
    L.bossX = x + 200;
    ground(4000);
    // merge touching ground pieces of the same height so there are no seams
    const merged = [];
    for (const g of L.ground) {
      const prev = merged[merged.length - 1];
      if (prev && prev.y === g.y && Math.abs(prev.x2 - g.x1) < 1) prev.x2 = g.x2; else merged.push({ ...g });
    }
    L.ground = merged;
    placeMovers(L, 0);
    for (const m of L.movers) { m.dx = 0; m.dy = 0; }
    return L;
  }

  function placeMovers(level, t) {
    for (const m of level.movers) {
      const s = Math.sin((t * Math.PI * 2) / m.period + m.phase) * 0.5 + 0.5;
      const nx = m.axis === 'x' ? m.x0 + s * m.range : m.x0;
      const ny = m.axis === 'y' ? m.y0 - s * m.range : m.y0;
      m.dx = nx - m.x; m.dy = ny - m.y;
      m.x = nx; m.y = ny;
    }
  }

  // ---------- State ----------
  let state = 'title';   // title | play | dying | clear | over | paused
  let pausedFrom = 'play';
  let stageIdx = 0, L = null, th = STAGES[0].theme;
  let banners = [];
  let p, camX, enemies, nets, shots, particles, texts, boss, arenaLocked, rainT, lastCp;
  let lives, score, stageViruses, stageEnemies, bossesBeaten, time, netCool;
  let best = store.get('hidki.journey.best', 0);
  const keys = { left: false, right: false, jump: false, shoot: false };
  let jumpQueued = 0, shootQueued = false;

  const cells = Array.from({ length: 7 }, (_, i) => ({ x: i * 260 + rand(0, 120), y: rand(60, 260), r: rand(40, 95), ph: rand(0, 6) }));

  function newPlayer(x, y) {
    return { x, y, w: PW, vx: 0, vy: 0, onGround: true, ride: null, coyote: 0, cut: false, facing: 1, limb: 0, sx: 1, sy: 1, invuln: 1.2, energy: ENERGY_MAX, dead: false, deadT: 0, deadSpin: 0, lowBeep: 0 };
  }

  function startGame() {
    audio();
    lives = LIVES; score = 0; bossesBeaten = 0;
    loadStage(0);
  }

  function loadStage(si) {
    stageIdx = si;
    L = buildLevel(si);
    th = STAGES[si].theme;
    stageViruses = 0; stageEnemies = 0;
    lastCp = { x: 160, y: GROUND };
    spawnAt(lastCp);
    showBanner(`שלב ${si + 1}: ${STAGES[si].name}`, 2.6);
    state = 'play';
    for (const el of [ui.title, ui.clear, ui.over, ui.pause]) el.hidden = true;
    ui.hud.hidden = false;
    ui.touch.hidden = !touchDevice;
    ui.stageName.textContent = `שלב ${si + 1} · ${STAGES[si].name}`;
    updateHud(true);
  }

  function spawnAt(cp) {
    p = newPlayer(cp.x, cp.y);
    camX = Math.max(0, cp.x - W * 0.3);
    enemies = []; nets = []; shots = []; particles = []; texts = [];
    boss = null; arenaLocked = false; rainT = 4; netCool = 0; time = time || 0;
    for (const t of L.enemyTpl) t.spawned = t.x < cp.x + 200;
    jumpQueued = 0; shootQueued = false;
  }

  // ---------- Input ----------
  const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', KeyZ: 'jump', Space: 'shoot', KeyX: 'shoot' };
  function keyDown(k) {
    if (k === 'jump' && !keys.jump) jumpQueued = 0.15;
    if (k === 'shoot' && !keys.shoot) shootQueued = true;
    keys[k] = true;
  }
  function keyUp(k) { keys[k] = false; }

  window.addEventListener('keydown', (e) => {
    const k = KEYMAP[e.code];
    if (k) {
      if (e.target instanceof HTMLButtonElement && state !== 'play') return; // Space/arrows on menu buttons
      e.preventDefault();
      if (state === 'title' && (k === 'jump' || k === 'shoot')) { startGame(); return; }
      if (!e.repeat) keyDown(k);
    } else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyM') toggleMute();
  });
  window.addEventListener('keyup', (e) => { const k = KEYMAP[e.code]; if (k) keyUp(k); });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  for (const b of ui.touch.querySelectorAll('.touch-btn')) {
    const k = b.dataset.key;
    const on = (e) => { e.preventDefault(); audio(); b.setPointerCapture && b.setPointerCapture(e.pointerId); b.classList.add('on'); keyDown(k); };
    const off = () => { b.classList.remove('on'); keyUp(k); };
    b.addEventListener('pointerdown', on);
    b.addEventListener('pointerup', off);
    b.addEventListener('pointercancel', off);
    b.addEventListener('lostpointercapture', off);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  ui.startBtn.addEventListener('click', startGame);
  ui.againBtn.addEventListener('click', startGame);
  ui.nextBtn.addEventListener('click', () => loadStage(stageIdx + 1));
  ui.resumeBtn.addEventListener('click', togglePause);
  ui.pauseBtn.addEventListener('click', togglePause);
  ui.muteBtn.addEventListener('click', toggleMute);
  document.addEventListener('visibilitychange', () => { if (document.hidden && (state === 'play' || state === 'dying')) togglePause(); });

  function toggleMute() { muted = !muted; store.set('hidki.muted', muted); syncMute(); if (!muted) tone(880, 0.08, 'triangle', 0.08); }
  function togglePause() {
    if (state === 'play' || state === 'dying') { pausedFrom = state; state = 'paused'; ui.pause.hidden = false; ui.resumeBtn.focus(); }
    else if (state === 'paused') { state = pausedFrom; ui.pause.hidden = true; last = performance.now(); for (const k in keys) keys[k] = false; }
  }
  ui.bestTitle.textContent = best > 0 ? `השיא שלכם: ${best}` : '';

  // ---------- HUD ----------
  const HEART = '<svg viewBox="0 0 24 22" class="CLS"><path d="M12 21s-9-5.6-9-12A5 5 0 0 1 12 6a5 5 0 0 1 9 3c0 6.4-9 12-9 12z"/></svg>';
  let hudCache = '';
  function updateHud(force) {
    const e = Math.round(p.energy);
    const prog = Math.round(clamp(p.x / L.bossX, 0, 1) * 100);
    const key = `${lives}|${e}|${score}|${prog}`;
    if (!force && key === hudCache) return;
    hudCache = key;
    let h = '';
    for (let i = 0; i < LIVES; i++) h += HEART.replace('CLS', i < lives ? 'full' : 'empty');
    ui.hearts.innerHTML = h;
    ui.hearts.setAttribute('aria-label', `נשארו ${lives} ניסיונות`);
    ui.energyFill.style.width = `${e}%`;
    energyBox.classList.toggle('low', e < 25);
    ui.score.textContent = score;
    ui.progressFill.style.width = `${prog}%`;
  }

  // ---------- Effects ----------
  function burst(x, y, n, colors, spd, life, size) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), v = rand(spd * 0.3, spd);
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - spd * 0.3, life, max: life, col: pick(colors), r: rand(size * 0.6, size * 1.3) });
    }
  }
  function floatText(x, y, txt, col) { texts.push({ x, y, txt, col, life: 0.9 }); }
  function showBanner(txt, life = 2) { banners = [{ txt, life, max: life }]; }

  // ---------- Physics helpers ----------
  const pBox = () => ({ x: p.x - PW / 2, y: p.y - PH, w: PW, h: PH });

  function groundAt(x) {
    for (const g of L.ground) if (x >= g.x1 && x <= g.x2) return g.y;
    return null;
  }

  // Moves a body {x, y(bottom), vx, vy, w} through the level; returns landing info.
  function moveBody(b, dt, oneWay) {
    const prevX = b.x, prevBottom = b.y;
    if (b.ride) { b.x += b.ride.dx; b.y += b.ride.dy; }
    b.x += b.vx * dt;
    const half = b.w / 2;
    let hitWall = 0;
    for (const g of L.ground) {
      if (b.x + half <= g.x1 || b.x - half >= g.x2 || b.y <= g.y + 2) continue;
      if (prevX + half <= g.x1 + 2) { b.x = g.x1 - half; hitWall = 1; }
      else if (prevX - half >= g.x2 - 2) { b.x = g.x2 + half; hitWall = -1; }
      else if (b.y - g.y < 24) { b.y = g.y; } // small overlap from the side: step onto it
      if (hitWall) b.vx = 0;
    }
    const startBottom = b.ride ? prevBottom + b.ride.dy : prevBottom;
    b.y += b.vy * dt;
    const wasGround = b.onGround;
    b.onGround = false; b.ride = null;
    if (b.vy >= 0) {
      for (const g of L.ground) {
        if (b.x + half - 3 <= g.x1 || b.x - half + 3 >= g.x2) continue;
        if (startBottom <= g.y + 14 && b.y >= g.y) { b.y = g.y; b.vy = 0; b.onGround = true; }
      }
      if (oneWay) {
        for (const pl of L.plats) {
          if (b.x + half - 3 <= pl.x || b.x - half + 3 >= pl.x + pl.w) continue;
          if (startBottom <= pl.y + 4 && b.y >= pl.y) { b.y = pl.y; b.vy = 0; b.onGround = true; }
        }
        for (const m of L.movers) {
          if (b.x + half - 3 <= m.x || b.x - half + 3 >= m.x + m.w) continue;
          const prevTop = m.y - m.dy;
          if (startBottom <= prevTop + 6 && b.y >= m.y) { b.y = m.y; b.vy = 0; b.onGround = true; b.ride = m; }
        }
      }
    }
    return { wasGround, hitWall };
  }

  // ---------- Enemies ----------
  function spawnEnemy(t) {
    const base = { type: t.type, x: t.x, y: t.y, vx: 0, vy: 0, onGround: true, ride: null, t: rand(0, 3), hp: 1, dead: false, face: -1 };
    switch (t.type) {
      case 'rod': return Object.assign(base, { w: 46, h: 22, vx: -(70 + stageIdx * 10) });
      case 'cocci': return Object.assign(base, { w: 34, h: 32, hopT: rand(0.4, 1.2) });
      case 'spiral': return Object.assign(base, { w: 50, h: 24, baseY: t.y - rand(90, 150), vx: -(110 + stageIdx * 10) });
      case 'spitter': return Object.assign(base, { w: 42, h: 40, hp: 2, shootT: rand(1, 2) });
    }
    return base;
  }
  const enemyBox = (e) => ({ x: e.x - e.w / 2, y: e.y - e.h, w: e.w, h: e.h });

  function updateEnemies(dt) {
    for (const t of L.enemyTpl) if (!t.spawned && t.x < camX + W + 80) { t.spawned = true; enemies.push(spawnEnemy(t)); }
    for (const e of enemies) {
      e.t += dt;
      if (e.flash) e.flash = Math.max(0, e.flash - dt);
      if (e.type === 'spiral') {
        e.x += e.vx * dt;
        e.y = e.baseY + Math.sin(e.t * 3) * 38;
        continue;
      }
      if (e.type === 'cocci') {
        if (e.onGround) {
          e.vx = 0;
          e.hopT -= dt;
          if (e.hopT <= 0) { e.vy = -620; e.vx = (p.x < e.x ? -1 : 1) * 120; e.face = Math.sign(e.vx); e.hopT = rand(0.7, 1.2); }
        }
      }
      if (e.type === 'spitter') {
        e.face = p.x < e.x ? -1 : 1;
        e.shootT -= dt;
        if (e.shootT <= 0 && e.x < camX + W && e.x > camX) {
          e.shootT = 2.4 - stageIdx * 0.15;
          const dx = p.x - e.x;
          shots.push({ x: e.x + e.face * 18, y: e.y - 28, vx: clamp(dx / 1.1, -300, 300), vy: -480, r: 8, grav: 900, life: 4 });
        }
      }
      e.vy = Math.min(MAX_FALL, e.vy + GRAV * dt);
      const res = moveBody(e, dt, true);
      if (res.hitWall && e.type === 'rod') { e.vx = -res.hitWall * Math.abs(e.vx || 70); }
      if (e.type === 'rod') e.face = Math.sign(e.vx) || -1;
    }
    enemies = enemies.filter((e) => !e.dead && e.x > camX - 200 && e.y < H + 80);
  }

  // ---------- Boss ----------
  const BOSS_SIZE = { chain: [170, 60], spiral: [140, 70], rod: [150, 64], cluster: [120, 110], king: [150, 110] };
  function spawnBoss() {
    const cfg = STAGES[stageIdx].boss;
    const [w, h] = BOSS_SIZE[cfg.kind];
    boss = {
      cfg, w, h, hp: cfg.hp, x: camX + W - 170, y: GROUND, vx: -cfg.speed, vy: 0, onGround: true, ride: null,
      t: 0, jumpT: cfg.jump || 99, shootT: 1.6, flash: 0, dead: false, deadT: 0,
    };
    if (cfg.fly) boss.y = GROUND - 110;
    showBanner(`בוס: ${cfg.name}!`, 2.4);
    sfx.boss();
  }
  const bossBox = () => ({ x: boss.x - boss.w / 2 + 8, y: boss.y - boss.h + 6, w: boss.w - 16, h: boss.h - 6 });

  function updateBoss(dt) {
    const b = boss, cfg = b.cfg;
    b.t += dt;
    b.flash = Math.max(0, b.flash - dt);
    if (b.dead) {
      b.deadT += dt;
      if (Math.random() < dt * 20) burst(b.x + rand(-b.w / 2, b.w / 2), b.y - rand(0, b.h), 6, ['#ffd34d', '#ffffff', cfg.color], 260, 0.6, 5);
      if (b.deadT > 2.4 && state === 'play') stageClear();
      return;
    }
    const left = camX + b.w / 2 + 10, right = camX + W - b.w / 2 - 10;
    if (cfg.fly) {
      b.x += b.vx * dt;
      if (b.x < left) { b.x = left; b.vx = Math.abs(b.vx); }
      if (b.x > right) { b.x = right; b.vx = -Math.abs(b.vx); }
      b.y = GROUND - 110 + Math.sin(b.t * 2) * 72; // swoops low enough to be hit from the ground
    } else {
      b.vy = Math.min(MAX_FALL, b.vy + GRAV * 0.8 * dt);
      moveBody(b, dt, false);
      if (b.x < left) { b.x = left; b.vx = Math.abs(b.vx); }
      if (b.x > right) { b.x = right; b.vx = -Math.abs(b.vx); }
      if (b.onGround) {
        b.jumpT -= dt;
        if (b.jumpT <= 0) { b.vy = -760; b.jumpT = cfg.jump * rand(0.7, 1.3); b.vx = (p.x < b.x ? -1 : 1) * cfg.speed * 1.3; }
      }
    }
    b.shootT -= dt;
    if (b.shootT <= 0) {
      b.shootT = cfg.shoot * rand(0.8, 1.2);
      for (let i = 0; i < cfg.shots; i++) {
        const dx = p.x - b.x;
        shots.push({ x: b.x - Math.sign(b.x - p.x) * b.w * 0.3, y: b.y - b.h * 0.6, vx: clamp(dx / 1.2, -340, 340) + (i - (cfg.shots - 1) / 2) * 90, vy: cfg.fly ? -120 : -560 - i * 40, r: 10, grav: 1000, life: 5, boss: true });
      }
      tone(240, 0.12, 'square', 0.05, 160);
    }
  }

  // ---------- Death, checkpoints, stage end ----------
  function die(reason) {
    if (p.dead || state !== 'play') return;
    p.dead = true; p.deadT = 0; p.vy = -720; p.vx = 0;
    lives--;
    state = 'dying';
    updateHud(true);
    const msg = { water: 'שפלאש!', spikes: 'אוי, קוצים!', enemy: 'בקטריה!', energy: 'נגמרה האנרגיה', boss: 'הבוס תפס אותך!' }[reason] || 'אופס!';
    showBanner(lives > 0 ? `${msg} נפסלת` : msg, 1.6);
    if (reason === 'water') { sfx.splash(); burst(p.x, WATER_Y, 22, [th.water, '#ffffff'], 300, 0.7, 5); p.vy = -300; }
    else sfx.die();
  }

  function afterDeath() {
    if (lives <= 0) return gameOver();
    spawnAt(lastCp);
    state = 'play';
    updateHud(true);
  }

  function stageClear() {
    bossesBeaten++;
    state = 'clear';
    if (stageIdx === STAGES.length - 1) return gameOver(true);
    ui.clearEyebrow.textContent = `שלב ${stageIdx + 1} הושלם`;
    ui.clearTitle.textContent = `ניצחת את ${STAGES[stageIdx].boss.name}!`;
    ui.cViruses.textContent = stageViruses;
    ui.cEnemies.textContent = stageEnemies;
    ui.cScore.textContent = score;
    ui.nextBtn.textContent = `לשלב ${stageIdx + 2}: ${STAGES[stageIdx + 1].name}`;
    ui.clear.hidden = false;
    ui.touch.hidden = true;
    ui.nextBtn.focus();
  }

  function gameOver(won) {
    state = 'over';
    const isRecord = score > best;
    if (isRecord) { best = score; store.set('hidki.journey.best', best); }
    ui.overEyebrow.textContent = won ? 'סוף המסע' : 'סוף המשחק';
    ui.overTitle.textContent = won ? 'ניצחת את כל 5 הבוסים!' : 'נגמרו הפסילות';
    ui.oStage.textContent = stageIdx + 1;
    ui.oBosses.textContent = bossesBeaten;
    ui.oScore.textContent = score;
    ui.bestOver.textContent = isRecord ? 'שיא חדש! כל הכבוד' : `השיא: ${best}`;
    ui.bestOver.classList.toggle('record', isRecord);
    ui.over.hidden = false;
    ui.hud.hidden = true;
    ui.touch.hidden = true;
    if (won) sfx.win();
    ui.againBtn.focus();
  }

  // ---------- Update ----------
  function update(dt) {
    for (const b of banners) b.life -= dt;
    banners = banners.filter((b) => b.life > 0);
    if (state === 'title' || state === 'paused' || state === 'over' || state === 'clear') { if (state === 'title') time = (time || 0) + dt; return; }
    time += dt;

    // moving blood cells
    placeMovers(L, time);

    if (state === 'dying') {
      p.deadT += dt;
      p.vy += GRAV * 0.7 * dt;
      p.y += p.vy * dt;
      p.deadSpin += dt * 10;
      if (p.deadT > 1.6) afterDeath();
      updateParticles(dt);
      return;
    }

    // --- Hidki ---
    const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (dir) p.facing = dir;
    if (dir) p.vx = approach(p.vx, dir * WALK, (p.onGround ? ACCEL : AIR_ACCEL) * dt);
    else p.vx = approach(p.vx, 0, (p.onGround ? FRICTION : AIR_ACCEL * 0.4) * dt);

    jumpQueued = Math.max(0, jumpQueued - dt);
    if (jumpQueued > 0 && (p.onGround || p.coyote > 0)) {
      p.vy = -JUMP_V; p.onGround = false; p.ride = null; p.coyote = 0; p.cut = false; jumpQueued = 0;
      p.sx = 0.84; p.sy = 1.16; sfx.jump();
    }
    if (!keys.jump && !p.cut && p.vy < -200) { p.vy *= JUMP_CUT; p.cut = true; }
    p.vy = Math.min(MAX_FALL, p.vy + GRAV * dt);

    const res = moveBody(p, dt, true);
    if (p.onGround && !res.wasGround && p.vy === 0) { p.sx = 1.15; p.sy = 0.87; }
    p.coyote = p.onGround ? 0.09 : Math.max(0, p.coyote - dt);
    // stay on screen: back to the left edge, and inside the boss arena
    const minX = camX + PW / 2 + 2;
    if (p.x < minX) { p.x = minX; p.vx = Math.max(0, p.vx); }
    if (arenaLocked && p.x > camX + W - PW / 2 - 2) { p.x = camX + W - PW / 2 - 2; p.vx = Math.min(0, p.vx); }
    p.sx += (1 - p.sx) * Math.min(1, dt * 10);
    p.sy += (1 - p.sy) * Math.min(1, dt * 10);
    // lobes roll with the ground (spin backwards when walking left)
    p.limb += (p.vx * dt) / 36 + (p.onGround ? 0 : dt * 2 * p.facing);
    p.invuln = Math.max(0, p.invuln - dt);

    // energy
    p.energy = Math.max(0, p.energy - ENERGY_DRAIN * dt);
    if (p.energy < 25) { p.lowBeep -= dt; if (p.lowBeep <= 0) { sfx.low(); p.lowBeep = 1.2; } }
    if (p.energy <= 0) die('energy');

    // camera: only forward
    if (!arenaLocked) {
      const target = Math.min(p.x - W * 0.38, L.arenaLeft);
      if (target > camX) camX += (target - camX) * Math.min(1, dt * 8);
      if (camX >= L.arenaLeft - 1) { camX = L.arenaLeft; arenaLocked = true; spawnBoss(); }
    }

    // nets
    netCool = Math.max(0, netCool - dt);
    if (shootQueued) {
      shootQueued = false;
      if (netCool === 0 && nets.length < MAX_NETS) {
        nets.push({ x: p.x + p.facing * 22, y: p.y - 30, vx: p.facing * NET_SPEED + p.vx * 0.3, life: NET_LIFE, r: 8, rot: 0 });
        netCool = NET_COOLDOWN; sfx.net();
      }
    }
    for (const n of nets) { n.x += n.vx * dt; n.life -= dt; n.r = Math.min(22, n.r + dt * 50); n.rot += dt * 6; }

    // movers/enemies/boss
    updateEnemies(dt);
    if (boss) updateBoss(dt);

    // enemy & boss shots
    for (const s of shots) { s.vy += s.grav * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; if (s.y > GROUND + 30) s.life = 0; }

    // checkpoints
    for (const cp of L.checkpoints) if (!cp.passed && p.x > cp.x) {
      cp.passed = true; lastCp = { x: cp.x, y: cp.y }; sfx.check();
      floatText(cp.x, cp.y - 120, 'ביקורת!', '#2f9b3c');
    }

    // virus rain in the boss arena so energy doesn't run out
    if (arenaLocked && boss && !boss.dead) {
      rainT -= dt;
      if (rainT <= 0) { rainT = 4.5; L.viruses.push({ x: camX + rand(80, W - 80), y: -20, vy: 80, stopY: GROUND - rand(50, 110), eaten: false }); }
    }
    for (const v of L.viruses) if (v.vy && !v.eaten) { v.y += v.vy * dt; if (v.y >= v.stopY) { v.y = v.stopY; v.vy = 0; } }

    collisions();
    updateParticles(dt);
    updateHud(false);
  }

  function collisions() {
    const pb = pBox();
    // eat viruses
    for (const v of L.viruses) {
      if (v.eaten || Math.abs(v.x - p.x) > 60) continue;
      if (overlap(pb, { x: v.x - 18, y: v.y - 18, w: 36, h: 36 })) {
        v.eaten = true; stageViruses++; score += 10;
        p.energy = Math.min(ENERGY_MAX, p.energy + VIRUS_FOOD);
        sfx.eat(); floatText(v.x, v.y - 18, '+10', '#2f9b3c');
        burst(v.x, v.y, 10, ['#b98bef', '#ff6fa8', '#ffffff'], 200, 0.45, 3.5);
      }
    }
    // nets vs enemies, shots, boss
    for (const n of nets) {
      const nb = { x: n.x - n.r, y: n.y - n.r, w: n.r * 2, h: n.r * 2 };
      for (const e of enemies) {
        if (e.dead || n.life <= 0 || !overlap(nb, enemyBox(e))) continue;
        n.life = 0;
        e.hp--; e.flash = 0.15;
        if (e.hp <= 0) {
          e.dead = true; stageEnemies++; score += 50; sfx.pop();
          floatText(e.x, e.y - e.h - 10, '+50', '#d9701f');
          burst(e.x, e.y - e.h / 2, 16, ['#fff6c2', '#ffd34d', '#ffffff', '#ff8a3d'], 260, 0.55, 4);
        } else tone(500, 0.08, 'square', 0.05);
      }
      for (const s of shots) if (s.life > 0 && n.life > 0 && Math.hypot(s.x - n.x, s.y - n.y) < s.r + n.r) { s.life = 0; n.life = 0; burst(s.x, s.y, 8, ['#9be36b', '#ffffff'], 160, 0.4, 3); }
      if (boss && !boss.dead && n.life > 0 && overlap(nb, bossBox())) {
        n.life = 0; boss.hp--; boss.flash = 0.18; score += 20; sfx.bossHit();
        burst(n.x, n.y, 10, ['#fff6c2', '#ffd34d'], 200, 0.4, 3.5);
        if (boss.hp <= 0) { boss.dead = true; boss.deadT = 0; score += 1000; sfx.win(); showBanner(`ניצחת את ${boss.cfg.name}!`, 2.4); shots = []; }
      }
    }
    nets = nets.filter((n) => n.life > 0);
    shots = shots.filter((s) => s.life > 0);

    if (p.invuln > 0) return checkFall();
    // hazards
    for (const s of L.spikes) if (overlap(pb, { x: s.x1 + 4, y: s.y - 18, w: s.x2 - s.x1 - 8, h: 18 })) return die('spikes');
    for (const e of enemies) if (!e.dead && overlap(pb, enemyBox(e))) return die('enemy');
    for (const s of shots) if (overlap(pb, { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 })) return die(s.boss ? 'boss' : 'enemy');
    if (boss && !boss.dead && overlap(pb, bossBox())) return die('boss');
    checkFall();
  }
  function checkFall() { if (p.y > WATER_Y + 12) die('water'); }

  function updateParticles(dt) {
    for (const q of particles) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 600 * dt; }
    particles = particles.filter((q) => q.life > 0);
    for (const t of texts) { t.life -= dt; t.y -= 50 * dt; }
    texts = texts.filter((t) => t.life > 0);
  }

  // ---------- Render: background ----------
  function drawVilli(off, baseY, amp, freq, color, alpha) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + 8; x += 8) {
      const s = Math.abs(Math.sin((x + off) * freq));
      const wobble = 0.75 + 0.25 * hash(Math.floor(((x + off) * freq) / Math.PI));
      ctx.lineTo(x, baseY - amp * Math.pow(s, 0.55) * wobble);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawBackground() {
    const g = ctx.createLinearGradient(0, 0, 0, GROUND);
    g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const span = 7 * 260;
    for (const c of cells) {
      const x = ((c.x - camX * 0.08) % span + span) % span - 120;
      ctx.globalAlpha = 0.3; ctx.fillStyle = th.cell;
      if (stageIdx === 3) { // bloodstream: drifting red cells in the background
        ctx.fillStyle = '#ffb0b0';
        ctx.beginPath(); ctx.ellipse(x, c.y, c.r * 0.6, c.r * 0.28, c.ph, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath(); ctx.ellipse(x, c.y, c.r, c.r * 0.86, c.ph, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.22;
        ctx.beginPath(); ctx.arc(x + c.r * 0.2, c.y - c.r * 0.1, c.r * 0.32, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    drawVilli(camX * 0.18, GROUND - 60, 120, 0.011, th.hillFar, 0.9);
    drawVilli(camX * 0.4 + 300, GROUND - 20, 80, 0.016, th.hill, 1);
  }

  // ---------- Render: level (world space) ----------
  function drawWater() {
    const x0 = camX - 20, x1 = camX + W + 20;
    const g = ctx.createLinearGradient(0, WATER_Y, 0, H);
    g.addColorStop(0, th.water); g.addColorStop(1, th.waterDark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0, H);
    for (let x = x0; x <= x1; x += 12) ctx.lineTo(x, WATER_Y + Math.sin(x * 0.04 + time * 3) * 3);
    ctx.lineTo(x1, H);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = x0; x <= x1; x += 12) { const yy = WATER_Y + Math.sin(x * 0.04 + time * 3) * 3; x === x0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); }
    ctx.stroke();
  }

  function drawGround() {
    for (const g of L.ground) {
      if (g.x2 < camX - 20 || g.x1 > camX + W + 20) continue;
      const w = g.x2 - g.x1;
      rr(g.x1, g.y, w, H - g.y + 30, 14);
      ctx.fillStyle = th.ground; ctx.fill();
      ctx.strokeStyle = th.groundDark; ctx.lineWidth = 3; ctx.stroke();
      rr(g.x1, g.y, w, 16, 8); ctx.fillStyle = th.groundTop; ctx.fill();
      // texture
      ctx.fillStyle = th.groundDark;
      const k0 = Math.ceil(g.x1 / 50), k1 = Math.floor(g.x2 / 50);
      for (let k = Math.max(k0, Math.floor(camX / 50)); k <= Math.min(k1, Math.ceil((camX + W) / 50)); k++) {
        const x = k * 50 + hash(k) * 20 - 10;
        if (x < g.x1 + 10 || x > g.x2 - 10) continue;
        ctx.globalAlpha = 0.6;
        ctx.beginPath(); ctx.ellipse(x, g.y + 34 + hash(k + 3) * 50, 4 + hash(k + 1) * 6, 3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawSpikes() {
    for (const s of L.spikes) {
      if (s.x2 < camX || s.x1 > camX + W) continue;
      const n = Math.max(1, Math.round((s.x2 - s.x1) / 20)), w = (s.x2 - s.x1) / n;
      ctx.fillStyle = th.spike; ctx.strokeStyle = '#7a3550'; ctx.lineWidth = 2; ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < n; i++) { const x = s.x1 + i * w; ctx.moveTo(x, s.y + 1); ctx.lineTo(x + w / 2, s.y - 24); ctx.lineTo(x + w, s.y + 1); }
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(122,53,80,0.18)';
      ctx.beginPath();
      for (let i = 0; i < n; i++) { const x = s.x1 + i * w; ctx.moveTo(x + w / 2, s.y - 24); ctx.lineTo(x + w, s.y + 1); ctx.lineTo(x + w / 2, s.y + 1); }
      ctx.fill();
    }
  }

  function drawPlats() {
    for (const pl of L.plats) {
      if (pl.x + pl.w < camX || pl.x > camX + W) continue;
      rr(pl.x, pl.y, pl.w, 18, 9); ctx.fillStyle = th.plat; ctx.fill();
      ctx.strokeStyle = th.groundDark; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = th.groundTop;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(pl.x + 18 + i * 25, pl.y + 9, 2.4, 0, Math.PI * 2); ctx.fill(); }
    }
  }

  function drawMovers() {
    for (const m of L.movers) {
      if (m.x + m.w < camX || m.x > camX + W) continue;
      const cx = m.x + m.w / 2, cy = m.y + 10;
      // red blood cell: a squashed disc with a dimple in the middle
      ctx.fillStyle = 'rgba(80,0,20,0.18)';
      ctx.beginPath(); ctx.ellipse(cx, cy + 8, m.w / 2, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e2455a'; ctx.strokeStyle = '#9c2236'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, cy, m.w / 2, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#b52a40';
      ctx.beginPath(); ctx.ellipse(cx, cy + 1, m.w / 4, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.ellipse(cx - m.w / 4, cy - 6, 12, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawCheckpoints() {
    for (const cp of L.checkpoints) {
      if (cp.x < camX - 60 || cp.x > camX + W + 60) continue;
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      rr(cp.x - 3, cp.y - 100, 6, 100, 3); ctx.fill(); ctx.stroke();
      const wave = Math.sin(time * 5) * 4;
      ctx.fillStyle = cp.passed ? '#5bcf55' : '#c9c2d6';
      ctx.beginPath(); ctx.moveTo(cp.x + 3, cp.y - 98); ctx.quadraticCurveTo(cp.x + 30, cp.y - 92 + wave, cp.x + 52, cp.y - 84 + wave); ctx.lineTo(cp.x + 3, cp.y - 66); ctx.closePath(); ctx.fill(); ctx.stroke();
      // a friendly white blood cell on the flag
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(cp.x + 20, cp.y - 84 + wave * 0.5, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(cp.x + 18, cp.y - 85 + wave * 0.5, 1.2, 0, Math.PI * 2); ctx.arc(cp.x + 23, cp.y - 85 + wave * 0.5, 1.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  // smiling virus (food)
  function drawVirus(v) {
    if (v.eaten || v.x < camX - 30 || v.x > camX + W + 30) return;
    const y = v.y + Math.sin(time * 3 + v.x) * 4, r = 13;
    ctx.save(); ctx.translate(v.x, y);
    ctx.save(); ctx.rotate(time * 1.2 + v.x);
    ctx.strokeStyle = '#6a3fb0'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); ctx.lineTo(Math.cos(a) * (r + 6), Math.sin(a) * (r + 6)); ctx.stroke();
      ctx.fillStyle = '#ff6fa8'; ctx.beginPath(); ctx.arc(Math.cos(a) * (r + 7), Math.sin(a) * (r + 7), 2.7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#8f5bd6'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6a3fb0'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-4.5, -2, 3.4, 0, Math.PI * 2); ctx.arc(4, -2, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#17302e';
    ctx.beginPath(); ctx.arc(-5.4, -1.6, 1.9, 0, Math.PI * 2); ctx.arc(3.1, -1.6, 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a1f3a';
    ctx.beginPath(); ctx.arc(-0.5, 3, 4, 0.15, Math.PI - 0.15); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // grumpy eyes shared by bacteria and bosses
  function grumpyEyes(ex, ey, s, face) {
    ctx.save(); ctx.translate(ex, ey); ctx.scale(face * s, s);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-5, 0, 4.4, 0, Math.PI * 2); ctx.arc(6, 0, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#17302e';
    ctx.beginPath(); ctx.arc(-3.6, 1, 2.3, 0, Math.PI * 2); ctx.arc(7.4, 1, 2.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#17302e'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-10, -7); ctx.lineTo(-1, -4); ctx.moveTo(11, -7); ctx.lineTo(2, -4); ctx.stroke();
    ctx.beginPath(); ctx.arc(1, 11, 4, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.restore();
  }

  function drawEnemy(e) {
    if (e.x < camX - 60 || e.x > camX + W + 60) return;
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.flash) ctx.globalAlpha = 0.5;
    const f = e.face || -1;
    switch (e.type) {
      case 'rod': { // bacillus: a capsule with wiggly tail hairs
        const wob = Math.sin(e.t * 12) * 2;
        ctx.strokeStyle = '#b5561c'; ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath(); ctx.moveTo(-f * 22, -11 + i * 5);
          for (let k = 1; k <= 5; k++) ctx.lineTo(-f * (22 + k * 4), -11 + i * 5 + Math.sin(e.t * 14 + k + i) * 3);
          ctx.stroke();
        }
        rr(-23, -22 + wob * 0.3, 46, 22, 11); ctx.fillStyle = '#ff8a3d'; ctx.fill();
        ctx.strokeStyle = '#b5561c'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; rr(-16, -19, 24, 5, 2.5); ctx.fill();
        grumpyEyes(f * 8, -12, 0.8, f);
        break;
      }
      case 'cocci': { // staphylococcus: a bunch of balls
        const balls = [[-9, -10], [8, -10], [0, -24], [-1, -2]];
        for (const [bx, by] of balls) {
          ctx.fillStyle = '#b46cff'; ctx.strokeStyle = '#7a3fc9'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(bx, by, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        grumpyEyes(f * 2, -14, 0.8, f);
        break;
      }
      case 'spiral': { // spirillum: a wavy corkscrew
        ctx.strokeStyle = '#1f8f84'; ctx.lineWidth = 11; ctx.lineCap = 'round';
        ctx.beginPath();
        for (let k = 0; k <= 12; k++) { const xx = f * (14 - k * 4.2), yy = -12 + Math.sin(k * 0.9 + e.t * 8) * 6; k ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
        ctx.stroke();
        ctx.strokeStyle = '#2bc4b4'; ctx.lineWidth = 7; ctx.stroke();
        grumpyEyes(f * 14, -14, 0.65, f);
        break;
      }
      case 'spitter': { // a blob that spits slime
        const pulse = 1 + Math.sin(e.t * 5) * 0.04;
        ctx.scale(pulse, 1 / pulse);
        ctx.fillStyle = '#5aa83a'; ctx.strokeStyle = '#33701f'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-21, 0); ctx.quadraticCurveTo(-24, -40, 0, -42); ctx.quadraticCurveTo(24, -40, 21, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#7fd05a';
        [[-10, -14], [9, -26], [12, -8]].forEach(([sx, sy]) => { ctx.beginPath(); ctx.arc(sx, sy, 3, 0, Math.PI * 2); ctx.fill(); });
        grumpyEyes(f * 3, -26, 0.8, f);
        break;
      }
    }
    ctx.restore();
  }

  function drawBoss() {
    const b = boss, cfg = b.cfg;
    if (b.dead && b.deadT > 0.8) return;
    ctx.save();
    ctx.translate(b.x, b.y);
    const face = p.x < b.x ? -1 : 1;
    if (b.dead) { ctx.globalAlpha = 1 - b.deadT / 0.8; ctx.rotate(b.deadT * 4); }
    if (b.flash > 0) ctx.globalAlpha = 0.45;
    const col = cfg.color, dark = shade(col, -0.35);
    ctx.fillStyle = col; ctx.strokeStyle = dark; ctx.lineWidth = 4;
    switch (cfg.kind) {
      case 'chain': { // streptococcus: a chain of balls that wiggles
        for (let i = 0; i < 5; i++) {
          const bx = -face * (i * 30) + face * 60, by = -30 + Math.sin(b.t * 6 + i) * 6;
          ctx.beginPath(); ctx.arc(bx, by, 26 - i * 1.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        grumpyEyes(face * 62, -36, 1.5, face);
        break;
      }
      case 'spiral': { // helicobacter: a thick corkscrew with whip tails
        ctx.lineCap = 'round';
        ctx.strokeStyle = dark; ctx.lineWidth = 34;
        ctx.beginPath();
        for (let k = 0; k <= 16; k++) { const xx = face * (60 - k * 8), yy = -36 + Math.sin(k * 0.8 + b.t * 6) * 14; k ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
        ctx.stroke();
        ctx.strokeStyle = col; ctx.lineWidth = 26; ctx.stroke();
        ctx.strokeStyle = dark; ctx.lineWidth = 3;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath(); ctx.moveTo(-face * 68, -40 + i * 6);
          for (let k = 1; k <= 8; k++) ctx.lineTo(-face * (68 + k * 6), -40 + i * 6 + Math.sin(b.t * 12 + k + i) * 5);
          ctx.stroke();
        }
        grumpyEyes(face * 58, -40, 1.3, face);
        break;
      }
      case 'rod': { // salmonella: a rod covered in flagella
        ctx.strokeStyle = dark; ctx.lineWidth = 3;
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2, sx = Math.cos(a) * 70, sy = -32 + Math.sin(a) * 30;
          ctx.beginPath(); ctx.moveTo(sx, sy);
          for (let k = 1; k <= 5; k++) ctx.lineTo(sx + Math.cos(a) * k * 6, sy + Math.sin(a) * k * 6 + Math.sin(b.t * 10 + k + i) * 4);
          ctx.stroke();
        }
        ctx.strokeStyle = dark; ctx.lineWidth = 4;
        rr(-75, -64, 150, 62, 31); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.3)'; rr(-55, -56, 70, 10, 5); ctx.fill();
        grumpyEyes(face * 40, -36, 1.5, face);
        break;
      }
      case 'cluster': { // giant staphylococcus
        const balls = [[-34, -26], [0, -22], [34, -26], [-18, -58], [18, -58], [0, -88]];
        for (const [bx, by] of balls) { ctx.beginPath(); ctx.arc(bx, by + Math.sin(b.t * 4 + bx) * 3, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
        grumpyEyes(face * 4, -52, 1.6, face);
        break;
      }
      case 'king': { // the king: a big rod with a crown
        rr(-75, -96, 150, 94, 44); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.25)'; rr(-50, -86, 60, 12, 6); ctx.fill();
        ctx.fillStyle = '#ffd34d'; ctx.strokeStyle = '#b98a00'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-34, -96); ctx.lineTo(-34, -126); ctx.lineTo(-17, -110); ctx.lineTo(0, -132); ctx.lineTo(17, -110); ctx.lineTo(34, -126); ctx.lineTo(34, -96); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ff5d73'; ctx.beginPath(); ctx.arc(0, -108, 4, 0, Math.PI * 2); ctx.fill();
        grumpyEyes(face * 24, -54, 1.7, face);
        break;
      }
    }
    ctx.restore();
  }
  function shade(hexCol, amt) {
    const n = parseInt(hexCol.slice(1), 16);
    const f = (c) => Math.round(clamp(c + (amt < 0 ? c * amt : (255 - c) * amt), 0, 255));
    return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
  }

  function drawNet(n) {
    ctx.save(); ctx.translate(n.x, n.y); ctx.rotate(n.rot);
    ctx.globalAlpha = clamp(n.life / 0.15, 0, 1);
    ctx.fillStyle = 'rgba(255,246,194,0.35)';
    ctx.beginPath(); ctx.arc(0, 0, n.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e8b200'; ctx.lineWidth = 2;
    for (const k of [1, 0.55]) {
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI * 2; const px = Math.cos(a) * n.r * k, py = Math.sin(a) * n.r * k; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.stroke();
    }
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * n.r, Math.sin(a) * n.r); }
    ctx.stroke();
    ctx.fillStyle = '#ffd34d';
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ctx.beginPath(); ctx.arc(Math.cos(a) * n.r, Math.sin(a) * n.r, 2.4, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  function drawShot(s) {
    ctx.fillStyle = s.boss ? '#c6f06a' : '#9be36b'; ctx.strokeStyle = '#4f8f2a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(s.x - s.r * 0.35, s.y - s.r * 0.35, s.r * 0.3, 0, Math.PI * 2); ctx.fill();
  }

  function drawPlayer() {
    if (p.invuln > 0 && !p.dead && Math.floor(p.invuln * 14) % 2 === 0) return;
    const ls = HidkiArt.lobes(p.limb);
    const bot = HidkiArt.bottom(ls) * S;
    ctx.save();
    ctx.translate(p.x, p.y - bot);
    if (p.dead) ctx.rotate(p.deadSpin);
    ctx.scale(S, S);
    ctx.save();
    const fo = bot / S;
    ctx.translate(0, fo); ctx.scale(p.sx, p.sy); ctx.translate(0, -fo);
    HidkiArt.body(ctx, ls);
    ctx.restore();
    HidkiArt.face(ctx, p.facing);
    ctx.restore();
  }

  // ---------- Render: frame ----------
  function render() {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (!L) { L = buildLevel(0); p = newPlayer(160, GROUND); p.invuln = 0; camX = 0; enemies = []; nets = []; shots = []; particles = []; texts = []; time = 0; }
    drawBackground();
    ctx.save();
    ctx.translate(-camX, 0);
    drawWater();
    drawGround();
    drawSpikes();
    drawPlats();
    drawMovers();
    drawCheckpoints();
    for (const v of L.viruses) drawVirus(v);
    for (const e of enemies) drawEnemy(e);
    if (boss) drawBoss();
    for (const s of shots) drawShot(s);
    for (const n of nets) drawNet(n);
    drawPlayer();
    for (const q of particles) {
      ctx.globalAlpha = clamp(q.life / q.max, 0, 1);
      ctx.fillStyle = q.col;
      ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    for (const t of texts) {
      ctx.globalAlpha = clamp(t.life / 0.9, 0, 1);
      ctx.font = `700 22px ${FONT}`;
      ctx.direction = /[\u0590-\u05FF]/.test(t.txt) ? 'rtl' : 'ltr';
      ctx.lineWidth = 5; ctx.strokeStyle = '#ffffff'; ctx.strokeText(t.txt, t.x, t.y);
      ctx.fillStyle = t.col; ctx.fillText(t.txt, t.x, t.y);
    }
    ctx.globalAlpha = 1; ctx.direction = 'ltr';
    ctx.restore();

    // boss health bar (screen space)
    if (boss && !boss.dead && state !== 'title') {
      const bw = Math.min(360, W * 0.5), bx = (W - bw) / 2, by = H - 46;
      ctx.font = `700 18px ${FONT}`; ctx.textAlign = 'center'; ctx.direction = 'rtl';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.strokeText(boss.cfg.name, W / 2, by - 8);
      ctx.fillStyle = INK; ctx.fillText(boss.cfg.name, W / 2, by - 8);
      ctx.direction = 'ltr';
      rr(bx - 3, by - 3, bw + 6, 20, 10); ctx.fillStyle = 'rgba(31,42,92,0.8)'; ctx.fill();
      rr(bx, by, Math.max(10, (bw * boss.hp) / boss.cfg.hp), 14, 7); ctx.fillStyle = '#ff5d73'; ctx.fill();
    }

    for (const b of banners) {
      const a = clamp(Math.min(b.life, b.max - b.life) * 4, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = `700 40px ${FONT}`; ctx.textAlign = 'center'; ctx.direction = 'rtl';
      const y = 150 - (1 - a) * 14;
      ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(23,48,46,0.85)'; ctx.lineJoin = 'round';
      ctx.strokeText(b.txt, W / 2, y);
      ctx.fillStyle = '#ffffff'; ctx.fillText(b.txt, W / 2, y);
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
