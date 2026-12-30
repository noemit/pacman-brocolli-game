(() => {
  'use strict';

  window.TappyGames = window.TappyGames || {};
  let cleanup = null;

  function mount(container) {
    unmount();
    const Audio = window.TappyAudio;

    container.innerHTML =
      '<div class="mini-wrap pond-game">' +
        '<div class="mini-toolbar">' +
          '<span class="stat-pill" id="zp-ripples">Ripples: <b>0</b></span>' +
          '<span class="mini-hint">Tap or drag across the water</span>' +
        '</div>' +
        '<div class="canvas-stage" id="zp-stage">' +
          '<canvas id="zp-canvas"></canvas>' +
        '</div>' +
      '</div>';

    const stage = container.querySelector('#zp-stage');
    const canvas = container.querySelector('#zp-canvas');
    const ctx = canvas.getContext('2d');
    const countEl = container.querySelector('#zp-ripples b');

    let W = 320, H = 400, dpr = 1;
    let rippleCount = 0;
    let noteCounter = 0;
    let rafId = 0;
    const ripples = [];
    const petals = [];
    const kois = [];
    const lastDragPos = new Map();

    const KOI_PALETTES = [
      ['#ff7e5f', '#ffd1a9'],
      ['#ff9ecb', '#ffeaf5'],
      ['#ffd166', '#fff2cc'],
      ['#7bdff2', '#e0fbfc'],
      ['#f78c6b', '#ffffff']
    ];

    function initEntities() {
      kois.length = 0;
      for (let i = 0; i < 5; i++) {
        const pal = KOI_PALETTES[i % KOI_PALETTES.length];
        kois.push({
          x: Math.random() * W,
          y: Math.random() * H,
          angle: Math.random() * Math.PI * 2,
          speed: 26 + Math.random() * 18,
          phase: Math.random() * Math.PI * 2,
          size: 16 + Math.random() * 7,
          body: pal[0],
          spot: pal[1],
          targetX: null,
          targetY: null
        });
      }
      petals.length = 0;
      for (let i = 0; i < 12; i++) {
        petals.push({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: (Math.random() - 0.5) * 8,
          vy: 4 + Math.random() * 6,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.5,
          size: 4 + Math.random() * 4,
          color: i % 2 === 0 ? 'rgba(255, 182, 217, 0.55)' : 'rgba(255, 224, 178, 0.5)'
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
      if (kois.length === 0) initEntities();
    }

    function spawnRipple(x, y, playSound = true) {
      ripples.push({ x, y, r: 4, maxR: 75 + Math.random() * 45, alpha: 0.85 });
      if (ripples.length > 36) ripples.shift();
      rippleCount++;
      countEl.textContent = String(rippleCount);
      if (playSound) {
        Audio.waterDrop(noteCounter++);
      }
      for (const koi of kois) {
        const dx = x - koi.x, dy = y - koi.y;
        if (dx * dx + dy * dy < 220 * 220) {
          koi.targetX = x;
          koi.targetY = y;
        }
      }
    }

    function getLocalPos(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    const onPointerDown = (e) => {
      e.preventDefault();
      const pos = getLocalPos(e);
      lastDragPos.set(e.pointerId, pos);
      spawnRipple(pos.x, pos.y, true);
    };

    const onPointerMove = (e) => {
      if (!lastDragPos.has(e.pointerId)) return;
      const pos = getLocalPos(e);
      const prev = lastDragPos.get(e.pointerId);
      const dist = Math.hypot(pos.x - prev.x, pos.y - prev.y);
      if (dist > 34) {
        lastDragPos.set(e.pointerId, pos);
        spawnRipple(pos.x, pos.y, true);
      }
    };

    const onPointerEnd = (e) => {
      lastDragPos.delete(e.pointerId);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerEnd);
    canvas.addEventListener('pointercancel', onPointerEnd);

    const ro = new ResizeObserver(resize);
    ro.observe(stage);
    resize();

    let lastTs = performance.now();
    function loop(ts) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000) || 0.016;
      lastTs = ts;

      // Deep twilight pond gradient
      const grad = ctx.createRadialGradient(W * 0.5, H * 0.35, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.8);
      grad.addColorStop(0, '#1c3258');
      grad.addColorStop(0.6, '#121f3d');
      grad.addColorStop(1, '#0b1224');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Update & draw koi
      for (const koi of kois) {
        koi.phase += dt * 5.2;
        if (koi.targetX !== null) {
          const desired = Math.atan2(koi.targetY - koi.y, koi.targetX - koi.x);
          let diff = desired - koi.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          koi.angle += diff * Math.min(1, dt * 2.2);
          if (Math.hypot(koi.targetX - koi.x, koi.targetY - koi.y) < 35) {
            koi.targetX = null;
          }
        } else {
          koi.angle += Math.sin(koi.phase * 0.25) * dt * 0.5;
        }

        koi.x += Math.cos(koi.angle) * koi.speed * dt;
        koi.y += Math.sin(koi.angle) * koi.speed * dt;

        // Soft wrap around edges
        const pad = 40;
        if (koi.x < -pad) koi.x = W + pad;
        if (koi.x > W + pad) koi.x = -pad;
        if (koi.y < -pad) koi.y = H + pad;
        if (koi.y > H + pad) koi.y = -pad;

        ctx.save();
        ctx.translate(koi.x, koi.y);
        ctx.rotate(koi.angle);
        const wag = Math.sin(koi.phase) * 3.5;

        // Tail
        ctx.fillStyle = koi.spot;
        ctx.beginPath();
        ctx.moveTo(-koi.size * 0.7, 0);
        ctx.quadraticCurveTo(-koi.size * 1.1, wag - 6, -koi.size * 1.4, wag);
        ctx.quadraticCurveTo(-koi.size * 1.1, wag + 6, -koi.size * 0.7, 0);
        ctx.fill();

        // Body
        ctx.fillStyle = koi.body;
        ctx.beginPath();
        ctx.ellipse(0, 0, koi.size * 0.85, koi.size * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();

        // Highlight spot
        ctx.fillStyle = koi.spot;
        ctx.beginPath();
        ctx.ellipse(koi.size * 0.18, 0, koi.size * 0.3, koi.size * 0.18, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      // Petals
      for (const p of petals) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        if (p.y > H + 12) { p.y = -12; p.x = Math.random() * W; }
        if (p.x < -12) p.x = W + 12;
        if (p.x > W + 12) p.x = -12;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.58, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += 68 * dt;
        rp.alpha = Math.max(0, 1 - rp.r / rp.maxR);
        if (rp.alpha <= 0.01) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(170, 235, 255, ${rp.alpha * 0.65})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();

        if (rp.r > 14) {
          ctx.strokeStyle = `rgba(255, 255, 255, ${rp.alpha * 0.35})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rp.r * 0.65, 0, Math.PI * 2);
          ctx.stroke();
        }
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

  window.TappyGames['zen-pond'] = {
    id: 'zen-pond',
    title: 'Zen Pond',
    subtitle: 'Ripples, Koi & Water Chimes',
    icon: '🪷',
    accent: '#7bdff2',
    tag: 'Cozy',
    mount,
    unmount
  };
})();
