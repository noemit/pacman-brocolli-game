(() => {
  'use strict';

  window.TappyGames = window.TappyGames || {};
  let cleanup = null;

  const NOTES = [
    { label: 'C', color: '#ff6b8b' },
    { label: 'D', color: '#ff9a62' },
    { label: 'E', color: '#ffd166' },
    { label: 'F', color: '#58cc02' },
    { label: 'G', color: '#38bdf8' },
    { label: 'A', color: '#6366f1' },
    { label: 'B', color: '#a855f7' },
    { label: 'C2', color: '#ec4899' }
  ];

  const SONGS = {
    free: { name: 'Free Play', seq: [] },
    twinkle: { name: 'Twinkle', seq: [0, 0, 4, 4, 5, 5, 4, 3, 3, 2, 2, 1, 1, 0] },
    mary: { name: 'Mary Lamb', seq: [2, 1, 0, 1, 2, 2, 2, 1, 1, 1, 2, 4, 4] }
  };

  function mount(container) {
    unmount();
    const Audio = window.TappyAudio;
    let songKey = 'free';
    let songStep = 0;
    const activePtrs = new Map();

    container.innerHTML =
      '<div class="mini-wrap xylo-game">' +
        '<div class="mini-toolbar">' +
          '<div class="pill-group" role="tablist">' +
            '<button type="button" class="pill-btn active" data-song="free">Free Play</button>' +
            '<button type="button" class="pill-btn" data-song="twinkle">⭐ Twinkle</button>' +
            '<button type="button" class="pill-btn" data-song="mary">🐑 Mary</button>' +
          '</div>' +
          '<span class="stat-pill" id="xy-status">Tap or slide across bars</span>' +
        '</div>' +
        '<div class="xylo-wrap">' +
          '<div class="xylo-bars" id="xy-bars"></div>' +
        '</div>' +
      '</div>';

    const barsWrap = container.querySelector('#xy-bars');
    const statusEl = container.querySelector('#xy-status');

    NOTES.forEach((n, idx) => {
      const bar = document.createElement('button');
      bar.type = 'button';
      bar.className = 'xylo-bar';
      bar.dataset.idx = String(idx);
      bar.style.setProperty('--x-col', n.color);
      bar.style.setProperty('--x-w', (100 - idx * 4.5) + '%');
      bar.innerHTML = '<span class="xylo-screw"></span><b>' + n.label + '</b><span class="xylo-screw"></span>';
      barsWrap.appendChild(bar);
    });

    function updateGuide() {
      const seq = SONGS[songKey].seq;
      const target = seq.length ? seq[songStep] : -1;
      for (let i = 0; i < barsWrap.children.length; i++) {
        barsWrap.children[i].classList.toggle('is-guide', i === target);
      }
      if (songKey === 'free') {
        statusEl.textContent = 'Tap or slide across bars';
      } else {
        statusEl.innerHTML = `Note <b>${songStep + 1}</b> / ${seq.length}`;
      }
    }

    function playBar(idx) {
      const bar = barsWrap.children[idx];
      if (!bar) return;
      bar.classList.remove('is-hit');
      void bar.offsetWidth;
      bar.classList.add('is-hit');
      setTimeout(() => bar.classList.remove('is-hit'), 160);
      Audio.marimba(idx);

      const seq = SONGS[songKey].seq;
      if (seq.length && idx === seq[songStep]) {
        songStep++;
        if (songStep >= seq.length) {
          songStep = 0;
          if (window.TappyPet) window.TappyPet.addSparkles(2);
          setTimeout(() => Audio.celebrate(), 180);
        }
        updateGuide();
      }
    }

    function barFromPoint(x, y) {
      const el = document.elementFromPoint(x, y);
      const bar = el && el.closest ? el.closest('.xylo-bar') : null;
      return bar && barsWrap.contains(bar) ? parseInt(bar.dataset.idx, 10) : -1;
    }

    const onDown = (e) => {
      e.preventDefault();
      const t = e.target && e.target.closest ? e.target.closest('.xylo-bar') : null;
      const idx = t && barsWrap.contains(t) ? parseInt(t.dataset.idx, 10) : barFromPoint(e.clientX, e.clientY);
      if (idx >= 0) {
        activePtrs.set(e.pointerId, idx);
        playBar(idx);
      }
    };
    const onMove = (e) => {
      if (!activePtrs.has(e.pointerId)) return;
      const idx = barFromPoint(e.clientX, e.clientY);
      if (idx >= 0 && activePtrs.get(e.pointerId) !== idx) {
        activePtrs.set(e.pointerId, idx);
        playBar(idx);
      }
    };
    const onUp = (e) => { activePtrs.delete(e.pointerId); };

    barsWrap.addEventListener('pointerdown', onDown);
    barsWrap.addEventListener('pointermove', onMove);
    barsWrap.addEventListener('pointerup', onUp);
    barsWrap.addEventListener('pointercancel', onUp);

    container.querySelectorAll('[data-song]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.uiTap();
        songKey = btn.dataset.song;
        songStep = 0;
        container.querySelectorAll('[data-song]').forEach((b) => b.classList.toggle('active', b === btn));
        updateGuide();
      });
    });

    updateGuide();

    cleanup = () => {
      barsWrap.removeEventListener('pointerdown', onDown);
      barsWrap.removeEventListener('pointermove', onMove);
      barsWrap.removeEventListener('pointerup', onUp);
      barsWrap.removeEventListener('pointercancel', onUp);
      container.innerHTML = '';
    };
  }

  function unmount() {
    if (cleanup) { cleanup(); cleanup = null; }
  }

  window.TappyGames['xylophone'] = {
    id: 'xylophone',
    title: 'Xylophone',
    subtitle: 'Rainbow Bars & Songs',
    icon: '🎵',
    accent: '#ff6b8b',
    tag: 'Music',
    mount,
    unmount
  };
})();
