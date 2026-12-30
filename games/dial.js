(() => {
  'use strict';

  window.TappyGames = window.TappyGames || {};
  let cleanup = null;

  const DETENTS = 36;
  const STEP_RAD = (Math.PI * 2) / DETENTS;

  function mount(container) {
    unmount();
    const Audio = window.TappyAudio;

    let mode = 'free'; // 'free' | 'safe'
    let angle = 0;
    let velocity = 0;
    let dragging = false;
    let lastPointerAngle = 0;
    let lastMoveTime = 0;
    let lastDetent = 0;
    let targetDetent = Math.floor(Math.random() * DETENTS);
    let safesCracked = 0;
    let holdSweetTime = 0;
    let unlockedFlash = 0;
    let rafId = 0;

    container.innerHTML =
      '<div class="mini-wrap dial-game">' +
        '<div class="mini-toolbar">' +
          '<div class="pill-group" role="tablist">' +
            '<button type="button" class="pill-btn active" data-mode="free">Free Spin</button>' +
            '<button type="button" class="pill-btn" data-mode="safe">Crack Safe</button>' +
          '</div>' +
          '<span class="stat-pill" id="dl-stat">Detent: <b>0</b></span>' +
        '</div>' +
        '<div class="dial-stage">' +
          '<div class="dial-ring-wrap">' +
            '<div class="dial-pointer">▼</div>' +
            '<div class="dial-wheel" id="dl-wheel">' +
              '<div class="dial-ticks" id="dl-ticks"></div>' +
              '<div class="dial-cap">' +
                '<div class="dial-readout" id="dl-readout">00</div>' +
                '<div class="dial-sub" id="dl-sub">SPIN ME</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="dial-hint" id="dl-hint">Drag around the dial or flick to spin</div>' +
        '</div>' +
      '</div>';

    const wheel = container.querySelector('#dl-wheel');
    const ticksEl = container.querySelector('#dl-ticks');
    const readoutEl = container.querySelector('#dl-readout');
    const subEl = container.querySelector('#dl-sub');
    const statEl = container.querySelector('#dl-stat');
    const hintEl = container.querySelector('#dl-hint');
    const modeBtns = container.querySelectorAll('[data-mode]');

    for (let i = 0; i < DETENTS; i++) {
      const tick = document.createElement('div');
      tick.className = 'dial-tick' + (i % 3 === 0 ? ' major' : '');
      tick.style.transform = `rotate(${i * (360 / DETENTS)}deg)`;
      ticksEl.appendChild(tick);
    }

    function currentDetent() {
      const norm = ((-angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      return Math.round(norm / STEP_RAD) % DETENTS;
    }

    function detentDist(a, b) {
      const d = Math.abs(a - b);
      return Math.min(d, DETENTS - d);
    }

    function updateVisuals(detent, speed) {
      wheel.style.transform = `rotate(${(angle * 180) / Math.PI}deg)`;
      readoutEl.textContent = String(detent).padStart(2, '0');
      if (mode === 'safe') {
        const dist = detentDist(detent, targetDetent);
        const warm = dist <= 2;
        wheel.classList.toggle('is-warm', warm);
        wheel.classList.toggle('is-unlocked', unlockedFlash > 0);
        statEl.innerHTML = `Safes: <b>${safesCracked}</b>`;
        if (unlockedFlash > 0) {
          subEl.textContent = 'OPEN!';
          hintEl.textContent = 'Safe cracked! Spinning up a new lock…';
        } else if (dist === 0) {
          subEl.textContent = 'HOLD!';
          hintEl.textContent = 'Sweet spot! Hold steady to pop the lock…';
        } else if (dist <= 3) {
          subEl.textContent = 'WARM';
          hintEl.textContent = 'Very close — listen for the warm chime';
        } else {
          subEl.textContent = 'LOCKED';
          hintEl.textContent = 'Turn slowly to feel the sweet spot';
        }
      } else {
        wheel.classList.remove('is-warm', 'is-unlocked');
        statEl.innerHTML = `Detent: <b>${detent}</b>`;
        subEl.textContent = Math.abs(speed) > 1.5 ? 'WHOOSH' : 'FREE';
        hintEl.textContent = 'Drag around the dial or flick to spin';
      }
    }

    function getPointerAngle(e) {
      const rect = wheel.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      return Math.atan2(e.clientY - cy, e.clientX - cx);
    }

    function normalizeDelta(d) {
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return d;
    }

    const onPointerDown = (e) => {
      e.preventDefault();
      try { wheel.setPointerCapture(e.pointerId); } catch (_) {}
      dragging = true;
      velocity = 0;
      lastPointerAngle = getPointerAngle(e);
      lastMoveTime = performance.now();
    };

    const onPointerMove = (e) => {
      if (!dragging) return;
      const now = performance.now();
      const cur = getPointerAngle(e);
      const da = normalizeDelta(cur - lastPointerAngle);
      const dt = Math.max(0.008, (now - lastMoveTime) / 1000);
      angle += da;
      velocity = da / dt;
      lastPointerAngle = cur;
      lastMoveTime = now;
    };

    const onPointerEnd = () => {
      dragging = false;
    };

    wheel.addEventListener('pointerdown', onPointerDown);
    wheel.addEventListener('pointermove', onPointerMove);
    wheel.addEventListener('pointerup', onPointerEnd);
    wheel.addEventListener('pointercancel', onPointerEnd);

    modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.uiTap();
        mode = btn.dataset.mode;
        modeBtns.forEach((b) => b.classList.toggle('active', b === btn));
        holdSweetTime = 0;
        if (mode === 'safe') {
          targetDetent = (currentDetent() + 8 + Math.floor(Math.random() * 20)) % DETENTS;
        }
        updateVisuals(currentDetent(), 0);
      });
    });

    let lastTs = performance.now();
    function loop(ts) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000) || 0.016;
      lastTs = ts;

      if (!dragging) {
        if (Math.abs(velocity) > 0.05) {
          angle += velocity * dt;
          velocity *= Math.pow(0.14, dt);
        } else {
          velocity = 0;
          // Gentle snap toward nearest detent
          const target = Math.round(angle / STEP_RAD) * STEP_RAD;
          angle += (target - angle) * Math.min(1, dt * 14);
        }
      }

      const det = currentDetent();
      if (det !== lastDetent) {
        lastDetent = det;
        const warm = mode === 'safe' && detentDist(det, targetDetent) <= 2;
        Audio.dialTick(Math.abs(velocity) * 0.25, warm);
        holdSweetTime = 0;
      }

      if (unlockedFlash > 0) {
        unlockedFlash -= dt;
        if (unlockedFlash <= 0) {
          targetDetent = (det + 8 + Math.floor(Math.random() * 20)) % DETENTS;
        }
      } else if (mode === 'safe' && det === targetDetent && Math.abs(velocity) < 0.6) {
        holdSweetTime += dt;
        if (holdSweetTime >= 0.45) {
          safesCracked++;
          unlockedFlash = 1.2;
          holdSweetTime = 0;
          Audio.chime(safesCracked);
        }
      }

      updateVisuals(det, velocity);
      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);

    cleanup = () => {
      cancelAnimationFrame(rafId);
      wheel.removeEventListener('pointerdown', onPointerDown);
      wheel.removeEventListener('pointermove', onPointerMove);
      wheel.removeEventListener('pointerup', onPointerEnd);
      wheel.removeEventListener('pointercancel', onPointerEnd);
      container.innerHTML = '';
    };
  }

  function unmount() {
    if (cleanup) {
      cleanup();
      cleanup = null;
    }
  }

  window.TappyGames['dial'] = {
    id: 'dial',
    title: 'Safe Dial',
    subtitle: '36-Detent Ratchet & Lock',
    icon: '🧭',
    accent: '#ffd166',
    tag: 'Tactile',
    mount,
    unmount
  };
})();
