(() => {
  'use strict';

  window.TappyGames = window.TappyGames || {};
  let cleanup = null;

  const RAINBOW = ['#ff5e92', '#ff9600', '#ffd60a', '#58cc02', '#1cb0f6', '#a855f7'];

  function mount(container) {
    unmount();
    const Audio = window.TappyAudio;
    let colorMode = 'silver'; // 'silver' | 'rainbow'
    let cols = 10, rows = 11;
    let raised = [];
    let drawing = false;
    let raisedCount = 0;

    function computeDims() {
      const w = container.clientWidth || window.innerWidth;
      cols = w >= 680 ? 14 : 10;
      rows = 11;
    }

    container.innerHTML =
      '<div class="mini-wrap magna-game">' +
        '<div class="mini-toolbar">' +
          '<div class="pill-group" role="tablist">' +
            '<button type="button" class="pill-btn active" data-cm="silver">🪙 Silver</button>' +
            '<button type="button" class="pill-btn" data-cm="rainbow">🌈 Rainbow</button>' +
          '</div>' +
          '<div class="mini-stats">' +
            '<span class="stat-pill" id="mg-count">Beads: <b>0</b></span>' +
            '<button type="button" class="action-btn" id="mg-clear">Swipe Flat</button>' +
          '</div>' +
        '</div>' +
        '<div class="magna-wrap">' +
          '<div class="magna-grid" id="mg-grid"></div>' +
        '</div>' +
      '</div>';

    const grid = container.querySelector('#mg-grid');
    const countEl = container.querySelector('#mg-count b');
    const clearBtn = container.querySelector('#mg-clear');
    const modeBtns = container.querySelectorAll('[data-cm]');

    function buildGrid() {
      computeDims();
      const total = cols * rows;
      raised = new Array(total).fill(false);
      raisedCount = 0;
      countEl.textContent = '0';
      grid.style.setProperty('--mg-cols', String(cols));
      grid.innerHTML = '';
      for (let i = 0; i < total; i++) {
        const dot = document.createElement('div');
        dot.className = 'magna-dot';
        dot.dataset.idx = String(i);
        grid.appendChild(dot);
      }
    }

    function raiseBead(idx) {
      const dot = grid.children[idx];
      if (!dot || raised[idx]) return;
      raised[idx] = true;
      raisedCount++;
      countEl.textContent = String(raisedCount);
      dot.classList.add('is-up');
      if (colorMode === 'rainbow') {
        const col = RAINBOW[(idx + Math.floor(idx / cols)) % RAINBOW.length];
        dot.style.setProperty('--bead-col', col);
      } else {
        dot.style.removeProperty('--bead-col');
      }
      Audio.woodClack(0.95 + (idx % cols) * 0.02);
    }

    function hitAt(x, y) {
      const el = document.elementFromPoint(x, y);
      const dot = el && el.closest ? el.closest('.magna-dot') : null;
      if (dot && grid.contains(dot)) {
        raiseBead(parseInt(dot.dataset.idx, 10));
      }
    }

    const onDown = (e) => {
      e.preventDefault();
      drawing = true;
      const t = e.target && e.target.closest ? e.target.closest('.magna-dot') : null;
      if (t && grid.contains(t)) raiseBead(parseInt(t.dataset.idx, 10));
      else hitAt(e.clientX, e.clientY);
    };
    const onMove = (e) => {
      if (!drawing) return;
      hitAt(e.clientX, e.clientY);
    };
    const onUp = () => { drawing = false; };

    grid.addEventListener('pointerdown', onDown);
    grid.addEventListener('pointermove', onMove);
    grid.addEventListener('pointerup', onUp);
    grid.addEventListener('pointercancel', onUp);

    clearBtn.addEventListener('click', () => {
      const dots = grid.children;
      for (let i = 0; i < dots.length; i++) {
        raised[i] = false;
        dots[i].classList.remove('is-up');
      }
      raisedCount = 0;
      countEl.textContent = '0';
      Audio.chime(0);
    });

    modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.uiTap();
        colorMode = btn.dataset.cm;
        modeBtns.forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    const ro = new ResizeObserver(() => {
      const prev = cols;
      computeDims();
      if (cols !== prev) buildGrid();
    });
    ro.observe(container);
    buildGrid();

    cleanup = () => {
      ro.disconnect();
      grid.removeEventListener('pointerdown', onDown);
      grid.removeEventListener('pointermove', onMove);
      grid.removeEventListener('pointerup', onUp);
      grid.removeEventListener('pointercancel', onUp);
      container.innerHTML = '';
    };
  }

  function unmount() {
    if (cleanup) { cleanup(); cleanup = null; }
  }

  window.TappyGames['magna-beads'] = {
    id: 'magna-beads',
    title: 'Magnetic Beads',
    subtitle: 'Draw & Click Metal Beads',
    icon: '🧲',
    accent: '#94a3b8',
    tag: 'Tactile',
    mount,
    unmount
  };
})();
