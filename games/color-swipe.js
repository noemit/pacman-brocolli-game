(() => {
  'use strict';

  window.TappyGames = window.TappyGames || {};
  let cleanup = null;

  const ZONES = [
    { id: 'up', label: 'CORAL', color: '#ff7b9c', key: 'ArrowUp' },
    { id: 'right', label: 'MINT', color: '#6dff9c', key: 'ArrowRight' },
    { id: 'down', label: 'SKY', color: '#5fd4ff', key: 'ArrowDown' },
    { id: 'left', label: 'BUTTER', color: '#ffd166', key: 'ArrowLeft' }
  ];

  function mount(container) {
    unmount();
    const Audio = window.TappyAudio;

    let mode = 'chill'; // 'chill' | 'blitz'
    let score = 0;
    let streak = 0;
    let best = 0;
    let timeLeft = 30;
    let blitzActive = false;
    let timerId = 0;
    let currentZone = ZONES[0];
    let swipeStart = null;
    let locked = false;

    try {
      best = parseInt(localStorage.getItem('tappy_color_swipe_best') || '0', 10) || 0;
    } catch (_) {}

    container.innerHTML =
      '<div class="mini-wrap swipe-game">' +
        '<div class="mini-toolbar">' +
          '<div class="pill-group" role="tablist">' +
            '<button type="button" class="pill-btn active" data-mode="chill">Endless Chill</button>' +
            '<button type="button" class="pill-btn" data-mode="blitz">30s Blitz</button>' +
          '</div>' +
          '<div class="mini-stats">' +
            '<span class="stat-pill" id="cs-score">Score: <b>0</b></span>' +
            '<span class="stat-pill" id="cs-best">Best: <b>' + best + '</b></span>' +
          '</div>' +
        '</div>' +
        '<div class="swipe-arena" id="cs-arena">' +
          '<button type="button" class="swipe-zone z-up" data-dir="up">▲ CORAL</button>' +
          '<button type="button" class="swipe-zone z-right" data-dir="right">MINT ▶</button>' +
          '<button type="button" class="swipe-zone z-down" data-dir="down">▼ SKY</button>' +
          '<button type="button" class="swipe-zone z-left" data-dir="left">◀ BUTTER</button>' +
          '<div class="swipe-card" id="cs-card">' +
            '<div class="swipe-streak" id="cs-streak">Swipe to match!</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    const arena = container.querySelector('#cs-arena');
    const card = container.querySelector('#cs-card');
    const streakEl = container.querySelector('#cs-streak');
    const scoreEl = container.querySelector('#cs-score');
    const bestEl = container.querySelector('#cs-best b');
    const modeBtns = container.querySelectorAll('[data-mode]');
    const zoneBtns = container.querySelectorAll('.swipe-zone');

    function updateHud() {
      if (mode === 'blitz') {
        scoreEl.innerHTML = blitzActive
          ? `⏱ <b>${timeLeft}s</b> · Score <b>${score}</b>`
          : `Score: <b>${score}</b>`;
      } else {
        scoreEl.innerHTML = `Score: <b>${score}</b>`;
      }
      bestEl.textContent = String(best);
    }

    function nextCard() {
      currentZone = ZONES[Math.floor(Math.random() * ZONES.length)];
      card.style.setProperty('--card-color', currentZone.color);
      card.style.transform = 'translate(0, 0) scale(1)';
      card.classList.remove('is-wrong');
      streakEl.textContent = streak >= 2 ? `🔥 ${streak}x` : currentZone.label;
    }

    function stopBlitz() {
      if (timerId) {
        clearInterval(timerId);
        timerId = 0;
      }
      blitzActive = false;
    }

    function startBlitz() {
      stopBlitz();
      score = 0;
      streak = 0;
      timeLeft = 30;
      blitzActive = true;
      nextCard();
      updateHud();
      timerId = setInterval(() => {
        timeLeft--;
        if (timeLeft <= 0) {
          stopBlitz();
          Audio.chime(4);
          streakEl.textContent = `Done! ${score} pts`;
        }
        updateHud();
      }, 1000);
    }

    function submitDir(dir) {
      if (locked) return;
      if (mode === 'blitz' && !blitzActive) {
        startBlitz();
        return;
      }
      locked = true;
      const offset = dir === 'up' ? '0, -56px'
        : dir === 'down' ? '0, 56px'
        : dir === 'left' ? '-56px, 0'
        : '56px, 0';

      if (dir === currentZone.id) {
        streak++;
        score += 1 + Math.floor(streak / 5);
        if (score > best) {
          best = score;
          try { localStorage.setItem('tappy_color_swipe_best', String(best)); } catch (_) {}
        }
        card.style.transform = `translate(${offset}) scale(0.92)`;
        Audio.pop('silicone', 0.95 + Math.min(0.45, streak * 0.025));
        if (streak % 5 === 0) Audio.chime(streak / 5);
      } else {
        streak = 0;
        card.classList.add('is-wrong');
        Audio.switchClick(false, false);
      }

      updateHud();
      setTimeout(() => {
        locked = false;
        if (!arena.isConnected) return;
        nextCard();
      }, 130);
    }

    const onPointerDown = (e) => {
      if (e.target.closest('.swipe-zone')) return;
      e.preventDefault();
      swipeStart = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e) => {
      if (!swipeStart || locked) return;
      const dx = e.clientX - swipeStart.x;
      const dy = e.clientY - swipeStart.y;
      card.style.transform = `translate(${dx * 0.45}px, ${dy * 0.45}px)`;
      if (Math.hypot(dx, dy) > 36) {
        swipeStart = null;
        const dir = Math.abs(dx) > Math.abs(dy)
          ? (dx > 0 ? 'right' : 'left')
          : (dy > 0 ? 'down' : 'up');
        submitDir(dir);
      }
    };

    const onPointerEnd = () => {
      if (swipeStart && !locked) {
        card.style.transform = 'translate(0, 0) scale(1)';
      }
      swipeStart = null;
    };

    arena.addEventListener('pointerdown', onPointerDown);
    arena.addEventListener('pointermove', onPointerMove);
    arena.addEventListener('pointerup', onPointerEnd);
    arena.addEventListener('pointercancel', onPointerEnd);

    zoneBtns.forEach((btn) => {
      btn.addEventListener('click', () => submitDir(btn.dataset.dir));
    });

    modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.uiTap();
        mode = btn.dataset.mode;
        modeBtns.forEach((b) => b.classList.toggle('active', b === btn));
        stopBlitz();
        score = 0;
        streak = 0;
        if (mode === 'blitz') startBlitz();
        else { nextCard(); updateHud(); }
      });
    });

    const onKeyDown = (e) => {
      const z = ZONES.find((item) => item.key === e.key);
      if (z) {
        e.preventDefault();
        submitDir(z.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    nextCard();
    updateHud();

    cleanup = () => {
      stopBlitz();
      window.removeEventListener('keydown', onKeyDown);
      arena.removeEventListener('pointerdown', onPointerDown);
      arena.removeEventListener('pointermove', onPointerMove);
      arena.removeEventListener('pointerup', onPointerEnd);
      arena.removeEventListener('pointercancel', onPointerEnd);
      container.innerHTML = '';
    };
  }

  function unmount() {
    if (cleanup) {
      cleanup();
      cleanup = null;
    }
  }

  window.TappyGames['color-swipe'] = {
    id: 'color-swipe',
    title: 'Color Swipe',
    subtitle: 'Cozy Reflex Matching',
    icon: '🎨',
    accent: '#ff7b9c',
    tag: 'Arcade',
    mount,
    unmount
  };
})();
