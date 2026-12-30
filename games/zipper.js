(() => {
  'use strict';

  window.TappyGames = window.TappyGames || {};
  let cleanup = null;

  const TEETH_COUNT = 26;

  function mount(container) {
    unmount();
    const Audio = window.TappyAudio;

    let progress = 0.15; // 0 = zipped, 1 = unzipped
    let lastTooth = Math.round(progress * TEETH_COUNT);
    let zipsCompleted = 0;
    let wasFullyOpen = false;
    let wasFullyClosed = true;
    let dragging = false;

    container.innerHTML =
      '<div class="mini-wrap zipper-game">' +
        '<div class="mini-toolbar">' +
          '<span class="stat-pill" id="zp-stat">Zips: <b>0</b></span>' +
          '<span class="mini-hint">Slide the pull tab up &amp; down</span>' +
        '</div>' +
        '<div class="zipper-stage">' +
          '<div class="zipper-track" id="zp-track">' +
            '<div class="zipper-lining" id="zp-lining">✨ 🌈 ✨</div>' +
            '<div class="zipper-teeth" id="zp-teeth"></div>' +
            '<button type="button" class="zipper-pull" id="zp-pull" aria-label="Zipper Pull">' +
              '<span class="zipper-ring"></span>' +
            '</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    const track = container.querySelector('#zp-track');
    const teethWrap = container.querySelector('#zp-teeth');
    const pull = container.querySelector('#zp-pull');
    const lining = container.querySelector('#zp-lining');
    const statEl = container.querySelector('#zp-stat b');

    for (let i = 0; i < TEETH_COUNT; i++) {
      const row = document.createElement('div');
      row.className = 'zip-tooth-row';
      row.innerHTML = '<span class="zip-tooth left"></span><span class="zip-tooth right"></span>';
      teethWrap.appendChild(row);
    }

    function render() {
      const maxTravel = Math.max(120, track.clientHeight - 78);
      const y = progress * maxTravel;
      pull.style.transform = `translate(-50%, ${y}px)`;
      lining.style.clipPath = `inset(0 0 ${Math.max(0, 100 - progress * 100)}% 0)`;

      const rows = teethWrap.children;
      for (let i = 0; i < rows.length; i++) {
        const ratio = i / (TEETH_COUNT - 1);
        const open = Math.max(0, Math.min(1, (progress - ratio + 0.06) * 5));
        const spread = open * 46;
        rows[i].children[0].style.transform = `translateX(${-spread}px) rotate(${-open * 18}deg)`;
        rows[i].children[1].style.transform = `translateX(${spread}px) rotate(${open * 18}deg)`;
      }
    }

    function updateFromClientY(clientY) {
      const rect = track.getBoundingClientRect();
      const padTop = 32;
      const padBottom = 46;
      const usable = Math.max(80, rect.height - padTop - padBottom);
      const next = Math.max(0, Math.min(1, (clientY - rect.top - padTop) / usable));
      progress = next;

      const tooth = Math.round(progress * TEETH_COUNT);
      if (tooth !== lastTooth) {
        lastTooth = tooth;
        Audio.zipperTick(progress);
      }

      if (progress >= 0.96 && !wasFullyOpen) {
        wasFullyOpen = true;
        wasFullyClosed = false;
        zipsCompleted++;
        statEl.textContent = String(zipsCompleted);
        Audio.chime(zipsCompleted);
      } else if (progress <= 0.04 && !wasFullyClosed) {
        wasFullyClosed = true;
        wasFullyOpen = false;
        zipsCompleted++;
        statEl.textContent = String(zipsCompleted);
        Audio.chime(zipsCompleted);
      }

      render();
    }

    const onPointerDown = (e) => {
      e.preventDefault();
      dragging = true;
      try { track.setPointerCapture(e.pointerId); } catch (_) {}
      updateFromClientY(e.clientY);
    };

    const onPointerMove = (e) => {
      if (!dragging) return;
      updateFromClientY(e.clientY);
    };

    const onPointerEnd = () => { dragging = false; };

    track.addEventListener('pointerdown', onPointerDown);
    track.addEventListener('pointermove', onPointerMove);
    track.addEventListener('pointerup', onPointerEnd);
    track.addEventListener('pointercancel', onPointerEnd);

    const ro = new ResizeObserver(render);
    ro.observe(track);
    render();

    cleanup = () => {
      ro.disconnect();
      track.removeEventListener('pointerdown', onPointerDown);
      track.removeEventListener('pointermove', onPointerMove);
      track.removeEventListener('pointerup', onPointerEnd);
      track.removeEventListener('pointercancel', onPointerEnd);
      container.innerHTML = '';
    };
  }

  function unmount() {
    if (cleanup) {
      cleanup();
      cleanup = null;
    }
  }

  window.TappyGames['zipper'] = {
    id: 'zipper',
    title: 'Endless Zipper',
    subtitle: 'Slide & Listen to the Teeth',
    icon: '🤐',
    accent: '#ff9a62',
    tag: 'ASMR',
    mount,
    unmount
  };
})();
