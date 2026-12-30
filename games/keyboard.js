(() => {
  'use strict';

  window.TappyGames = window.TappyGames || {};
  let cleanup = null;

  const KEY_DEFS = [
    { legend: '1', key: '1', color: '#ff8ec6' },
    { legend: '2', key: '2', color: '#ffab76' },
    { legend: '3', key: '3', color: '#ffd166' },
    { legend: '4', key: '4', color: '#7ee8a3' },
    { legend: 'Q', key: 'q', color: '#73d5ff' },
    { legend: 'W', key: 'w', color: '#a594ff' },
    { legend: 'E', key: 'e', color: '#e594ff' },
    { legend: 'R', key: 'r', color: '#ff8ec6' },
    { legend: 'A', key: 'a', color: '#ffab76' },
    { legend: 'S', key: 's', color: '#ffd166' },
    { legend: 'D', key: 'd', color: '#7ee8a3' },
    { legend: 'F', key: 'f', color: '#73d5ff' },
    { legend: 'Z', key: 'z', color: '#a594ff' },
    { legend: 'X', key: 'x', color: '#e594ff' },
    { legend: 'C', key: 'c', color: '#ff8ec6' },
    { legend: '✦', key: ' ', color: '#ffd166' }
  ];

  function mount(container) {
    unmount();
    const Audio = window.TappyAudio;
    let profile = 'creamy';
    let presses = 0;
    const pointerToIdx = new Map();
    const downCounts = new Array(KEY_DEFS.length).fill(0);

    container.innerHTML =
      '<div class="mini-wrap keyboard-game">' +
        '<div class="mini-toolbar">' +
          '<div class="pill-group" role="tablist">' +
            '<button type="button" class="pill-btn active" data-prof="creamy">Creamy</button>' +
            '<button type="button" class="pill-btn" data-prof="thocky">Thocky</button>' +
            '<button type="button" class="pill-btn" data-prof="clicky">Clicky</button>' +
            '<button type="button" class="pill-btn" data-prof="kalimba">Kalimba</button>' +
          '</div>' +
          '<span class="stat-pill" id="kb-count">Keys: <b>0</b></span>' +
        '</div>' +
        '<div class="keycap-board-wrap">' +
          '<div class="keycap-grid" id="kb-grid"></div>' +
        '</div>' +
      '</div>';

    const grid = container.querySelector('#kb-grid');
    const countEl = container.querySelector('#kb-count b');
    const profBtns = container.querySelectorAll('[data-prof]');

    function pressKey(idx) {
      const cap = grid.children[idx];
      if (!cap) return;
      downCounts[idx]++;
      if (downCounts[idx] === 1) {
        cap.classList.add('is-down');
        presses++;
        countEl.textContent = String(presses);
        Audio.keycap(profile, true, idx);
      }
    }

    function releaseKey(idx) {
      const cap = grid.children[idx];
      if (!cap || downCounts[idx] <= 0) return;
      downCounts[idx]--;
      if (downCounts[idx] === 0) {
        cap.classList.remove('is-down');
        Audio.keycap(profile, false, idx);
      }
    }

    KEY_DEFS.forEach((def, idx) => {
      const cap = document.createElement('button');
      cap.type = 'button';
      cap.className = 'keycap-btn';
      cap.dataset.idx = String(idx);
      cap.style.setProperty('--k-color', def.color);
      cap.innerHTML = '<span class="keycap-top">' + def.legend + '</span>';

      cap.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        try { cap.setPointerCapture(e.pointerId); } catch (_) {}
        pointerToIdx.set(e.pointerId, idx);
        pressKey(idx);
      });

      const endPtr = (e) => {
        if (!pointerToIdx.has(e.pointerId)) return;
        const relIdx = pointerToIdx.get(e.pointerId);
        pointerToIdx.delete(e.pointerId);
        releaseKey(relIdx);
      };

      cap.addEventListener('pointerup', endPtr);
      cap.addEventListener('pointercancel', endPtr);
      grid.appendChild(cap);
    });

    profBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        profile = btn.dataset.prof;
        profBtns.forEach((b) => b.classList.toggle('active', b === btn));
        Audio.keycap(profile, true, 4);
      });
    });

    const onKeyDown = (e) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      const idx = KEY_DEFS.findIndex((d) => d.key === k);
      if (idx >= 0) {
        e.preventDefault();
        pressKey(idx);
      }
    };

    const onKeyUp = (e) => {
      const k = e.key.toLowerCase();
      const idx = KEY_DEFS.findIndex((d) => d.key === k);
      if (idx >= 0) releaseKey(idx);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    cleanup = () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      container.innerHTML = '';
    };
  }

  function unmount() {
    if (cleanup) {
      cleanup();
      cleanup = null;
    }
  }

  window.TappyGames['keyboard'] = {
    id: 'keyboard',
    title: 'Keycap Pad',
    subtitle: 'Creamy, Thocky & Kalimba',
    icon: '⌨️',
    accent: '#a594ff',
    tag: 'ASMR',
    mount,
    unmount
  };
})();
