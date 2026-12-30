(() => {
  'use strict';

  window.TappyGames = window.TappyGames || {};
  let cleanup = null;

  const KOI_VARIETIES = [
    // Kohaku: pearl white + vermilion patches
    { base: '#faf6ef', patch: '#ff5e3a', accent: '#ff8a65', fin: 'rgba(255, 246, 238, 0.72)' },
    // Sanke: pearl white + orange-red + sumi ink spots
    { base: '#f7f4ec', patch: '#ff6f3c', accent: '#232736', fin: 'rgba(255, 244, 235, 0.7)' },
    // Yamabuki Gold: sunlit metallic gold
    { base: '#ffd15c', patch: '#ffae2b', accent: '#fff5cc', fin: 'rgba(255, 235, 165, 0.75)' },
    // Sakura: blush cream + rose-coral patches
    { base: '#fff0f5', patch: '#ff7aa8', accent: '#ffb3cc', fin: 'rgba(255, 232, 242, 0.75)' },
    // Showa: deep tangerine + cream + charcoal
    { base: '#ff7043', patch: '#fff8ee', accent: '#262938', fin: 'rgba(255, 210, 185, 0.72)' },
    // Sky Asagi: silvery ice-blue + coral fins
    { base: '#cdeeff', patch: '#6cb8e6', accent: '#ff7e67', fin: 'rgba(255, 168, 150, 0.72)' }
  ];

  // Width profile from snout (0) to tail base (8)
  const BODY_PROFILE = [0.22, 0.42, 0.48, 0.44, 0.36, 0.27, 0.18, 0.11, 0.06];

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
    const lilyPads = [];
    const lastDragPos = new Map();

    function makeSpots(pal) {
      const spots = [];
      const count = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) {
        spots.push({
          seg: 1 + Math.random() * 5.2,
          side: (Math.random() - 0.5) * 0.42,
          rx: 0.18 + Math.random() * 0.2,
          ry: 0.14 + Math.random() * 0.16,
          color: i % 3 === 2 ? pal.accent : pal.patch
        });
      }
      return spots;
    }

    function initEntities() {
      kois.length = 0;
      for (let i = 0; i < 6; i++) {
        const pal = KOI_VARIETIES[i % KOI_VARIETIES.length];
        const angle = Math.random() * Math.PI * 2;
        kois.push({
          x: Math.random() * W,
          y: Math.random() * H,
          angle,
          prevAngle: angle,
          turnVel: 0,
          baseSpeed: 24 + Math.random() * 14,
          speed: 24 + Math.random() * 14,
          phase: Math.random() * Math.PI * 2,
          size: 22 + Math.random() * 10,
          pal,
          spots: makeSpots(pal),
          targetX: null,
          targetY: null
        });
      }

      lilyPads.length = 0;
      const padAnchors = [
        { rx: 0.16, ry: 0.18, r: 28, notch: 0.7, flower: true },
        { rx: 0.84, ry: 0.26, r: 24, notch: 2.3, flower: false },
        { rx: 0.2, ry: 0.82, r: 26, notch: -1.1, flower: false }
      ];
      for (const a of padAnchors) {
        lilyPads.push({
          rx: a.rx,
          ry: a.ry,
          r: a.r,
          notch: a.notch,
          flower: a.flower,
          bobPhase: Math.random() * Math.PI * 2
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
        if (dx * dx + dy * dy < 240 * 240) {
          koi.targetX = x;
          koi.targetY = y;
          koi.speed = Math.max(koi.speed, koi.baseSpeed * 1.45);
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

    function computeSpine(koi) {
      const L = koi.size;
      const segLen = (L * 1.65) / 8;
      const pts = [];
      const turnBend = Math.max(-0.45, Math.min(0.45, koi.turnVel * 0.28));

      for (let i = 0; i < 9; i++) {
        const t = i / 8;
        const amp = (0.04 + t * t * 0.28) * L;
        const wave = Math.sin(koi.phase - i * 0.58) * amp;
        const curve = turnBend * t * t * L * 1.1;
        pts.push({
          x: L * 0.55 - i * segLen,
          y: wave + curve,
          w: BODY_PROFILE[i] * L
        });
      }
      return pts;
    }

    function traceBodyPath(pts) {
      const left = [];
      const right = [];
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const next = pts[Math.min(pts.length - 1, i + 1)];
        const prev = pts[Math.max(0, i - 1)];
        const tx = next.x - prev.x;
        const ty = next.y - prev.y;
        const len = Math.hypot(tx, ty) || 1;
        const nx = -ty / len;
        const ny = tx / len;
        left.push({ x: p.x + nx * p.w, y: p.y + ny * p.w });
        right.push({ x: p.x - nx * p.w, y: p.y - ny * p.w });
      }

      ctx.beginPath();
      const head = pts[0];
      ctx.moveTo(head.x + head.w * 0.9, head.y);
      ctx.quadraticCurveTo(head.x + head.w * 1.1, left[0].y, left[0].x, left[0].y);
      for (let i = 1; i < left.length; i++) {
        const p0 = left[i - 1];
        const p1 = left[i];
        ctx.quadraticCurveTo(p0.x, p0.y, (p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5);
      }
      const tail = pts[pts.length - 1];
      ctx.lineTo(tail.x, tail.y);
      for (let i = right.length - 1; i >= 1; i--) {
        const p0 = right[i];
        const p1 = right[i - 1];
        ctx.quadraticCurveTo(p0.x, p0.y, (p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5);
      }
      ctx.quadraticCurveTo(head.x + head.w * 1.1, right[0].y, head.x + head.w * 0.9, head.y);
      ctx.closePath();
    }

    function drawKoi(koi) {
      const L = koi.size;
      const pts = computeSpine(koi);

      // 1. Soft underwater shadow
      ctx.save();
      ctx.translate(koi.x + 7, koi.y + 9);
      ctx.rotate(koi.angle);
      traceBodyPath(pts);
      ctx.fillStyle = 'rgba(3, 9, 22, 0.34)';
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(koi.x, koi.y);
      ctx.rotate(koi.angle);

      // 2. Pectoral & pelvic fins (translucent)
      const finSweep = Math.sin(koi.phase) * 0.16;
      const pec = pts[2];
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.translate(pec.x, pec.y + dir * pec.w * 0.75);
        ctx.rotate(dir * (0.65 + finSweep));
        ctx.fillStyle = koi.pal.fin;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-L * 0.18, dir * L * 0.42, -L * 0.42, dir * L * 0.3);
        ctx.quadraticCurveTo(-L * 0.28, dir * L * 0.08, 0, 0);
        ctx.fill();
        ctx.restore();
      }

      const pel = pts[5];
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.translate(pel.x, pel.y + dir * pel.w * 0.7);
        ctx.rotate(dir * (0.55 - finSweep * 0.6));
        ctx.fillStyle = koi.pal.fin;
        ctx.beginPath();
        ctx.ellipse(-L * 0.1, dir * L * 0.12, L * 0.14, L * 0.06, dir * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 3. Flowing forked veil-tail fin
      const tBase = pts[8];
      const tPrev = pts[7];
      const tailAng = Math.atan2(tBase.y - tPrev.y, tBase.x - tPrev.x);
      ctx.save();
      ctx.translate(tBase.x, tBase.y);
      ctx.rotate(tailAng);
      const tailWag = Math.sin(koi.phase - 3.6) * L * 0.12;
      ctx.fillStyle = koi.pal.fin;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(L * 0.26, -L * 0.32 + tailWag * 0.5, L * 0.52, -L * 0.28 + tailWag);
      ctx.quadraticCurveTo(L * 0.28, tailWag * 0.4, L * 0.18, tailWag * 0.2);
      ctx.quadraticCurveTo(L * 0.28, tailWag * 0.4, L * 0.52, L * 0.28 + tailWag);
      ctx.quadraticCurveTo(L * 0.26, L * 0.32 + tailWag * 0.5, 0, 0);
      ctx.fill();
      ctx.restore();

      // 4. Main undulating body + clipped calico spots
      traceBodyPath(pts);
      ctx.fillStyle = koi.pal.base;
      ctx.fill();

      ctx.save();
      traceBodyPath(pts);
      ctx.clip();

      for (const sp of koi.spots) {
        const idx = Math.min(7, Math.floor(sp.seg));
        const frac = sp.seg - idx;
        const pA = pts[idx], pB = pts[idx + 1];
        const sx = pA.x + (pB.x - pA.x) * frac;
        const sy = pA.y + (pB.y - pA.y) * frac + sp.side * L;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.ellipse(sx, sy, sp.rx * L, sp.ry * L, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft dorsal sheen
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = L * 0.12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[1].x, pts[1].y);
      ctx.lineTo(pts[4].x, pts[4].y);
      ctx.stroke();

      ctx.restore();

      // 5. Subtle dorsal fin ridge
      ctx.strokeStyle = koi.pal.fin;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[3].x, pts[3].y);
      ctx.quadraticCurveTo(pts[4].x, pts[4].y + Math.sin(koi.phase - 1.8) * 2.5, pts[6].x, pts[6].y);
      ctx.stroke();

      // 6. Eyes & tiny barbels
      const head = pts[0];
      const neck = pts[1];
      const eyeX = (head.x + neck.x) * 0.52;
      const eyeY = (head.y + neck.y) * 0.52;
      const eyeOff = neck.w * 0.62;
      ctx.fillStyle = '#141824';
      ctx.beginPath();
      ctx.arc(eyeX, eyeY - eyeOff, Math.max(1.5, L * 0.065), 0, Math.PI * 2);
      ctx.arc(eyeX, eyeY + eyeOff, Math.max(1.5, L * 0.065), 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = koi.pal.fin;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(head.x + head.w * 0.65, head.y - head.w * 0.55);
      ctx.quadraticCurveTo(head.x + head.w * 1.15, head.y - head.w * 0.95, head.x + head.w * 0.95, head.y - head.w * 1.3);
      ctx.moveTo(head.x + head.w * 0.65, head.y + head.w * 0.55);
      ctx.quadraticCurveTo(head.x + head.w * 1.15, head.y + head.w * 0.95, head.x + head.w * 0.95, head.y + head.w * 1.3);
      ctx.stroke();

      ctx.restore();
    }

    function drawLilyPads(ts) {
      for (const pad of lilyPads) {
        const px = pad.rx * W + Math.sin(ts * 0.0005 + pad.bobPhase) * 3;
        const py = pad.ry * H + Math.cos(ts * 0.0004 + pad.bobPhase) * 2.5;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(pad.notch);

        // Pad shadow
        ctx.fillStyle = 'rgba(4, 10, 24, 0.25)';
        ctx.beginPath();
        ctx.moveTo(3, 4);
        ctx.arc(3, 4, pad.r, 0.22, Math.PI * 2 - 0.22);
        ctx.closePath();
        ctx.fill();

        // Lily pad body
        ctx.fillStyle = 'rgba(54, 126, 92, 0.68)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, pad.r, 0.22, Math.PI * 2 - 0.22);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(134, 214, 162, 0.32)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Optional lotus blossom
        if (pad.flower) {
          for (let i = 0; i < 6; i++) {
            ctx.save();
            ctx.rotate((i * Math.PI) / 3);
            ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 198, 224, 0.9)' : 'rgba(255, 228, 240, 0.9)';
            ctx.beginPath();
            ctx.ellipse(6, 0, 7, 3.6, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          ctx.fillStyle = '#ffd166';
          ctx.beginPath();
          ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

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
        koi.prevAngle = koi.angle;
        koi.speed += (koi.baseSpeed - koi.speed) * Math.min(1, dt * 1.4);
        koi.phase += dt * (4.2 + (koi.speed / koi.baseSpeed) * 1.8);

        if (koi.targetX !== null) {
          const desired = Math.atan2(koi.targetY - koi.y, koi.targetX - koi.x);
          let diff = desired - koi.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          koi.angle += diff * Math.min(1, dt * 2.4);
          if (Math.hypot(koi.targetX - koi.x, koi.targetY - koi.y) < 36) {
            koi.targetX = null;
          }
        } else {
          koi.angle += Math.sin(koi.phase * 0.22) * dt * 0.45;
        }

        let angDiff = koi.angle - koi.prevAngle;
        while (angDiff > Math.PI) angDiff -= Math.PI * 2;
        while (angDiff < -Math.PI) angDiff += Math.PI * 2;
        koi.turnVel += (angDiff / Math.max(dt, 0.008) - koi.turnVel) * Math.min(1, dt * 6);

        koi.x += Math.cos(koi.angle) * koi.speed * dt;
        koi.y += Math.sin(koi.angle) * koi.speed * dt;

        // Soft wrap around edges
        const pad = 55;
        if (koi.x < -pad) koi.x = W + pad;
        if (koi.x > W + pad) koi.x = -pad;
        if (koi.y < -pad) koi.y = H + pad;
        if (koi.y > H + pad) koi.y = -pad;

        drawKoi(koi);
      }

      // Floating lily pads above koi
      drawLilyPads(ts);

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
