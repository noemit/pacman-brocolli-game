(() => {
  'use strict';

  window.TappyGames = window.TappyGames || {};
  let cleanup = null;

  const ROD_COLORS = ['#ff6b8b', '#ff9a62', '#ffd166', '#58cc02', '#38bdf8'];

  function mount(container) {
    unmount();
    const Audio = window.TappyAudio;
    let mode = 'free'; // 'free' | 'quest'
    const counts = [0, 0, 0, 0, 0]; // 0..10 slid right per rod
    let target = 7;

    container.innerHTML =
      '<div class="mini-wrap abacus-game">' +
        '<div class="mini-toolbar">' +
          '<div class="pill-group" role="tablist">' +
            '<button type="button" class="pill-btn active" data-amode="free">Free Slide</button>' +
            '<button type="button" class="pill-btn" data-amode="quest">Count Quest</button>' +
          '</div>' +
          '<div class="mini-stats">' +
            '<span class="stat-pill" id="ab-stat">Total: <b>0</b></span>' +
            '<button type="button" class="action-btn" id="ab-reset">Reset</button>' +
          '</div>' +
        '</div>' +
        '<div class="abacus-wrap">' +
          '<div class="abacus-frame" id="ab-frame"></div>' +
        '</div>' +
      '</div>';

    const frame = container.querySelector('#ab-frame');
    const statEl = container.querySelector('#ab-stat');
    const resetBtn = container.querySelector('#ab-reset');

    function totalCount() {
      return counts.reduce((a, b) => a + b, 0);
    }

    function pickTarget() {
      target = 3 + Math.floor(Math.random() * 18);
    }

    function updateStatus() {
      const tot = totalCount();
      if (mode === 'quest') {
        statEl.innerHTML = `Slide <b>${target}</b> · Now: <b>${tot}</b>`;
      } else {
        statEl.innerHTML = `Total: <b>${tot}</b>`;
      }
    }

    function renderRods() {
      for (let r = 0; r < 5; r++) {
        const rodEl = frame.children[r];
        if (!rodEl) continue;
        const beads = rodEl.querySelectorAll('.abacus-bead');
        beads.forEach((b, i) => {
          b.classList.toggle('is-right', i >= 10 - counts[r]);
        });
      }
      updateStatus();
    }

    for (let r = 0; r < 5; r++) {
      const rod = document.createElement('div');
      rod.className = 'abacus-rod';
      rod.style.setProperty('--rod-col', ROD_COLORS[r]);
      const leftGrp = document.createElement('div');
      leftGrp.className = 'abacus-track';
      for (let b = 0; b < 10; b++) {
        const bead = document.createElement('button');
        bead.type = 'button';
        bead.className = 'abacus-bead';
        bead.setAttribute('aria-label', `Rod ${r + 1} Bead ${b + 1}`);
        bead.addEventListener('click', () => {
          const isRight = b >= 10 - counts[r];
          counts[r] = isRight ? 10 - b - 1 : 10 - b;
          Audio.woodClack(0.9 + r * 0.08);
          renderRods();
          if (mode === 'quest' && totalCount() === target) {
            Audio.celebrate();
            if (window.TappyPet) window.TappyPet.addSparkles(2);
            setTimeout(() => {
              if (!frame.isConnected) return;
              counts.fill(0);
              pickTarget();
              renderRods();
            }, 650);
          }
        });
        leftGrp.appendChild(bead);
      }
      rod.appendChild(leftGrp);
      frame.appendChild(rod);
    }

    container.querySelectorAll('[data-amode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.uiTap();
        mode = btn.dataset.amode;
        container.querySelectorAll('[data-amode]').forEach((b) => b.classList.toggle('active', b === btn));
        counts.fill(0);
        if (mode === 'quest') pickTarget();
        renderRods();
      });
    });

    resetBtn.addEventListener('click', () => {
      counts.fill(0);
      Audio.woodClack(1);
      renderRods();
    });

    renderRods();

    cleanup = () => {
      container.innerHTML = '';
    };
  }

  function unmount() {
    if (cleanup) { cleanup(); cleanup = null; }
  }

  window.TappyGames['abacus'] = {
    id: 'abacus',
    title: 'Pastel Abacus',
    subtitle: 'Slide Beads & Count',
    icon: '🧮',
    accent: '#58cc02',
    tag: 'Count',
    mount,
    unmount
  };
})();
