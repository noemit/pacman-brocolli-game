(() => {
  'use strict';

  window.TappyGames = window.TappyGames || {};
  let cleanup = null;

  const CREATURES = [
    { id: 'turtle', emoji: '🐢', label: 'Turtle', speed: 22 },
    { id: 'jelly', emoji: '🪼', label: 'Jelly', speed: 18 },
    { id: 'fish', emoji: '🐠', label: 'Fish', speed: 34 },
    { id: 'seahorse', emoji: '🐴', label: 'Seahorse', speed: 20 },
    { id: 'star', emoji: '⭐', label: 'Star', speed: 14 }
  ];

  function mount(container) {
    unmount();
    const Audio = window.TappyAudio;

    container.innerHTML =
      '<div class="mini-wrap aqua-game">' +
        '<div class="mini-toolbar">' +
          '<div class="pill-group">' +
            CREATURES.map((c) => `<button type="button" class="pill-btn" data-add="${c.id}">${c.emoji}</button>`).join('') +
          '</div>' +
          '<button type="button" class="action-btn" id="aq-clear">Clear</button>' +
        '</div>' +
        '<div class="canvas-stage aqua-stage" id="aq-stage">' +
          '<canvas id="aq-canvas"></canvas>' +
        '</div>' +
      '</div>';

    const stage = container.querySelector('#aq-stage');
    const canvas = container.querySelector('#aq-canvas');
    const ctx = canvas.getContext('2d');
    const clearBtn = container.querySelector('#aq-clear');

    let W = 320, H = 400, dpr = 1;
    let rafId = 0;
    const swimmers = [];
    const bubbles = [];

    function addCreature(def, x = 40 + Math.random() * Math.max(40, W - 80), y = 40 + Math.random() * Math.max(40, H - 80)) {
      if (swimmers.length >= 24) swimmers.shift();
      const dir = Math.random() < 0.5 ? -1 : 1;
      swimmers.push({
        emoji: def.emoji,
        x, y,
        vx: dir * (def.speed + Math.random() * 12),
        vy: (Math.random() - 0.5) * 12,
        phase: Math.random() * Math.PI * 2,
        spin: 0,
        size: 28 + Math.random() * 10
      });
    }

    function resize() {
      const rect = stage.getBoundingClientRect();
      W = Math.max(200, Math.floor(rect.width));
      H = Math.max(200, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (swimmers.length === 0) {
        addCreature(CREATURES[0]);
        addCreature(CREATURES[1]);
        addCreature(CREATURES[2]);
      }
    }

    const onDown = (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      for (const s of swimmers) {
        if (Math.hypot(s.x - px, s.y - py) < 32) {
          s.spin = 1;
          s.vx *= -1;
          bubbles.push({ x: s.x, y: s.y - 10, r: 5, vy: -36 });
          Audio.waterDrop(Math.floor(Math.random() * 8));
          return;
        }
      }
      bubbles.push({ x: px, y: py, r: 6, vy: -42 });
      Audio.waterDrop(1);
    };

    canvas.addEventListener('pointerdown', onDown);

    container.querySelectorAll('[data-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const def = CREATURES.find((c) => c.id === btn.dataset.add);
        if (def) {
          addCreature(def);
          Audio.pop('silicone', 1.1);
        }
      });
    });

    clearBtn.addEventListener('click', () => {
      swimmers.length = 0;
      Audio.uiTap();
    });

    const ro = new ResizeObserver(resize);
    ro.observe(stage);
    resize();

    let lastTs = performance.now();
    function loop(ts) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000) || 0.016;
      lastTs = ts;

      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#0284c7');
      grad.addColorStop(0.7, '#0369a1');
      grad.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Sandy floor
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(0, H - 22, W, 22);

      for (const s of swimmers) {
        s.phase += dt * 3;
        s.x += s.vx * dt;
        s.y += s.vy * dt + Math.sin(s.phase) * 0.28;
        if (s.spin > 0) s.spin = Math.max(0, s.spin - dt * 2);
        if (s.x < 28) { s.x = 28; s.vx = Math.abs(s.vx); }
        if (s.x > W - 28) { s.x = W - 28; s.vx = -Math.abs(s.vx); }
        if (s.y < 32) { s.y = 32; s.vy = Math.abs(s.vy); }
        if (s.y > H - 44) { s.y = H - 44; s.vy = -Math.abs(s.vy); }

        ctx.save();
        ctx.translate(s.x, s.y);
        if (s.spin > 0) ctx.rotate(s.spin * Math.PI * 2);
        if (s.vx > 0) ctx.scale(-1, 1);
        ctx.font = `${s.size}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(s.emoji, 0, 0);
        ctx.restore();
      }

      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        b.y += b.vy * dt;
        if (b.y < -10) { bubbles.splice(i, 1); continue; }
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.stroke();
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

  window.TappyGames['aquarium'] = {
    id: 'aquarium',
    title: 'Mini Aquarium',
    subtitle: 'Add Sea Friends & Tap',
    icon: '🐢',
    accent: '#38bdf8',
    tag: 'Cozy',
    mount,
    unmount
  };
})();
