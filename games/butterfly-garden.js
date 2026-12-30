(() => {
  'use strict';

  window.TappyGames = window.TappyGames || {};
  let cleanup = null;

  const FLOWER_COLORS = ['#ff7eb6', '#ffd166', '#c084fc', '#fb7185', '#60a5fa'];
  const BUTTERFLY_COLORS = ['#ff8ec6', '#fbbf24', '#38bdf8', '#c084fc'];

  function mount(container) {
    unmount();
    const Audio = window.TappyAudio;

    container.innerHTML =
      '<div class="mini-wrap garden-game">' +
        '<div class="mini-toolbar">' +
          '<span class="stat-pill" id="bg-blooms">Blooms: <b>0</b></span>' +
          '<div class="mini-stats">' +
            '<span class="mini-hint">Tap soil to plant · Tap butterflies!</span>' +
            '<button type="button" class="action-btn" id="bg-water">🚿 Water</button>' +
          '</div>' +
        '</div>' +
        '<div class="canvas-stage garden-stage" id="bg-stage">' +
          '<canvas id="bg-canvas"></canvas>' +
        '</div>' +
      '</div>';

    const stage = container.querySelector('#bg-stage');
    const canvas = container.querySelector('#bg-canvas');
    const ctx = canvas.getContext('2d');
    const bloomsEl = container.querySelector('#bg-blooms b');
    const waterBtn = container.querySelector('#bg-water');

    let W = 320, H = 400, dpr = 1;
    let rafId = 0;
    let blooms = 0;
    const plants = [];
    const butterflies = [];
    const sparkles = [];

    function initEntities() {
      butterflies.length = 0;
      for (let i = 0; i < 4; i++) {
        butterflies.push({
          x: 50 + Math.random() * (W - 100),
          y: 50 + Math.random() * (H * 0.55),
          vx: (Math.random() - 0.5) * 35,
          vy: (Math.random() - 0.5) * 20,
          phase: Math.random() * Math.PI * 2,
          color: BUTTERFLY_COLORS[i % BUTTERFLY_COLORS.length],
          spin: 0
        });
      }
    }

    function resize() {
      const rect = stage.getBoundingClientRect();
      W = Math.max(200, Math.floor(rect.width));
      H = Math.max(200, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (butterflies.length === 0) initEntities();
    }

    function spawnSparkle(x, y) {
      for (let i = 0; i < 5; i++) {
        sparkles.push({
          x, y,
          vx: (Math.random() - 0.5) * 60,
          vy: -20 - Math.random() * 40,
          life: 1
        });
      }
    }

    function localPos(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    const onDown = (e) => {
      e.preventDefault();
      const p = localPos(e);

      for (const b of butterflies) {
        if (Math.hypot(b.x - p.x, b.y - p.y) < 32) {
          b.spin = 1;
          b.vy = -38;
          b.vx = (Math.random() - 0.5) * 70;
          spawnSparkle(b.x, b.y);
          Audio.windChime(Math.floor(Math.random() * 6));
          return;
        }
      }

      // Check existing sprout
      for (const pl of plants) {
        if (Math.hypot(pl.x - p.x, pl.y - p.y) < 28 && pl.stage < 2) {
          pl.stage++;
          if (pl.stage === 2) {
            blooms++;
            bloomsEl.textContent = String(blooms);
            spawnSparkle(pl.x, pl.y - pl.height);
            Audio.chime(blooms);
          } else {
            Audio.pop('silicone', 1.1);
          }
          return;
        }
      }

      const groundY = Math.max(H * 0.58, Math.min(H - 22, p.y));
      if (plants.length > 24) plants.shift();
      plants.push({
        x: p.x,
        y: groundY,
        stage: 0, // 0=seed, 1=sprout, 2=flower
        height: 36 + Math.random() * 28,
        color: FLOWER_COLORS[Math.floor(Math.random() * FLOWER_COLORS.length)]
      });
      Audio.woodClack(1.1);
    };

    canvas.addEventListener('pointerdown', onDown);

    waterBtn.addEventListener('click', () => {
      let grew = false;
      for (const pl of plants) {
        if (pl.stage < 2) {
          pl.stage++;
          grew = true;
          if (pl.stage === 2) {
            blooms++;
            spawnSparkle(pl.x, pl.y - pl.height);
          }
        }
      }
      bloomsEl.textContent = String(blooms);
      if (grew) Audio.chime(2);
      else Audio.waterDrop(1);
    });

    const ro = new ResizeObserver(resize);
    ro.observe(stage);
    resize();

    let lastTs = performance.now();
    function loop(ts) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000) || 0.016;
      lastTs = ts;

      // Sky & meadow
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#bae6fd');
      sky.addColorStop(0.56, '#e0f2fe');
      sky.addColorStop(0.57, '#86efac');
      sky.addColorStop(1, '#4ade80');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Plants
      for (const pl of plants) {
        if (pl.stage === 0) {
          ctx.fillStyle = '#78350f';
          ctx.beginPath();
          ctx.ellipse(pl.x, pl.y, 5, 3.5, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const stemH = pl.stage === 1 ? pl.height * 0.45 : pl.height;
          ctx.strokeStyle = '#15803d';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(pl.x, pl.y);
          ctx.lineTo(pl.x, pl.y - stemH);
          ctx.stroke();

          if (pl.stage === 1) {
            ctx.fillStyle = '#22c55e';
            ctx.beginPath();
            ctx.ellipse(pl.x - 6, pl.y - stemH * 0.6, 6, 3, -0.4, 0, Math.PI * 2);
            ctx.ellipse(pl.x + 6, pl.y - stemH * 0.6, 6, 3, 0.4, 0, Math.PI * 2);
            ctx.fill();
          } else {
            const fx = pl.x, fy = pl.y - stemH;
            for (let i = 0; i < 5; i++) {
              const a = (i * Math.PI * 2) / 5;
              ctx.fillStyle = pl.color;
              ctx.beginPath();
              ctx.arc(fx + Math.cos(a) * 8, fy + Math.sin(a) * 8, 6.5, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.arc(fx, fy, 5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Butterflies
      for (const b of butterflies) {
        b.phase += dt * 9;
        b.x += b.vx * dt;
        b.y += b.vy * dt + Math.sin(b.phase * 0.35) * 0.4;
        if (b.spin > 0) b.spin = Math.max(0, b.spin - dt * 2);
        if (b.x < 24) { b.x = 24; b.vx = Math.abs(b.vx) + 18; }
        if (b.x > W - 24) { b.x = W - 24; b.vx = -Math.abs(b.vx) - 18; }
        if (b.y < 24) { b.y = 24; b.vy = Math.abs(b.vy) + 12; }
        if (b.y > H * 0.72) { b.y = H * 0.72; b.vy = -Math.abs(b.vy) - 12; }

        const wing = 0.5 + Math.abs(Math.sin(b.phase)) * 0.5;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.spin * Math.PI * 2);
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.ellipse(-7 * wing, -4, 9 * wing, 7, -0.3, 0, Math.PI * 2);
        ctx.ellipse(7 * wing, -4, 9 * wing, 7, 0.3, 0, Math.PI * 2);
        ctx.ellipse(-5 * wing, 5, 6 * wing, 5, 0.3, 0, Math.PI * 2);
        ctx.ellipse(5 * wing, 5, 6 * wing, 5, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2b2d42';
        ctx.fillRect(-1.5, -8, 3, 16);
        ctx.restore();
      }

      // Sparkles
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const s = sparkles[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt * 1.4;
        if (s.life <= 0) { sparkles.splice(i, 1); continue; }
        ctx.fillStyle = `rgba(255, 230, 100, ${s.life})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);

    cleanup = () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      container.innerHTML = '';
    };
  }

  function unmount() {
    if (cleanup) { cleanup(); cleanup = null; }
  }

  window.TappyGames['butterfly-garden'] = {
    id: 'butterfly-garden',
    title: 'Butterfly Garden',
    subtitle: 'Plant Flowers & Catch Sparkles',
    icon: '🦋',
    accent: '#4ade80',
    tag: 'Nature',
    mount,
    unmount
  };
})();
