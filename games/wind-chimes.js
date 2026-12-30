(() => {
  'use strict';

  window.TappyGames = window.TappyGames || {};
  let cleanup = null;

  const CHIME_COLORS = ['#fda4af', '#fdba74', '#fde047', '#86efac', '#7dd3fc', '#c4b5fd', '#f9a8d4'];

  function mount(container) {
    unmount();
    const Audio = window.TappyAudio;

    container.innerHTML =
      '<div class="mini-wrap chimes-game">' +
        '<div class="mini-toolbar">' +
          '<span class="mini-hint">Swipe across chimes or tap Breeze</span>' +
          '<button type="button" class="action-btn" id="wc-breeze">💨 Breeze</button>' +
        '</div>' +
        '<div class="canvas-stage chimes-stage" id="wc-stage">' +
          '<canvas id="wc-canvas"></canvas>' +
        '</div>' +
      '</div>';

    const stage = container.querySelector('#wc-stage');
    const canvas = container.querySelector('#wc-canvas');
    const ctx = canvas.getContext('2d');
    const breezeBtn = container.querySelector('#wc-breeze');

    let W = 320, H = 400, dpr = 1;
    let rafId = 0;
    let dragging = false;
    let lastHitIdx = -1;

    const chimes = CHIME_COLORS.map((color, i) => ({
      idx: i,
      color,
      lenFrac: 0.38 + (6 - i) * 0.048,
      angle: 0,
      vel: 0,
      glow: 0
    }));

    function resize() {
      const rect = stage.getBoundingClientRect();
      W = Math.max(200, Math.floor(rect.width));
      H = Math.max(200, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function strike(chime, pushVel) {
      chime.vel += pushVel;
      chime.glow = 1;
      Audio.windChime(chime.idx);
    }

    function hitTest(x, y, vx = 3) {
      const barY = 44;
      const span = Math.min(W - 48, 360);
      const startX = (W - span) / 2;
      const step = span / (chimes.length - 1);

      for (const c of chimes) {
        const cx = startX + c.idx * step;
        const len = H * c.lenFrac;
        if (Math.abs(x - cx) < 22 && y >= barY && y <= barY + len + 20) {
          if (lastHitIdx !== c.idx) {
            lastHitIdx = c.idx;
            strike(c, vx);
          }
          return;
        }
      }
      lastHitIdx = -1;
    }

    function localPos(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    const onDown = (e) => {
      e.preventDefault();
      dragging = true;
      lastHitIdx = -1;
      const p = localPos(e);
      hitTest(p.x, p.y, 2.5);
    };
    const onMove = (e) => {
      if (!dragging) return;
      const p = localPos(e);
      hitTest(p.x, p.y, (Math.random() < 0.5 ? -1 : 1) * 2.8);
    };
    const onUp = () => { dragging = false; lastHitIdx = -1; };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    breezeBtn.addEventListener('click', () => {
      chimes.forEach((c, i) => {
        setTimeout(() => {
          if (!canvas.isConnected) return;
          strike(c, 2.8 + Math.random() * 1.5);
        }, i * 95);
      });
    });

    const ro = new ResizeObserver(resize);
    ro.observe(stage);
    resize();

    let lastTs = performance.now();
    function loop(ts) {
      const dt = Math.min(0.033, (ts - lastTs) / 1000) || 0.016;
      lastTs = ts;

      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#eef7ff');
      grad.addColorStop(1, '#fdf2ff');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      const barY = 44;
      const span = Math.min(W - 48, 360);
      const startX = (W - span) / 2;
      const step = span / (chimes.length - 1);

      // Top wooden bar
      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(startX - 24, barY - 12, span + 48, 16, 8);
      ctx.fill();
      ctx.stroke();

      for (const c of chimes) {
        const accel = -16 * c.angle;
        c.vel = (c.vel + accel * dt) * 0.985;
        c.angle += c.vel * dt;
        c.glow = Math.max(0, c.glow - dt * 1.8);

        const cx = startX + c.idx * step;
        const len = H * c.lenFrac;

        ctx.save();
        ctx.translate(cx, barY + 4);
        ctx.rotate(c.angle);

        // String
        ctx.strokeStyle = '#9ca3af';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 22);
        ctx.stroke();

        // Tube
        if (c.glow > 0) {
          ctx.shadowColor = c.color;
          ctx.shadowBlur = 18 * c.glow;
        }
        ctx.fillStyle = c.color;
        ctx.strokeStyle = 'rgba(0,0,0,0.12)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-11, 22, 22, len, 11);
        ctx.fill();
        ctx.stroke();

        // Shine
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(-5, 28, 4, len - 14);
        ctx.restore();
      }

      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);

    cleanup = () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      container.innerHTML = '';
    };
  }

  function unmount() {
    if (cleanup) { cleanup(); cleanup = null; }
  }

  window.TappyGames['wind-chimes'] = {
    id: 'wind-chimes',
    title: 'Wind Chimes',
    subtitle: 'Swinging Crystal Melodies',
    icon: '🔔',
    accent: '#c4b5fd',
    tag: 'Music',
    mount,
    unmount
  };
})();
