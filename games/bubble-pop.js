(() => {
  'use strict';

  window.TappyGames = window.TappyGames || {};
  let cleanup = null;

  const ROW_COLORS = [
    { bg: '#ff7ec8', rim: '#ff9ed8', glow: 'rgba(255,126,200,0.45)' },
    { bg: '#ff9a62', rim: '#ffb88e', glow: 'rgba(255,154,98,0.45)' },
    { bg: '#ffd166', rim: '#ffe08a', glow: 'rgba(255,209,102,0.45)' },
    { bg: '#6dff9c', rim: '#9dffbd', glow: 'rgba(109,255,156,0.45)' },
    { bg: '#5fd4ff', rim: '#94e4ff', glow: 'rgba(95,212,255,0.45)' },
    { bg: '#9b8aff', rim: '#bdb2ff', glow: 'rgba(155,138,255,0.45)' },
    { bg: '#e38bff', rim: '#efb4ff', glow: 'rgba(227,139,255,0.45)' }
  ];

  function mount(container) {
    unmount();

    const Audio = window.TappyAudio;
    let mode = 'wrap'; // 'wrap' | 'popit' | 'speed'
    let pops = 0;
    let speedTimer = 0;
    let speedScore = 0;
    let speedBest = 0;
    let speedActive = false;
    let speedInterval = 0;
    let targetIdx = -1;
    let cols = 5;
    let rows = 6;
    let popped = [];
    const activePointers = new Map();

    try {
      speedBest = parseInt(localStorage.getItem('tappy_bubble_speed_best') || '0', 10) || 0;
    } catch (_) {}

    function computeGrid() {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w >= 700) {
        cols = mode === 'wrap' ? 7 : 7;
        rows = h >= 680 ? 6 : 5;
      } else {
        cols = 5;
        rows = h >= 640 ? 6 : 5;
      }
    }

    container.innerHTML =
      '<div class="mini-wrap bubble-game">' +
        '<div class="mini-toolbar">' +
          '<div class="pill-group" role="tablist">' +
            '<button type="button" class="pill-btn active" data-mode="wrap">Bubble Wrap</button>' +
            '<button type="button" class="pill-btn" data-mode="popit">Pop-It</button>' +
            '<button type="button" class="pill-btn" data-mode="speed">Speed 30s</button>' +
          '</div>' +
          '<div class="mini-stats">' +
            '<span class="stat-pill" id="bp-stat">Pops: <b>0</b></span>' +
            '<button type="button" class="action-btn" id="bp-reset">Refill</button>' +
          '</div>' +
        '</div>' +
        '<div class="bubble-board-wrap">' +
          '<div class="bubble-board mode-wrap" id="bp-board"></div>' +
        '</div>' +
      '</div>';

    const board = container.querySelector('#bp-board');
    const statEl = container.querySelector('#bp-stat');
    const resetBtn = container.querySelector('#bp-reset');
    const modeBtns = container.querySelectorAll('[data-mode]');

    function updateStat() {
      if (mode === 'speed') {
        statEl.innerHTML = speedActive
          ? `⏱ <b>${speedTimer}s</b> · Score <b>${speedScore}</b>`
          : `Best <b>${speedBest}</b> · Last <b>${speedScore}</b>`;
      } else {
        statEl.innerHTML = `Pops: <b>${pops}</b>`;
      }
    }

    function stopSpeed() {
      if (speedInterval) {
        clearInterval(speedInterval);
        speedInterval = 0;
      }
      speedActive = false;
    }

    function allCells() {
      return board.querySelectorAll('.bubble-cell');
    }

    function pickNextTarget() {
      const cells = allCells();
      const total = cells.length;
      let next = Math.floor(Math.random() * total);
      if (total > 1 && next === targetIdx) next = (next + 1) % total;
      targetIdx = next;
      cells.forEach((cell, i) => {
        cell.classList.toggle('is-target', i === targetIdx);
        cell.classList.toggle('is-popped', i !== targetIdx);
      });
    }

    function startSpeed() {
      stopSpeed();
      speedScore = 0;
      speedTimer = 30;
      speedActive = true;
      resetBtn.textContent = 'Restart';
      pickNextTarget();
      updateStat();
      speedInterval = setInterval(() => {
        speedTimer--;
        if (speedTimer <= 0) {
          stopSpeed();
          if (speedScore > speedBest) {
            speedBest = speedScore;
            try { localStorage.setItem('tappy_bubble_speed_best', String(speedBest)); } catch (_) {}
          }
          Audio.chime(3);
          allCells().forEach((c) => c.classList.remove('is-target', 'is-popped'));
          targetIdx = -1;
          resetBtn.textContent = 'Play 30s';
        }
        updateStat();
      }, 1000);
    }

    function buildBoard() {
      computeGrid();
      board.className = 'bubble-board mode-' + mode;
      board.innerHTML = '';

      if (mode === 'wrap') {
        // Staggered honeycomb rows like real bubble wrap
        let idx = 0;
        for (let r = 0; r < rows; r++) {
          const rowEl = document.createElement('div');
          rowEl.className = 'bubble-row';
          const count = r % 2 === 0 ? cols : Math.max(3, cols - 1);
          for (let c = 0; c < count; c++) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'bubble-cell';
            btn.dataset.idx = String(idx++);
            btn.setAttribute('aria-label', 'Bubble ' + idx);
            rowEl.appendChild(btn);
          }
          board.appendChild(rowEl);
        }
        popped = new Array(idx).fill(false);
        resetBtn.textContent = 'Refill';
        updateStat();
        return;
      }

      const total = cols * rows;
      popped = new Array(total).fill(false);
      board.style.setProperty('--cols', String(cols));
      board.style.setProperty('--rows', String(rows));

      for (let i = 0; i < total; i++) {
        const r = Math.floor(i / cols);
        const col = ROW_COLORS[r % ROW_COLORS.length];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'bubble-cell';
        btn.dataset.idx = String(i);
        btn.style.setProperty('--b-bg', col.bg);
        btn.style.setProperty('--b-rim', col.rim);
        btn.style.setProperty('--b-glow', col.glow);
        btn.setAttribute('aria-label', 'Bubble ' + (i + 1));
        board.appendChild(btn);
      }

      if (mode === 'speed') {
        resetBtn.textContent = 'Play 30s';
        startSpeed();
      } else {
        resetBtn.textContent = 'Flip';
        updateStat();
      }
    }

    function maybeRewardSparkle() {
      if (pops > 0 && pops % 10 === 0 && window.TappyPet) {
        window.TappyPet.addSparkles(1);
      }
    }

    function popIndex(idx, allowUnpop = true) {
      const cells = allCells();
      const cell = cells[idx];
      if (!cell) return;

      if (mode === 'speed') {
        if (!speedActive) {
          startSpeed();
          return;
        }
        if (idx === targetIdx) {
          speedScore++;
          pops++;
          maybeRewardSparkle();
          Audio.pop('silicone', 1 + Math.min(0.25, speedScore * 0.01));
          if (speedScore % 10 === 0) Audio.chime(speedScore / 10);
          pickNextTarget();
          updateStat();
        } else {
          Audio.uiTap();
        }
        return;
      }

      if (mode === 'wrap') {
        if (popped[idx]) return;
        popped[idx] = true;
        cell.classList.add('is-popped', 'just-popped');
        setTimeout(() => cell.classList.remove('just-popped'), 200);
        pops++;
        maybeRewardSparkle();
        Audio.pop('wrap', 0.94 + Math.random() * 0.12);
        updateStat();
        if (popped.every(Boolean)) {
          setTimeout(() => {
            if (!board.isConnected || mode !== 'wrap') return;
            Audio.chime(2);
            flipWave();
          }, 260);
        }
        return;
      }

      if (popped[idx] && !allowUnpop) return;
      popped[idx] = !popped[idx];
      cell.classList.toggle('is-popped', popped[idx]);
      pops++;
      maybeRewardSparkle();
      Audio.pop('silicone', popped[idx] ? 1.04 : 0.9);
      updateStat();
    }

    function flipWave() {
      const cells = allCells();
      cells.forEach((cell, i) => {
        popped[i] = false;
        setTimeout(() => {
          if (!cell.isConnected) return;
          cell.classList.remove('is-popped', 'just-popped');
        }, i * 16);
      });
      Audio.chime(1);
    }

    function hitCellFromPoint(clientX, clientY) {
      const el = document.elementFromPoint(clientX, clientY);
      const cell = el && el.closest ? el.closest('.bubble-cell') : null;
      if (!cell || !board.contains(cell)) return -1;
      return parseInt(cell.dataset.idx, 10);
    }

    const onPointerDown = (e) => {
      const targetCell = e.target && e.target.closest ? e.target.closest('.bubble-cell') : null;
      const idx = targetCell && board.contains(targetCell)
        ? parseInt(targetCell.dataset.idx, 10)
        : hitCellFromPoint(e.clientX, e.clientY);
      if (idx < 0) return;
      e.preventDefault();
      activePointers.set(e.pointerId, idx);
      popIndex(idx, true);
    };

    const onPointerMove = (e) => {
      if (!activePointers.has(e.pointerId)) return;
      const idx = hitCellFromPoint(e.clientX, e.clientY);
      if (idx < 0 || activePointers.get(e.pointerId) === idx) return;
      activePointers.set(e.pointerId, idx);
      if (mode !== 'speed') {
        popIndex(idx, false);
      }
    };

    const onPointerEnd = (e) => {
      activePointers.delete(e.pointerId);
    };

    board.addEventListener('pointerdown', onPointerDown);
    board.addEventListener('pointermove', onPointerMove);
    board.addEventListener('pointerup', onPointerEnd);
    board.addEventListener('pointercancel', onPointerEnd);

    modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.uiTap();
        mode = btn.dataset.mode;
        modeBtns.forEach((b) => b.classList.toggle('active', b === btn));
        stopSpeed();
        buildBoard();
      });
    });

    resetBtn.addEventListener('click', () => {
      if (mode === 'speed') {
        startSpeed();
      } else {
        flipWave();
      }
    });

    const ro = new ResizeObserver(() => {
      const prevCols = cols, prevRows = rows;
      computeGrid();
      if (cols !== prevCols || rows !== prevRows) {
        if (mode !== 'speed') buildBoard();
      }
    });
    ro.observe(container);

    buildBoard();

    cleanup = () => {
      stopSpeed();
      ro.disconnect();
      board.removeEventListener('pointerdown', onPointerDown);
      board.removeEventListener('pointermove', onPointerMove);
      board.removeEventListener('pointerup', onPointerEnd);
      board.removeEventListener('pointercancel', onPointerEnd);
      container.innerHTML = '';
    };
  }

  function unmount() {
    if (cleanup) {
      cleanup();
      cleanup = null;
    }
  }

  window.TappyGames['bubble-pop'] = {
    id: 'bubble-pop',
    title: 'Bubble Wrap',
    subtitle: 'Air Sheet, Pop-It & Speed',
    icon: '🫧',
    accent: '#56b4ff',
    tag: 'ASMR',
    mount,
    unmount
  };
})();
