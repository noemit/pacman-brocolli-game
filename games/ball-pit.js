(() => {
  'use strict';

  window.TappyGames = window.TappyGames || {};
  let cleanup = null;

  const BALL_COLORS = ['#ffd60a', '#badc58', '#ff8c00', '#1864ab', '#90dbf4', '#ff6b8b'];

  function mount(container) {
    unmount();
    const Audio = window.TappyAudio;

    container.innerHTML =
      '<div class="mini-wrap ballpit-game">' +
        '<div class="mini-toolbar">' +
          '<span class="stat-pill" id="bp-balls">Balls: <b>0</b></span>' +
          '<div class="mini-stats">' +
            '<button type="button" class="action-btn" id="bp-drop10">+10 Balls</button>' +
            '<button type="button" class="action-btn" id="bp-clear">Clear</button>' +
          '</div>' +
        '</div>' +
        '<div class="canvas-stage ballpit-stage" id="pit-stage">' +
          '<canvas id="pit-canvas"></canvas>' +
        '</div>' +
      '</div>';

    const stage = container.querySelector('#pit-stage');
    const canvas = container.querySelector('#pit-canvas');
    const ctx = canvas.getContext('2d');
    const countEl = container.querySelector('#bp-balls b');
    const clearBtn = container.querySelector('#bp-clear');
    const drop10Btn = container.querySelector('#bp-drop10');

    let W = 320, H = 400, dpr = 1;
    let rafId = 0;
    let clearing = false;
    const balls = [];
    const pointers = new Map();

    function spawnBall(x, y, vx = (Math.random() - 0.5) * 120, vy = 20) {
      if (balls.length >= 110) balls.shift();
      const r = Math.max(16, Math.min(24, Math.floor(Math.min(W, H) * 0.055)));
      balls.push({
        x,
        y,
        vx,
        vy,
        r,
        color: BALL_COLORS[Math.floor(Math.random() * BALL_COLORS.length)]
      });
      countEl.textContent = String(balls.length);
    }

    function seedInitialBalls() {
      for (let i = 0; i < 8; i++) {
        spawnBall(
          36 + Math.random() * Math.max(40, W - 72),
          H - 30 - Math.random() * 60,
          (Math.random() - 0.5) * 60,
          0
        );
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
      if (balls.length === 0) seedInitialBalls();
    }

    function localPos(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    const onPointerDown = (e) => {
      e.preventDefault();
      clearing = false;
      const p = localPos(e);
      pointers.set(e.pointerId, p);
      // Check if tapping an existing ball to toss it, else spawn a new ball
      let hit = false;
      for (const b of balls) {
        if (Math.hypot(b.x - p.x, b.y - p.y) <= b.r + 10) {
          b.vy = -340;
          b.vx += (b.x - p.x) * 8;
          hit = true;
        }
      }
      if (!hit) {
        spawnBall(p.x, p.y);
      }
      Audio.ballBounce(0.75);
    };

    const onPointerMove = (e) => {
      if (!pointers.has(e.pointerId)) return;
      const p = localPos(e);
      const prev = pointers.get(e.pointerId);
      const dx = p.x - prev.x;
      const dy = p.y - prev.y;
      pointers.set(e.pointerId, p);
      for (const b of balls) {
        const dist = Math.hypot(b.x - p.x, b.y - p.y);
        if (dist < b.r + 38) {
          b.vx += dx * 9;
          b.vy += dy * 9;
        }
      }
    };

    const onPointerEnd = (e) => {
      pointers.delete(e.pointerId);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerEnd);
    canvas.addEventListener('pointercancel', onPointerEnd);

    drop10Btn.addEventListener('click', () => {
      clearing = false;
      for (let i = 0; i < 10; i++) {
        spawnBall(
          32 + Math.random() * Math.max(40, W - 64),
          24 + Math.random() * 50,
          (Math.random() - 0.5) * 140,
          40
        );
      }
      Audio.pop('silicone', 1);
    });

    clearBtn.addEventListener('click', () => {
      if (balls.length === 0) {
        Audio.uiTap();
        return;
      }
      clearing = true;
      Audio.chime(0);
    });

    const ro = new ResizeObserver(resize);
    ro.observe(stage);
    resize();

    let lastTs = performance.now();
    function loop(ts) {
      const dt = Math.min(0.033, (ts - lastTs) / 1000) || 0.016;
      lastTs = ts;

      const gravity = 980;
      const restitution = 0.72;

      for (let i = balls.length - 1; i >= 0; i--) {
        const b = balls[i];
        b.vy += gravity * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= 0.996;

        if (b.x - b.r < 0) {
          b.x = b.r;
          b.vx = Math.abs(b.vx) * restitution;
        } else if (b.x + b.r > W) {
          b.x = W - b.r;
          b.vx = -Math.abs(b.vx) * restitution;
        }

        if (b.y - b.r < 0) {
          b.y = b.r;
          b.vy = Math.abs(b.vy) * restitution;
        } else if (!clearing && b.y + b.r > H) {
          b.y = H - b.r;
          if (Math.abs(b.vy) > 95) Audio.ballBounce(Math.abs(b.vy) / 600);
          b.vy = -Math.abs(b.vy) * restitution;
          b.vx *= 0.96;
        } else if (clearing && b.y - b.r > H + 40) {
          balls.splice(i, 1);
          countEl.textContent = String(balls.length);
          if (balls.length === 0) clearing = false;
        }
      }

      // Circle-circle collisions (2 passes for stable stacking)
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < balls.length; i++) {
          for (let j = i + 1; j < balls.length; j++) {
            const a = balls[i], b = balls[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const minD = a.r + b.r;
            const distSq = dx * dx + dy * dy;
            if (distSq > 0 && distSq < minD * minD) {
              const dist = Math.sqrt(distSq);
              const nx = dx / dist;
              const ny = dy / dist;
              const overlap = (minD - dist) * 0.5;
              a.x -= nx * overlap;
              a.y -= ny * overlap;
              b.x += nx * overlap;
              b.y += ny * overlap;

              const rvx = b.vx - a.vx;
              const rvy = b.vy - a.vy;
              const velAlongNormal = rvx * nx + rvy * ny;
              if (velAlongNormal < 0) {
                const jImp = -(1 + restitution) * velAlongNormal * 0.5;
                a.vx -= jImp * nx;
                a.vy -= jImp * ny;
                b.vx += jImp * nx;
                b.vy += jImp * ny;
                if (pass === 0 && Math.abs(velAlongNormal) > 130) {
                  Audio.ballBounce(Math.abs(velAlongNormal) / 700);
                }
              }
            }
          }
        }
      }

      // Render crisp light pit
      ctx.fillStyle = '#f3f7fc';
      ctx.fillRect(0, 0, W, H);

      for (const b of balls) {
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();

        // Subtle glossy highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
        ctx.beginPath();
        ctx.arc(b.x - b.r * 0.28, b.y - b.r * 0.28, b.r * 0.28, 0, Math.PI * 2);
        ctx.fill();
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

  window.TappyGames['ball-pit'] = {
    id: 'ball-pit',
    title: 'Ball Pit',
    subtitle: 'Drop, Toss & Stir Balls',
    icon: '🟡',
    accent: '#ffd60a',
    tag: 'Physics',
    mount,
    unmount
  };
})();
