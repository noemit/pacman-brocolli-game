(() => {
  'use strict';

  window.TappyGames = window.TappyGames || {};
  let cleanup = null;

  const REWARDS = ['💎', '🌸', '🍓', '🦋', '🌟', '🧁', '🥦'];

  function mount(container) {
    unmount();
    const Audio = window.TappyAudio;

    let mode = 'ice'; // 'ice' | 'wax'
    let W = 320, H = 400, dpr = 1;
    let rafId = 0;
    let tiles = [];
    let shards = [];
    let cracks = [];
    let totalTiles = 1;
    let brokenTiles = 0;
    let rewardEmoji = REWARDS[0];
    let dragging = false;

    container.innerHTML =
      '<div class="mini-wrap cracker-game">' +
        '<div class="mini-toolbar">' +
          '<div class="pill-group" role="tablist">' +
            '<button type="button" class="pill-btn active" data-mode="ice">❄️ Frosted Ice</button>' +
            '<button type="button" class="pill-btn" data-mode="wax">🕯️ Pastel Wax</button>' +
          '</div>' +
          '<div class="mini-stats">' +
            '<span class="stat-pill" id="cr-pct">Cleared: <b>0%</b></span>' +
            '<button type="button" class="action-btn" id="cr-pour">↻ Pour Fresh</button>' +
          '</div>' +
        '</div>' +
        '<div class="canvas-stage cracker-stage" id="cr-stage">' +
          '<div class="cracker-under">' +
            '<div class="cracker-gem" id="cr-gem">💎</div>' +
            '<div class="cracker-sub">Tap or drag to shatter</div>' +
          '</div>' +
          '<canvas id="cr-canvas"></canvas>' +
        '</div>' +
      '</div>';

    const stage = container.querySelector('#cr-stage');
    const canvas = container.querySelector('#cr-canvas');
    const ctx = canvas.getContext('2d');
    const pctEl = container.querySelector('#cr-pct b');
    const gemEl = container.querySelector('#cr-gem');
    const pourBtn = container.querySelector('#cr-pour');
    const modeBtns = container.querySelectorAll('[data-mode]');

    function buildSheet() {
      shards = [];
      cracks = [];
      tiles = [];
      brokenTiles = 0;
      rewardEmoji = REWARDS[Math.floor(Math.random() * REWARDS.length)];
      gemEl.textContent = rewardEmoji;

      const cell = Math.max(32, Math.min(44, Math.floor(Math.min(W, H) / 8)));
      const cols = Math.ceil(W / cell);
      const rows = Math.ceil(H / cell);
      totalTiles = cols * rows;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          tiles.push({
            x: c * cell,
            y: r * cell,
            w: cell + 1,
            h: cell + 1,
            hp: 2,
            tint: (Math.random() - 0.5) * 14
          });
        }
      }
      pctEl.textContent = '0%';
    }

    function resize() {
      const rect = stage.getBoundingClientRect();
      W = Math.max(200, Math.floor(rect.width));
      H = Math.max(200, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (tiles.length === 0) buildSheet();
    }

    function spawnCrackLines(x, y) {
      const branches = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < branches; i++) {
        const a = Math.random() * Math.PI * 2;
        const len = 16 + Math.random() * 28;
        cracks.push({ x1: x, y1: y, x2: x + Math.cos(a) * len, y2: y + Math.sin(a) * len, life: 1 });
      }
      if (cracks.length > 90) cracks.splice(0, cracks.length - 90);
    }

    function spawnShards(x, y, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 40 + Math.random() * 140;
        shards.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 40,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 9,
          size: 6 + Math.random() * 10,
          alpha: 1
        });
      }
    }

    function hitAt(x, y) {
      const radius = 34;
      let hitAny = false;
      for (const t of tiles) {
        if (t.hp <= 0) continue;
        const cx = t.x + t.w / 2;
        const cy = t.y + t.h / 2;
        const d = Math.hypot(cx - x, cy - y);
        if (d < radius) {
          t.hp--;
          hitAny = true;
          if (t.hp <= 0) {
            brokenTiles++;
            spawnShards(cx, cy, 4);
          }
        }
      }
      if (hitAny) {
        spawnCrackLines(x, y);
        Audio.crackle(mode, 1);
        const pct = Math.min(100, Math.round((brokenTiles / totalTiles) * 100));
        pctEl.textContent = pct + '%';
        if (pct >= 92 && brokenTiles === totalTiles) {
          Audio.chime(2);
        }
      }
    }

    function localPos(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    const onPointerDown = (e) => {
      e.preventDefault();
      dragging = true;
      const p = localPos(e);
      hitAt(p.x, p.y);
    };
    const onPointerMove = (e) => {
      if (!dragging) return;
      const p = localPos(e);
      hitAt(p.x, p.y);
    };
    const onPointerEnd = () => { dragging = false; };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerEnd);
    canvas.addEventListener('pointercancel', onPointerEnd);

    modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.uiTap();
        mode = btn.dataset.mode;
        modeBtns.forEach((b) => b.classList.toggle('active', b === btn));
        buildSheet();
      });
    });

    pourBtn.addEventListener('click', () => {
      Audio.chime(0);
      buildSheet();
    });

    const ro = new ResizeObserver(resize);
    ro.observe(stage);
    resize();

    let lastTs = performance.now();
    function loop(ts) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000) || 0.016;
      lastTs = ts;

      ctx.clearRect(0, 0, W, H);

      // Draw intact / cracked tiles
      for (const t of tiles) {
        if (t.hp <= 0) continue;
        if (mode === 'ice') {
          const base = t.hp === 2 ? 'rgba(175, 234, 255, 0.86)' : 'rgba(215, 247, 255, 0.65)';
          ctx.fillStyle = base;
          ctx.fillRect(t.x, t.y, t.w, t.h);
          ctx.strokeStyle = t.hp === 2 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.55)';
          ctx.lineWidth = t.hp === 2 ? 0.6 : 1.3;
          ctx.strokeRect(t.x + 0.5, t.y + 0.5, t.w - 1, t.h - 1);
        } else {
          const base = t.hp === 2 ? 'rgba(255, 166, 206, 0.92)' : 'rgba(255, 203, 227, 0.78)';
          ctx.fillStyle = base;
          ctx.fillRect(t.x, t.y, t.w, t.h);
          ctx.strokeStyle = t.hp === 2 ? 'rgba(255,255,255,0.16)' : 'rgba(140, 42, 84, 0.42)';
          ctx.lineWidth = t.hp === 2 ? 0.6 : 1.4;
          ctx.strokeRect(t.x + 0.5, t.y + 0.5, t.w - 1, t.h - 1);
        }
      }

      // Draw crack lines
      ctx.strokeStyle = mode === 'ice' ? 'rgba(255, 255, 255, 0.85)' : 'rgba(130, 35, 75, 0.55)';
      ctx.lineWidth = 1.4;
      for (let i = cracks.length - 1; i >= 0; i--) {
        const c = cracks[i];
        c.life -= dt * 0.45;
        if (c.life <= 0) { cracks.splice(i, 1); continue; }
        ctx.globalAlpha = Math.min(1, c.life);
        ctx.beginPath();
        ctx.moveTo(c.x1, c.y1);
        ctx.lineTo(c.x2, c.y2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Flying shards
      for (let i = shards.length - 1; i >= 0; i--) {
        const s = shards[i];
        s.vy += 420 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.vrot * dt;
        s.alpha -= dt * 1.3;
        if (s.alpha <= 0 || s.y > H + 30) {
          shards.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = s.alpha;
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.fillStyle = mode === 'ice' ? '#d9f6ff' : '#ffb8d8';
        ctx.beginPath();
        ctx.moveTo(-s.size * 0.5, -s.size * 0.4);
        ctx.lineTo(s.size * 0.6, -s.size * 0.2);
        ctx.lineTo(0, s.size * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);

    cleanup = () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerEnd);
      canvas.removeEventListener('pointercancel', onPointerEnd);
      container.innerHTML = '';
    };
  }

  function unmount() {
    if (cleanup) {
      cleanup();
      cleanup = null;
    }
  }

  window.TappyGames['cracker'] = {
    id: 'cracker',
    title: 'Ice & Wax',
    subtitle: 'Crack & Shatter Sheets',
    icon: '🧊',
    accent: '#94e4ff',
    tag: 'ASMR',
    mount,
    unmount
  };
})();
