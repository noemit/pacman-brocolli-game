(() => {
  'use strict';

  window.TappyGames = window.TappyGames || {};
  let cleanup = null;

  function mount(container) {
    unmount();
    const Audio = window.TappyAudio;

    container.innerHTML =
      '<div class="mini-wrap bath-game">' +
        '<div class="mini-toolbar">' +
          '<span class="stat-pill" id="bb-popped">Popped: <b>0</b></span>' +
          '<div class="mini-stats">' +
            '<span class="mini-hint">Rub for foam · Tap bubbles</span>' +
            '<button type="button" class="action-btn" id="bb-rinse">🚿 Rinse</button>' +
          '</div>' +
        '</div>' +
        '<div class="canvas-stage bath-stage" id="bb-stage">' +
          '<canvas id="bb-canvas"></canvas>' +
        '</div>' +
      '</div>';

    const stage = container.querySelector('#bb-stage');
    const canvas = container.querySelector('#bb-canvas');
    const ctx = canvas.getContext('2d');
    const poppedEl = container.querySelector('#bb-popped b');
    const rinseBtn = container.querySelector('#bb-rinse');

    let W = 320, H = 400, dpr = 1;
    let rafId = 0;
    let popped = 0;
    let scrubbing = false;
    let duck = { x: 160, y: 200, vx: 18, vy: 10, phase: 0 };
    const foams = [];
    const floaters = [];

    function resize() {
      const rect = stage.getBoundingClientRect();
      W = Math.max(200, Math.floor(rect.width));
      H = Math.max(200, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      duck.x = W * 0.5;
      duck.y = H * 0.55;
      if (floaters.length === 0) {
        for (let i = 0; i < 10; i++) spawnFloater(Math.random() * W, Math.random() * H);
      }
    }

    function spawnFloater(x, y) {
      if (floaters.length > 26) floaters.shift();
      floaters.push({
        x, y,
        r: 16 + Math.random() * 18,
        vx: (Math.random() - 0.5) * 20,
        vy: -14 - Math.random() * 18,
        hue: Math.floor(Math.random() * 360)
      });
    }

    function spawnFoam(x, y) {
      for (let i = 0; i < 3; i++) {
        if (foams.length > 140) foams.shift();
        foams.push({
          x: x + (Math.random() - 0.5) * 28,
          y: y + (Math.random() - 0.5) * 28,
          r: 8 + Math.random() * 12,
          alpha: 0.85
        });
      }
      if (Math.random() < 0.25) spawnFloater(x, y);
    }

    function localPos(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    const onDown = (e) => {
      e.preventDefault();
      const p = localPos(e);
      scrubbing = true;
      for (let i = floaters.length - 1; i >= 0; i--) {
        const b = floaters[i];
        if (Math.hypot(b.x - p.x, b.y - p.y) <= b.r + 10) {
          floaters.splice(i, 1);
          popped++;
          poppedEl.textContent = String(popped);
          Audio.pop('wrap', 1);
          return;
        }
      }
      if (Math.hypot(p.x - duck.x, p.y - duck.y) < 34) {
        Audio.giggle();
        duck.vx = (Math.random() - 0.5) * 80;
        duck.vy = -45;
      } else {
        spawnFoam(p.x, p.y);
      }
    };

    const onMove = (e) => {
      if (!scrubbing) return;
      const p = localPos(e);
      spawnFoam(p.x, p.y);
    };
    const onUp = () => { scrubbing = false; };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    rinseBtn.addEventListener('click', () => {
      foams.length = 0;
      Audio.waterDrop(2);
    });

    const ro = new ResizeObserver(resize);
    ro.observe(stage);
    resize();

    let lastTs = performance.now();
    function loop(ts) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000) || 0.016;
      lastTs = ts;

      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#dff5ff');
      grad.addColorStop(1, '#a9e2ff');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Foam puffs
      for (const f of foams) {
        ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cute Rubber Duck
      duck.phase += dt * 3;
      duck.x += duck.vx * dt;
      duck.y += duck.vy * dt + Math.sin(duck.phase) * 0.25;
      duck.vx *= 0.992;
      duck.vy *= 0.992;
      if (duck.x < 34) { duck.x = 34; duck.vx = Math.abs(duck.vx) + 12; }
      if (duck.x > W - 34) { duck.x = W - 34; duck.vx = -Math.abs(duck.vx) - 12; }
      if (duck.y < 40) { duck.y = 40; duck.vy = Math.abs(duck.vy) + 10; }
      if (duck.y > H - 40) { duck.y = H - 40; duck.vy = -Math.abs(duck.vy) - 10; }

      ctx.save();
      ctx.translate(duck.x, duck.y);
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(0, 6, 24, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(10, -10, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.ellipse(24, -8, 8, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2b2d42';
      ctx.beginPath();
      ctx.arc(15, -13, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Floating iridescent bubbles
      for (const b of floaters) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y < -b.r) b.y = H + b.r;
        if (b.x < b.r || b.x > W - b.r) b.vx *= -1;

        ctx.strokeStyle = `hsla(${b.hue}, 85%, 70%, 0.8)`;
        ctx.fillStyle = `hsla(${b.hue}, 90%, 92%, 0.25)`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.beginPath();
        ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.22, 0, Math.PI * 2);
        ctx.fill();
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

  window.TappyGames['bubble-bath'] = {
    id: 'bubble-bath',
    title: 'Bubble Bath',
    subtitle: 'Soap Foam & Rubber Duck',
    icon: '🦆',
    accent: '#7dd3fc',
    tag: 'Cozy',
    mount,
    unmount
  };
})();
