(() => {
  'use strict';

  window.TappyGames = window.TappyGames || {};
  let cleanup = null;

  const DROPS = [
    { id: 'red', label: 'Red', rgb: [244, 63, 94], hex: '#f43f5e' },
    { id: 'yellow', label: 'Yellow', rgb: [250, 204, 21], hex: '#facc15' },
    { id: 'blue', label: 'Blue', rgb: [59, 130, 246], hex: '#3b82f6' },
    { id: 'white', label: 'White', rgb: [255, 255, 255], hex: '#ffffff' }
  ];

  const NAMED_COLORS = [
    { name: 'Creamy Milk', rgb: [248, 250, 252] },
    { name: 'Sunny Yellow', rgb: [250, 204, 21] },
    { name: 'Berry Red', rgb: [244, 63, 94] },
    { name: 'Ocean Blue', rgb: [59, 130, 246] },
    { name: 'Coral Orange', rgb: [249, 115, 22] },
    { name: 'Peach Fizz', rgb: [253, 186, 116] },
    { name: 'Leaf Green', rgb: [34, 197, 94] },
    { name: 'Minty Pastel', rgb: [134, 239, 172] },
    { name: 'Grape Purple', rgb: [147, 51, 234] },
    { name: 'Soft Lavender', rgb: [196, 181, 253] },
    { name: 'Bubblegum Pink', rgb: [249, 168, 212] },
    { name: 'Sky Blue', rgb: [125, 211, 252] },
    { name: 'Cocoa Brown', rgb: [146, 108, 86] }
  ];

  function closestColorName(rgb) {
    let best = NAMED_COLORS[0].name;
    let bestDist = Infinity;
    for (const c of NAMED_COLORS) {
      const d = (c.rgb[0] - rgb[0]) ** 2 + (c.rgb[1] - rgb[1]) ** 2 + (c.rgb[2] - rgb[2]) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = c.name;
      }
    }
    return best;
  }

  function mount(container) {
    unmount();
    const Audio = window.TappyAudio;

    let mixRgb = [255, 255, 255];
    let targetRgb = [255, 255, 255];
    let dropCount = 0;
    let swirlAngle = 0;
    let swirling = false;
    let discovered = new Set();
    let blobs = [];
    let rafId = 0;

    container.innerHTML =
      '<div class="mini-wrap mix-game">' +
        '<div class="mini-toolbar">' +
          '<span class="stat-pill" id="cm-name">Color: <b>Empty Bowl</b></span>' +
          '<div class="mini-stats">' +
            '<span class="stat-pill" id="cm-found">Found: <b>0</b></span>' +
            '<button type="button" class="action-btn" id="cm-reset">Reset</button>' +
          '</div>' +
        '</div>' +
        '<div class="mix-stage">' +
          '<div class="mix-bowl" id="cm-bowl">' +
            '<div class="mix-liquid" id="cm-liquid"></div>' +
            '<div class="mix-blobs" id="cm-blobs"></div>' +
            '<div class="mix-swirl-hint">Swirl to blend!</div>' +
          '</div>' +
          '<div class="mix-palette">' +
            DROPS.map((d) =>
              `<button type="button" class="mix-drop-btn" data-drop="${d.id}" style="--d-col:${d.hex}">` +
                `<span class="mix-dot"></span><span>${d.label}</span>` +
              `</button>`
            ).join('') +
          '</div>' +
        '</div>' +
      '</div>';

    const bowl = container.querySelector('#cm-bowl');
    const liquid = container.querySelector('#cm-liquid');
    const blobsEl = container.querySelector('#cm-blobs');
    const nameEl = container.querySelector('#cm-name b');
    const foundEl = container.querySelector('#cm-found b');
    const resetBtn = container.querySelector('#cm-reset');

    function renderLiquid() {
      const r = Math.round(mixRgb[0]);
      const g = Math.round(mixRgb[1]);
      const b = Math.round(mixRgb[2]);
      liquid.style.background = `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.45), rgb(${r},${g},${b}) 68%)`;
      liquid.style.transform = `rotate(${swirlAngle}deg)`;
    }

    function addBlob(drop) {
      dropCount++;
      const w = 1 / Math.min(6, dropCount);
      targetRgb = [
        targetRgb[0] * (1 - w) + drop.rgb[0] * w,
        targetRgb[1] * (1 - w) + drop.rgb[1] * w,
        targetRgb[2] * (1 - w) + drop.rgb[2] * w
      ];

      const el = document.createElement('span');
      el.className = 'mix-blob';
      el.style.background = drop.hex;
      el.style.left = (25 + Math.random() * 50) + '%';
      el.style.top = (25 + Math.random() * 50) + '%';
      blobsEl.appendChild(el);
      blobs.push({ el, life: 1 });
      if (blobs.length > 14) {
        const old = blobs.shift();
        old.el.remove();
      }

      const name = closestColorName(targetRgb);
      nameEl.textContent = name;
      if (!discovered.has(name)) {
        discovered.add(name);
        foundEl.textContent = String(discovered.size);
        if (window.TappyPet) window.TappyPet.addSparkles(1);
      }
      Audio.waterDrop(dropCount);
    }

    container.querySelectorAll('.mix-drop-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const drop = DROPS.find((d) => d.id === btn.dataset.drop);
        if (drop) addBlob(drop);
      });
    });

    resetBtn.addEventListener('click', () => {
      mixRgb = [255, 255, 255];
      targetRgb = [255, 255, 255];
      dropCount = 0;
      blobs.forEach((b) => b.el.remove());
      blobs = [];
      nameEl.textContent = 'Empty Bowl';
      Audio.uiTap();
      renderLiquid();
    });

    const onDown = (e) => { e.preventDefault(); swirling = true; };
    const onMove = (e) => {
      if (!swirling) return;
      swirlAngle += 14;
      for (let i = 0; i < 3; i++) {
        mixRgb[i] += (targetRgb[i] - mixRgb[i]) * 0.14;
      }
      blobs.forEach((b) => {
        b.life -= 0.08;
        b.el.style.opacity = String(Math.max(0, b.life));
        b.el.style.transform = `scale(${1 + (1 - b.life) * 0.8})`;
      });
      renderLiquid();
    };
    const onUp = () => { swirling = false; };

    bowl.addEventListener('pointerdown', onDown);
    bowl.addEventListener('pointermove', onMove);
    bowl.addEventListener('pointerup', onUp);
    bowl.addEventListener('pointercancel', onUp);

    function loop() {
      for (let i = 0; i < 3; i++) {
        mixRgb[i] += (targetRgb[i] - mixRgb[i]) * 0.06;
      }
      renderLiquid();
      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);

    cleanup = () => {
      cancelAnimationFrame(rafId);
      bowl.removeEventListener('pointerdown', onDown);
      bowl.removeEventListener('pointermove', onMove);
      bowl.removeEventListener('pointerup', onUp);
      bowl.removeEventListener('pointercancel', onUp);
      container.innerHTML = '';
    };
  }

  function unmount() {
    if (cleanup) { cleanup(); cleanup = null; }
  }

  window.TappyGames['color-mix'] = {
    id: 'color-mix',
    title: 'Color Lab',
    subtitle: 'Drop & Swirl Paint Colors',
    icon: '🌈',
    accent: '#f43f5e',
    tag: 'Science',
    mount,
    unmount
  };
})();
