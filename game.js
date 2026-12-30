(() => {
'use strict';

const TILE = 32, COLS = 21, ROWS = 15;
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const GREEN_PLAYER = '#5fe88d';
const RAINBOW_COLORS = ['#ff5f5f', '#ffb84d', '#ffd166', '#6dff9c', '#5f8bff', '#c07fff'];
const DEV = location.hash === '#dev';
const DEV_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const isWall = (r, c) => r < 0 || c < 0 || r >= ROWS || c >= COLS || MAP[r][c] === '#';

const openCells = [];
for (let r = 0; r < ROWS; r++)
  for (let c = 0; c < COLS; c++)
    if (!isWall(r, c)) openCells.push([r, c]);

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

let AC = null, wakeLock = null;
function isMuted() {
  return window.TappyAudio ? window.TappyAudio.isMuted() : false;
}
function requestWakeLock() {
  if (typeof navigator === 'undefined' || !navigator.wakeLock) return;
  navigator.wakeLock.request('screen').then((l) => { wakeLock = l; }).catch(() => {});
}
function audio() {
  if (window.TappyAudio) return window.TappyAudio.getContext();
  if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
  if (AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(f0, f1, dur, type, vol, delay = 0) {
  if (isMuted()) return;
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(f0, 1), t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
}
function noise(dur, vol, freq, delay = 0) {
  if (isMuted()) return;
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = a.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f); f.connect(g); g.connect(a.destination);
  src.start(t0);
}
const dotSound = () => tone(520, 860, 0.06, 'square', 0.08);
const chompSound = () => { noise(0.08, 0.16, 1600); tone(240, 90, 0.14, 'square', 0.12); };
const fartSound = () => { noise(0.4, 0.4, 200); noise(0.3, 0.35, 800, 0.1); tone(140, 40, 0.85, 'sawtooth', 0.26); tone(320, 90, 0.1, 'square', 0.09, 0.05); };
const hurtSound = () => { tone(420, 110, 0.28, 'square', 0.16); noise(0.18, 0.22, 700, 0.06); };
const deathSound = () => { tone(320, 45, 0.9, 'sawtooth', 0.26); noise(0.7, 0.32, 350, 0.12); tone(150, 38, 1.2, 'triangle', 0.2, 0.18); };
const levelSound = () => { tone(420, 840, 0.18, 'square', 0.11); tone(840, 1260, 0.24, 'square', 0.09, 0.14); };
const rainbowSound = () => { tone(523, 523, 0.12, 'triangle', 0.12); tone(659, 659, 0.12, 'triangle', 0.12, 0.1); tone(784, 784, 0.12, 'triangle', 0.12, 0.2); tone(1046, 1046, 0.2, 'triangle', 0.14, 0.3); };
const rainbowEndSound = () => { tone(1046, 523, 0.25, 'triangle', 0.12); };

const THEMES = {
  red: {
    label: 'RED', labelClass: 'red',
    wall: '#8a2f45', wallGlow: '#ff5f5f', dot: '#ff9b9b',
    player: '#ff5f5f', glow: '#ff8a8a',
    up: 'w', down: 's', left: 'a', right: 'd',
    keyMap: { w: 'up', s: 'down', a: 'left', d: 'right' },
    keysHint: 'WASD · D-pad · swipe maze',
    flip: false
  },
  blue: {
    label: 'BLUE', labelClass: 'blue',
    wall: '#2f3d8a', wallGlow: '#5f8bff', dot: '#9bc4ff',
    player: '#5f8bff', glow: '#8ab4ff',
    up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight',
    keyMap: { arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right' },
    keysHint: 'ARROWS · D-pad · swipe maze',
    flip: true
  }
};

function createGame(cfg) {
  const container = cfg.container;
  const theme = cfg.theme;

  container.innerHTML =
    '<div class="hud">' +
      '<div class="hud-block name ' + theme.labelClass + '">' + theme.label + '</div>' +
      '<div class="hud-block">Score <b class="v-score">0</b></div>' +
      '<div class="hud-block">🥦 <b class="v-broccoli">0</b></div>' +
      '<div class="hud-block">💨 <b class="v-farts">0</b></div>' +
      '<div class="hud-block"><span class="v-hits"></span></div>' +
      '<div class="hud-block grow">' +
        '<div class="meter-label">FART METER</div>' +
        '<div class="meter-wrap"><div class="meter"></div></div>' +
      '</div>' +
      '<div class="hud-block">Lv <b class="v-level">1</b></div>' +
    '</div>' +
    '<div class="stage">' +
      '<canvas></canvas>' +
      '<div class="toast hidden"></div>' +
      '<div class="overlay hidden">' +
        '<div class="screen start-screen">' +
          '<h2>EAT BROCCOLI.<br>DON\'T DIE IN YOUR OWN GAS.</h2>' +
          '<p>Eat 3–4 florets and he farts — a cloud lingers where he stood. Touch it once → <span class="green">green</span> (one more chance). Twice → done. <b>Dodge</b> → <span class="green">🌈 rainbow</span>, invincible, then back to normal!</p>' +
          '<p class="keys">' + theme.keysHint + '</p>' +
          '<button class="btn-start">▶ START</button>' +
        '</div>' +
        '<div class="screen over-screen hidden">' +
          '<h2>💀 HE GOT FARTED ON</h2>' +
          '<p class="final-stats">Score: <b class="final-score">0</b> · 🥦 <span class="final-broccoli">0</span> · 💨 <span class="final-farts">0</span></p>' +
          '<button class="btn-again">↻ PLAY AGAIN</button>' +
        '</div>' +
        '<div class="screen pause-screen hidden"><h2>⏸ PAUSED</h2></div>' +
      '</div>' +
    '</div>' +
    '<div class="dpad">' +
      '<button class="dpad-btn up" data-key="' + theme.up + '">▲</button>' +
      '<button class="dpad-btn left" data-key="' + theme.left + '">◀</button>' +
      '<button class="dpad-btn down" data-key="' + theme.down + '">▼</button>' +
      '<button class="dpad-btn right" data-key="' + theme.right + '">▶</button>' +
    '</div>';

  const canvas = container.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = COLS * TILE; canvas.height = ROWS * TILE;

  const els = {
    score: container.querySelector('.v-score'),
    broccoli: container.querySelector('.v-broccoli'),
    farts: container.querySelector('.v-farts'),
    hits: container.querySelector('.v-hits'),
    meter: container.querySelector('.meter'),
    level: container.querySelector('.v-level'),
    toast: container.querySelector('.toast'),
    overlay: container.querySelector('.overlay'),
    startScreen: container.querySelector('.start-screen'),
    overScreen: container.querySelector('.over-screen'),
    pauseScreen: container.querySelector('.pause-screen'),
    finalScore: container.querySelector('.final-score'),
    finalBroccoli: container.querySelector('.final-broccoli'),
    finalFarts: container.querySelector('.final-farts')
  };

  const world = document.createElement('canvas');
  world.width = canvas.width; world.height = canvas.height;
  {
    const wctx = world.getContext('2d');
    wctx.fillStyle = '#140a26';
    wctx.fillRect(0, 0, world.width, world.height);
    wctx.shadowColor = theme.wallGlow;
    wctx.shadowBlur = 9;
    wctx.fillStyle = theme.wall;
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        if (!isWall(r, c)) continue;
        roundRect(wctx, c * TILE + 2, r * TILE + 2, TILE - 4, TILE - 4, 7);
        wctx.fill();
      }
  }

  const state = { running: false, paused: false, over: false, score: 0, level: 1, farts: 0, meter: 0, needed: 3, hits: 2, broccoliEaten: 0, t: 0, shake: 0, warned: false, rainbow: 0 };
  const player = { x: TILE * 1.5, y: TILE * 1.5, r: 11, faceX: 1, faceY: 0, mouth: 0, green: false, inv: 0, row: 1, col: 1, trow: 1, tcol: 1, moving: false, pending: [0, 0] };
  const BROCCOLI_COUNT = 4;
  let broccoli = [];
  const clouds = [], particles = [], popups = [];
  const dots = new Set();
  const keys = new Set();
  let current = [0, 0];
  let currentKey = null;
  const heldSince = {};
  let toastTimer = 0;
  let devAutoTimer = 0;

  function startMove(d) {
    player.faceX = d[0]; player.faceY = d[1];
    player.trow = player.row + d[1]; player.tcol = player.col + d[0];
    player.moving = true;
  }

  function setKey(k, down) {
    const dirName = theme.keyMap[k.toLowerCase()];
    const d = dirName ? DIRS[dirName] : null;
    if (down) {
      keys.add(k);
      if (d) {
        current = d;
        currentKey = k;
        player.pending = [d[0], d[1]];
        heldSince[k] = state.t;
      }
    } else {
      keys.delete(k);
      delete heldSince[k];
      if (d && d === current) {
        current = [0, 0];
        currentKey = null;
        for (const kk of keys) {
          const dn = theme.keyMap[kk.toLowerCase()];
          if (dn) { current = DIRS[dn]; currentKey = kk; break; }
        }
      }
    }
  }
  const hudCache = { score: -1, broccoli: -1, farts: -1, level: -1, meter: -1, hits: -1, rainbow: -1 };

  function setOverlay() {
    if (!state.running) {
      els.overlay.classList.remove('hidden');
      els.startScreen.classList.toggle('hidden', state.over);
      els.overScreen.classList.toggle('hidden', !state.over);
      els.pauseScreen.classList.add('hidden');
    } else if (state.paused) {
      els.overlay.classList.remove('hidden');
      els.pauseScreen.classList.remove('hidden');
      els.startScreen.classList.add('hidden');
      els.overScreen.classList.add('hidden');
    } else {
      els.overlay.classList.add('hidden');
    }
  }

  function toastMsg(msg) {
    els.toast.textContent = msg;
    els.toast.classList.remove('hidden');
    toastTimer = 2.2;
  }

  function spawnBroccoli(count) {
    for (let i = 0; i < count; i++) {
      const free = openCells.filter(([r, c]) =>
        Math.abs(r - 1) + Math.abs(c - 1) > 5 && !broccoli.some((b) => b.r === r && b.c === c));
      if (!free.length) break;
      const [r, c] = free[(Math.random() * free.length) | 0];
      broccoli.push({ r, c, bob: Math.random() * 6.28 });
    }
  }

  function resetGame() {
    keys.clear();
    current = [0, 0];
    currentKey = null;
    for (const k of Object.keys(heldSince)) delete heldSince[k];
    state.score = 0; state.level = 1; state.farts = 0; state.meter = 0;
    state.needed = 3; state.hits = 2; state.broccoliEaten = 0; state.shake = 0; state.warned = false; state.rainbow = 0;
    player.x = TILE * 1.5; player.y = TILE * 1.5;
    player.row = 1; player.col = 1; player.trow = 1; player.tcol = 1;
    player.moving = false; player.pending = [0, 0];
    player.faceX = 1; player.faceY = 0; player.green = false; player.inv = 0;
    broccoli = []; spawnBroccoli(BROCCOLI_COUNT);
    clouds.length = 0; particles.length = 0; popups.length = 0;
    dots.clear();
    for (const [r, c] of openCells) dots.add(r + ',' + c);
    dots.delete('1,1');
    updateHUD();
  }

  function startGame() {
    resetGame();
    if (DEV) state.needed = 1;
    state.running = true; state.over = false; state.paused = false;
    setOverlay();
    requestWakeLock();
    toastMsg('Eat the broccoli! Watch your back...');
  }

  function setPaused(p) {
    if (!state.running || state.over) return;
    state.paused = p;
    setOverlay();
  }

  function gameOver() {
    state.running = false; state.over = true;
    els.finalScore.textContent = state.score;
    els.finalBroccoli.textContent = state.broccoliEaten;
    els.finalFarts.textContent = state.farts;
    setOverlay();
    deathSound();
    state.shake = 1;
    for (let i = 0; i < 30; i++)
      particles.push({ x: player.x, y: player.y, vx: (Math.random() - 0.5) * 260, vy: (Math.random() - 0.8) * 260, life: 1.1, age: 0, size: 4 + Math.random() * 5, color: Math.random() < 0.5 ? theme.player : '#6dff9c', kind: 'puff' });
  }

  function updateHUD() {
    if (hudCache.score !== state.score) { hudCache.score = state.score; els.score.textContent = state.score; }
    if (hudCache.broccoli !== state.broccoliEaten) { hudCache.broccoli = state.broccoliEaten; els.broccoli.textContent = state.broccoliEaten; }
    if (hudCache.farts !== state.farts) { hudCache.farts = state.farts; els.farts.textContent = state.farts; }
    if (hudCache.level !== state.level) { hudCache.level = state.level; els.level.textContent = state.level; }
    const pct = Math.min(100, (state.meter / state.needed) * 100);
    if (hudCache.meter !== pct) {
      hudCache.meter = pct;
      els.meter.style.width = pct + '%';
      els.meter.classList.toggle('hot', pct >= 80);
    }
    if (hudCache.hits !== state.hits || hudCache.rainbow !== state.rainbow) {
      hudCache.hits = state.hits;
      hudCache.rainbow = state.rainbow;
      if (state.rainbow > 0) {
        els.hits.innerHTML = '<span class="pip" style="color:#c07fff">🌈</span>';
      } else {
        els.hits.innerHTML =
          '<span class="pip' + (state.hits >= 2 ? '' : ' off') + '" style="color:#ff7ec8">♥</span>' +
          '<span class="pip' + (state.hits >= 1 ? '' : ' off') + '" style="color:#6dff9c">♥</span>';
      }
    }
  }

  function cloudRadius(c) {
    const grow = c.age < 1.1 ? 1 - Math.pow(1 - c.age / 1.1, 3) : 1;
    return c.maxR * (0.25 + 0.75 * grow);
  }

  function eatBroccoli(bx, by) {
    state.score += 100;
    state.broccoliEaten++;
    state.meter++;
    popups.push({ x: bx, y: by - 10, text: '+100', age: 0, life: 0.9 });
    for (let i = 0; i < 8; i++)
      particles.push({ x: bx, y: by, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.8) * 160, life: 0.6, age: 0, size: 3 + Math.random() * 3, color: '#6dff9c', kind: 'spark' });
    chompSound();
    updateHUD();
  }

  function fart() {
    state.farts++;
    state.meter = 0;
    state.warned = false;
    const a = Math.atan2(player.faceY, player.faceX);
    const fx = player.x - Math.cos(a) * 24, fy = player.y - Math.sin(a) * 24;
    clouds.push({
      x: fx, y: fy,
      maxR: 54 + state.level * 6, life: 7.5 + state.level * 0.4, age: 0,
      vx: (Math.random() - 0.5) * 26, vy: (Math.random() - 0.5) * 26, alpha: 1
    });
    player.inv = Math.max(player.inv, 1.2);
    state.shake = 0.5;
    fartSound();
    toastMsg('💨 FART! Dodge your own gas!');
    for (let i = 0; i < 3; i++)
      particles.push({ x: fx, y: fy, vx: 0, vy: 0, life: 0.9, age: 0, size: 26 + i * 18, color: '#a8d45f', kind: 'ring' });
    for (let i = 0; i < 10; i++)
      particles.push({ x: fx, y: fy, vx: (Math.random() - 0.5) * 140, vy: -20 - Math.random() * 60, life: 0.8, age: 0, size: 4 + Math.random() * 5, color: '#a8d45f', kind: 'puff' });
    state.needed = 3 + (state.level - 1);
    if (state.farts % 10 === 0) {
      state.level++;
      state.needed = 3 + (state.level - 1);
      levelSound();
      toastMsg('Level ' + state.level + ' — he\'s even gassier!');
    }
    updateHUD();
  }

  function hitByCloud(c) {
    const idx = clouds.indexOf(c);
    if (idx >= 0) clouds.splice(idx, 1);
    state.shake = 0.9;
    for (let i = 0; i < 14; i++)
      particles.push({ x: player.x, y: player.y, vx: (Math.random() - 0.5) * 220, vy: (Math.random() - 0.5) * 220, life: 0.8, age: 0, size: 5 + Math.random() * 5, color: player.green ? '#6dff9c' : theme.player, kind: 'puff' });
    if (player.green) { gameOver(); return; }
    player.green = true;
    state.hits = 1;
    player.inv = 1.5;
    hurtSound();
    toastMsg('💥 Ugh! You turned GREEN — one more hit and you\'re toast!');
    updateHUD();
  }

  function onCloudDodged(c) {
    if (c.hit) return;
    if (!state.running || state.over) return;
    if (state.rainbow > 0 || player.inv > 0) return;
    if (!player.green) return;
    state.rainbow = 4;
    player.inv = 0.5;
    rainbowSound();
    toastMsg('💎 You dodged the fart! RAINBOW MODE — invincible!');
    updateHUD();
  }

  function update(dt) {
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) els.toast.classList.add('hidden');
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);

    const speed = 170 + (state.level - 1) * 4;
    const dir = keys.size ? current : [0, 0];

    if (player.moving) {
      const cx = player.tcol * TILE + TILE / 2, cy = player.trow * TILE + TILE / 2;
      const dx = cx - player.x, dy = cy - player.y;
      const d = Math.hypot(dx, dy);
      const step = speed * dt;
      if (d <= step) {
        player.x = cx; player.y = cy;
        player.col = player.tcol; player.row = player.trow;
        player.moving = false;
      } else {
        player.x += (dx / d) * step;
        player.y += (dy / d) * step;
        player.mouth += dt * 9;
      }
    }

    if (!player.moving) {
      if (player.pending[0] !== 0 || player.pending[1] !== 0) {
        const nr = player.row + player.pending[1], nc = player.col + player.pending[0];
        if (!isWall(nr, nc)) startMove(player.pending);
        player.pending = [0, 0];
      } else if ((dir[0] !== 0 || dir[1] !== 0) && currentKey && state.t - (heldSince[currentKey] || -9) > 0.4) {
        const nr = player.row + dir[1], nc = player.col + dir[0];
        if (!isWall(nr, nc)) startMove(dir);
      }
    }

    const tileR = Math.floor(player.y / TILE), tileC = Math.floor(player.x / TILE);
    const dk = tileR + ',' + tileC;
    if (dots.has(dk)) {
      dots.delete(dk);
      state.score += 10;
      dotSound();
      updateHUD();
    }

    const pcx = player.x, pcy = player.y;
    for (let i = broccoli.length - 1; i >= 0; i--) {
      const b = broccoli[i];
      const bx = b.c * TILE + TILE / 2, by = b.r * TILE + TILE / 2;
      if (Math.hypot(bx - pcx, by - pcy) < TILE * 0.62) {
        broccoli.splice(i, 1);
        eatBroccoli(bx, by);
      }
    }
    if (broccoli.length < BROCCOLI_COUNT) spawnBroccoli(BROCCOLI_COUNT - broccoli.length);

    if (!state.warned && state.meter >= state.needed * 0.67) {
      state.warned = true;
      toastMsg('⚠️ Too much broccoli... he\'s gonna fart!');
    }

    if (state.meter >= state.needed) fart();

    for (let i = clouds.length - 1; i >= 0; i--) {
      const c = clouds[i];
      c.age += dt;
      c.x += c.vx * dt; c.y += c.vy * dt;
      if (c.age >= c.life) { clouds.splice(i, 1); onCloudDodged(c); continue; }
      if (player.inv > 0 || state.rainbow > 0) continue;
      const rr = cloudRadius(c);
      if (Math.hypot(c.x - player.x, c.y - player.y) < rr + player.r - 3) {
        hitByCloud(c);
        if (state.over) return;
      }
    }

    if (player.inv > 0) player.inv -= dt;

    if (state.rainbow > 0) {
      state.rainbow -= dt;
      if (state.rainbow <= 0) {
        state.rainbow = 0;
        player.green = false;
        state.hits = 2;
        player.inv = 1;
        rainbowEndSound();
        toastMsg('🌈 Rainbow over — back to your normal color!');
        updateHUD();
      } else if (Math.random() < 0.5) {
        particles.push({ x: player.x + (Math.random() - 0.5) * 14, y: player.y + (Math.random() - 0.5) * 14, vx: (Math.random() - 0.5) * 40, vy: -14 - Math.random() * 30, life: 0.5, age: 0, size: 3, color: RAINBOW_COLORS[(Math.random() * RAINBOW_COLORS.length) | 0], kind: 'spark' });
      }
    }

    if (player.green && Math.random() < 0.3)
      particles.push({ x: player.x + (Math.random() - 0.5) * 12, y: player.y + (Math.random() - 0.5) * 12, vx: 0, vy: -12, life: 0.5, age: 0, size: 3, color: '#6dff9c', kind: 'puff' });

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.age >= p.life) particles.splice(i, 1);
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i];
      p.age += dt; p.y -= 26 * dt;
      if (p.age >= p.life) popups.splice(i, 1);
    }
  }

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, COLS * TILE, ROWS * TILE);
    if (state.shake > 0)
      ctx.translate((Math.random() - 0.5) * state.shake * 10, (Math.random() - 0.5) * state.shake * 10);
    ctx.drawImage(world, 0, 0);

    ctx.fillStyle = theme.dot;
    for (const k of dots) {
      const i = k.indexOf(',');
      const r = +k.slice(0, i), c = +k.slice(i + 1);
      ctx.beginPath();
      ctx.arc(c * TILE + TILE / 2, r * TILE + TILE / 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '26px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    for (const b of broccoli) {
      const bx = b.c * TILE + TILE / 2, by = b.r * TILE + TILE / 2 + Math.sin(state.t * 3 + b.bob) * 3;
      ctx.fillText('🥦', bx, by);
    }

    for (const c of clouds) {
      const rr = cloudRadius(c);
      let al = c.alpha;
      if (c.age > c.life - 1.5) al *= Math.max(0, (c.life - c.age) / 1.5);
      if (al <= 0.02) continue;
      ctx.save();
      ctx.globalAlpha = al;
      ctx.shadowColor = '#9fd14f';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#a8d45f';
      for (let i = 0; i < 3; i++) {
        const wob = Math.sin(state.t * 1.6 + i * 2.1) * 3;
        ctx.beginPath();
        ctx.arc(c.x + Math.cos(i * 2.09) * rr * 0.38 + wob, c.y + Math.sin(i * 2.09) * rr * 0.38 + wob, rr * (0.42 + 0.08 * i), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = al * 0.55;
      ctx.fillStyle = '#7fae3f';
      ctx.beginPath();
      ctx.arc(c.x, c.y, rr * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const blink = player.inv > 0 && Math.floor(state.t * 14) % 2 === 0;
    if (!blink) {
      ctx.save();
      ctx.shadowColor = state.rainbow > 0 ? '#ffffff' : (player.green ? '#6dff9c' : theme.glow);
      ctx.shadowBlur = 16;
      if (state.rainbow > 0) {
        const g = ctx.createLinearGradient(player.x - player.r, player.y - player.r, player.x + player.r, player.y + player.r);
        for (let i = 0; i < 6; i++)
          g.addColorStop(i / 5, RAINBOW_COLORS[i]);
        ctx.fillStyle = g;
      } else {
        ctx.fillStyle = player.green ? GREEN_PLAYER : theme.player;
      }
      const ang = Math.atan2(player.faceY, player.faceX);
      const open = 0.18 + 0.4 * Math.abs(Math.sin(player.mouth));
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.r, ang + open, ang + Math.PI * 2 - open);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    for (const p of particles) {
      const pr = 1 - p.age / p.life;
      if (p.kind === 'ring') {
        ctx.globalAlpha = pr * 0.6;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + (1 - pr) * 3), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (p.kind === 'spark') {
        ctx.globalAlpha = pr;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        ctx.globalAlpha = 1;
      } else {
        ctx.globalAlpha = pr * 0.7;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 - pr * 0.6), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    for (const p of popups) {
      const pr = 1 - p.age / p.life;
      ctx.globalAlpha = pr;
      ctx.fillStyle = '#ffe08a';
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(p.text, p.x, p.y);
      ctx.globalAlpha = 1;
    }
  }

  function step(dt) {
    state.t += dt;
    if (state.running && !state.paused && !state.over) {
      update(dt);
      if (DEV) {
        devAutoTimer -= dt;
        if (devAutoTimer <= 0) {
          devAutoTimer = 1.2 + Math.random() * 1.5;
          current = DEV_DIRS[(Math.random() * DEV_DIRS.length) | 0];
          currentKey = 'autopilot';
          keys.add('autopilot');
          player.pending = [current[0], current[1]];
          heldSince['autopilot'] = state.t;
        }
      }
    }
    draw();
  }

  container.querySelectorAll('.dpad-btn').forEach((b) => {
    const k = b.dataset.key;
    const down = (ev) => {
      ev.preventDefault();
      if (state.paused) return;
      if (!state.running || state.over) { audio(); startGame(); }
      setKey(k, true);
    };
    const up = (ev) => { setKey(k, false); ev.preventDefault(); };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointerleave', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  container.querySelector('.btn-start').addEventListener('click', () => { audio(); startGame(); });
  container.querySelector('.btn-again').addEventListener('click', () => { audio(); startGame(); });

  let swipe = null;
  const stageEl = container.querySelector('.stage');
  stageEl.addEventListener('pointerdown', (e) => {
    swipe = { lastX: e.clientX, lastY: e.clientY, dx: 0, dy: 0 };
    e.preventDefault();
  });
  stageEl.addEventListener('pointermove', (e) => {
    if (!swipe) return;
    swipe.dx += e.clientX - swipe.lastX;
    swipe.dy += e.clientY - swipe.lastY;
    swipe.lastX = e.clientX;
    swipe.lastY = e.clientY;
  });
  const endSwipe = (e) => {
    if (!swipe) return;
    const dx = swipe.dx, dy = swipe.dy;
    swipe = null;
    if (state.paused || Math.abs(dx) + Math.abs(dy) < 20) return;
    if (!state.running || state.over) { audio(); startGame(); }
    const sx = theme.flip ? -dx : dx;
    const sy = theme.flip ? -dy : dy;
    const key = Math.abs(sx) > Math.abs(sy)
      ? (sx > 0 ? theme.right : theme.left)
      : (sy > 0 ? theme.down : theme.up);
    setKey(key, true);
    setKey(key, false);
  };
  stageEl.addEventListener('pointerup', endSwipe);
  stageEl.addEventListener('pointercancel', endSwipe);

  resetGame();
  setOverlay();

  return { state, player, startGame, resetGame, step, setKey, setPaused, clouds, dots, theme, get broccoli() { return broccoli; } };
}

let activeInstance = null;

function mount(container) {
  unmount();

  const isPhonePortrait = window.innerWidth < 720 && window.innerHeight > window.innerWidth;
  let twoPlayer = !isPhonePortrait;

  container.innerHTML =
    '<div id="bp-root" class="' + (twoPlayer ? '' : 'bp-1p') + '">' +
      '<div class="bp-bar">' +
        '<div class="bp-mode-pills" role="group" aria-label="Player mode">' +
          '<button type="button" class="pill-btn bp-mode-1p' + (twoPlayer ? '' : ' active') + '">1P</button>' +
          '<button type="button" class="pill-btn bp-mode-2p' + (twoPlayer ? ' active' : '') + '">2P Split</button>' +
        '</div>' +
        '<button type="button" class="pill-btn bp-pause-btn">⏸ Pause</button>' +
      '</div>' +
      '<div id="split">' +
        '<div class="side" id="side-a"></div>' +
        '<div class="divider"></div>' +
        '<div class="side flipped" id="side-b"></div>' +
      '</div>' +
    '</div>';

  const rootEl = container.querySelector('#bp-root');
  const sideA = createGame({ container: container.querySelector('#side-a'), theme: THEMES.red });
  const sideB = createGame({ container: container.querySelector('#side-b'), theme: THEMES.blue });
  const games = [sideA, sideB];
  const btn1p = container.querySelector('.bp-mode-1p');
  const btn2p = container.querySelector('.bp-mode-2p');
  const btnPause = container.querySelector('.bp-pause-btn');

  function applyMode(is2P) {
    twoPlayer = is2P;
    rootEl.classList.toggle('bp-1p', !twoPlayer);
    btn1p.classList.toggle('active', !twoPlayer);
    btn2p.classList.toggle('active', twoPlayer);
    if (!twoPlayer) {
      sideB.setPaused(true);
    } else if (sideB.state.running && !sideB.state.over) {
      sideB.setPaused(false);
    }
  }

  btn1p.addEventListener('click', () => {
    if (window.TappyAudio) window.TappyAudio.uiTap();
    applyMode(false);
  });
  btn2p.addEventListener('click', () => {
    if (window.TappyAudio) window.TappyAudio.uiTap();
    applyMode(true);
  });

  function toggleAllPause() {
    const target = twoPlayer ? games : [sideA];
    const nextPaused = !sideA.state.paused;
    for (const g of target) g.setPaused(nextPaused);
    btnPause.textContent = nextPaused ? '▶ Resume' : '⏸ Pause';
  }

  btnPause.addEventListener('click', () => {
    if (window.TappyAudio) window.TappyAudio.uiTap();
    toggleAllPause();
  });

  const onKeyDown = (e) => {
    const k = e.key;
    if (k === 'Enter') {
      const target = twoPlayer ? games : [sideA];
      for (const g of target) if (!g.state.running || g.state.over) { audio(); g.startGame(); }
      e.preventDefault();
      return;
    }
    if (k === 'p' || k === 'P' || k === 'Escape') { toggleAllPause(); e.preventDefault(); return; }
    const target = twoPlayer ? games : [sideA];
    for (const g of target) {
      if (g.theme.keyMap[k.toLowerCase()]) {
        if (!g.state.running || g.state.over) { audio(); g.startGame(); }
        if (!g.state.paused) g.setKey(k, true);
        e.preventDefault();
        break;
      }
    }
  };
  const onKeyUp = (e) => {
    for (const g of games) if (g.theme.keyMap[e.key.toLowerCase()]) g.setKey(e.key, false);
  };
  const onBlur = () => { for (const g of games) { g.state.pending = [0, 0]; } };
  const onVisibility = () => {
    if (document.hidden) for (const g of games) g.setPaused(true);
    else if (wakeLock) requestWakeLock();
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onVisibility);

  let last = 0, lastRaf = 0, rafId = 0, devIntervalId = 0, disposed = false;
  function loop(ts) {
    if (disposed) return;
    lastRaf = performance.now();
    const dt = Math.min((ts - last) / 1000, 0.05) || 0.016;
    last = ts;
    sideA.step(dt);
    if (twoPlayer) sideB.step(dt);
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);
  if (DEV) devIntervalId = setInterval(() => { if (!disposed && performance.now() - lastRaf > 400) loop(performance.now()); }, 60);

  window.__FM = { a: sideA, b: sideB };

  activeInstance = {
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (devIntervalId) clearInterval(devIntervalId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      container.innerHTML = '';
      if (window.__FM && window.__FM.a === sideA) delete window.__FM;
    }
  };
}

function unmount() {
  if (activeInstance) {
    activeInstance.dispose();
    activeInstance = null;
  }
}

window.BroccoliPac = { mount, unmount };
})();
