(() => {
  'use strict';

  window.TappyGames = window.TappyGames || {};
  let cleanup = null;

  const BALLOON_COLORS = ['#ff7eb6', '#ffd166', '#4ade80', '#38bdf8', '#c084fc', '#fb923c'];

  function mount(container) {
    unmount();
    const Audio = window.TappyAudio;

    container.innerHTML =
      '<div class="mini-wrap pump-game">' +
        '<div class="mini-toolbar">' +
          '<span class="stat-pill" id="bp-pop-cnt">Popped: <b>0</b></span>' +
          '<button type="button" class="action-btn" id="bp-pump-btn">🎈 Hold to Pump</button>' +
        '</div>' +
        '<div class="canvas-stage pump-stage" id="bp-pump-stage">' +
          '<canvas id="bp-pump-canvas"></canvas>' +
        '</div>' +
      '</div>';

    const stage = container.querySelector('#bp-pump-stage');
    const canvas = container.querySelector('#bp-pump-canvas');
    const ctx = canvas.getContext('2d');
    const poppedEl = container.querySelector('#bp-pop-cnt b');
    const pumpBtn = container.querySelector('#bp-pump-btn');

    let W = 320, H = 400, dpr = 1;
    let rafId = 0;
    let popped = 0;
    let pumping = false;
    let activeBalloon = null;
    const balloons = [];

    function resize() {
      const rect = stage.getBoundingClientRect();
      W = Math.max(200, Math.floor(rect.width));
      H = Math.max(200, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function startPump() {
      pumping = true;
      if (!activeBalloon) {
        activeBalloon = {
          x: W * 0.5,
          y: H - 36,
          r: 14,
          vx: 0,
          vy: 0,
          color: BALLOON_COLORS[Math.floor(Math.random() * BALLOON_COLORS.length)]
        };
      }
      Audio.inflate(activeBalloon.r / 55);
    }

    function releasePump() {
      if (!pumping) return;
      pumping = false;
      if (activeBalloon) {
        activeBalloon.vy = -65 - Math.random() * 35;
        activeBalloon.vx = (Math.random() - 0.5) * 40;
        balloons.push(activeBalloon);
        if (balloons.length > 22) balloons.shift();
        activeBalloon = null;
      }
    }

    pumpBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); startPump(); });
    pumpBtn.addEventListener('pointerup', releasePump);
    pumpBtn.addEventListener('pointercancel', releasePump);
    pumpBtn.addEventListener('pointerleave', releasePump);

    const onDown = (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      for (let i = balloons.length - 1; i >= 0; i--) {
        const b = balloons[i];
        if (Math.hypot(b.x - px, b.y - py) <= b.r + 10) {
          balloons.splice(i, 1);
          popped++;
          poppedEl.textContent = String(popped);
          Audio.pop('wrap', 1.05);
          return;
        }
      }
      startPump();
    };
    const onUp = () => releasePump();

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    const ro = new ResizeObserver(resize);
    ro.observe(stage);
    resize();

    let lastTs = performance.now();
    function loop(ts) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000) || 0.016;
      lastTs = ts;

      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#e0f2fe');
      grad.addColorStop(1, '#fff8f0');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      if (pumping && activeBalloon) {
        activeBalloon.r += 34 * dt;
        activeBalloon.y = H - 24 - activeBalloon.r;
        if (Math.random() < 0.14) Audio.inflate(activeBalloon.r / 55);
        if (activeBalloon.r > 56) {
          // Popped from over-inflation!
          activeBalloon = null;
          pumping = false;
          popped++;
          poppedEl.textContent = String(popped);
          Audio.pop('wrap', 1.15);
        }
      }

      const drawBalloon = (b) => {
        ctx.strokeStyle = '#9ca3af';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y + b.r * 1.1);
        ctx.quadraticCurveTo(b.x + 6, b.y + b.r * 1.45, b.x - 2, b.y + b.r * 1.85);
        ctx.stroke();

        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.ellipse(b.x, b.y, b.r * 0.92, b.r * 1.1, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.ellipse(b.x - b.r * 0.3, b.y - b.r * 0.35, b.r * 0.2, b.r * 0.35, -0.4, 0, Math.PI * 2);
        ctx.fill();
      };

      if (activeBalloon) drawBalloon(activeBalloon);

      for (const b of balloons) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); }
        if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx); }
        if (b.y < b.r + 8) { b.y = b.r + 8; b.vy = Math.abs(b.vy) * 0.4; }
        else { b.vy -= 18 * dt; }
        drawBalloon(b);
      }

      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);

    cleanup = () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      container.innerHTML = '';
    };
  }

  function unmount() {
    if (cleanup) { cleanup(); cleanup = null; }
  }

  window.TappyGames['balloon-pump'] = {
    id: 'balloon-pump',
    title: 'Balloon Pump',
    subtitle: 'Inflate, Float & Pop',
    icon: '🎈',
    accent: '#ff7eb6',
    tag: 'Fun',
    mount,
    unmount
  };
})();
