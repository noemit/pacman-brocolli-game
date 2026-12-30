(() => {
  'use strict';

  window.TappyGames = window.TappyGames || {};
  let cleanup = null;

  const MATERIALS = {
    coral: { label: 'Coral', color: [255, 130, 160], type: 'sand' },
    butter: { label: 'Butter', color: [255, 214, 70], type: 'sand' },
    mint: { label: 'Mint', color: [110, 231, 183], type: 'sand' },
    water: { label: 'Water', color: [96, 185, 255], type: 'water' },
    sparkle: { label: 'Sparkle', color: [196, 160, 255], type: 'sand' }
  };

  function mount(container) {
    unmount();
    const Audio = window.TappyAudio;

    const GW = 96, GH = 112;
    const grid = new Uint8Array(GW * GH); // 0=empty, 1..5 material
    const MAT_KEYS = ['coral', 'butter', 'mint', 'water', 'sparkle'];
    let curMat = 1;
    let pouring = false;
    let pointerPos = null;
    let rafId = 0;

    container.innerHTML =
      '<div class="mini-wrap sand-game">' +
        '<div class="mini-toolbar">' +
          '<div class="pill-group" role="tablist">' +
            '<button type="button" class="pill-btn active" data-mat="1">🌸 Coral</button>' +
            '<button type="button" class="pill-btn" data-mat="2">🌟 Butter</button>' +
            '<button type="button" class="pill-btn" data-mat="3">🌿 Mint</button>' +
            '<button type="button" class="pill-btn" data-mat="4">💧 Water</button>' +
            '<button type="button" class="pill-btn" data-mat="5">✨ Lilac</button>' +
          '</div>' +
          '<button type="button" class="action-btn" id="ks-clear">Clear</button>' +
        '</div>' +
        '<div class="canvas-stage sand-stage" id="ks-stage">' +
          '<canvas id="ks-canvas"></canvas>' +
        '</div>' +
      '</div>';

    const stage = container.querySelector('#ks-stage');
    const canvas = container.querySelector('#ks-canvas');
    const ctx = canvas.getContext('2d');
    const off = document.createElement('canvas');
    off.width = GW;
    off.height = GH;
    const offCtx = off.getContext('2d');
    const imgData = offCtx.createImageData(GW, GH);

    canvas.width = GW * 4;
    canvas.height = GH * 4;
    ctx.imageSmoothingEnabled = false;

    function pourAt(gx, gy) {
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (dx * dx + dy * dy > 5 || Math.random() < 0.25) continue;
          const x = gx + dx, y = gy + dy;
          if (x >= 0 && x < GW && y >= 0 && y < GH) {
            if (grid[y * GW + x] === 0) grid[y * GW + x] = curMat;
          }
        }
      }
    }

    function toGridPos(e) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: Math.floor(((e.clientX - rect.left) / rect.width) * GW),
        y: Math.floor(((e.clientY - rect.top) / rect.height) * GH)
      };
    }

    const onDown = (e) => {
      e.preventDefault();
      pouring = true;
      pointerPos = toGridPos(e);
      pourAt(pointerPos.x, pointerPos.y);
      Audio.crackle('wax', 0.45);
    };
    const onMove = (e) => {
      if (!pouring) return;
      pointerPos = toGridPos(e);
    };
    const onUp = () => { pouring = false; pointerPos = null; };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    container.querySelectorAll('[data-mat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.uiTap();
        curMat = parseInt(btn.dataset.mat, 10);
        container.querySelectorAll('[data-mat]').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    container.querySelector('#ks-clear').addEventListener('click', () => {
      grid.fill(0);
      Audio.chime(0);
    });

    function step() {
      if (pouring && pointerPos) {
        pourAt(pointerPos.x, pointerPos.y);
      }

      for (let y = GH - 2; y >= 0; y--) {
        const leftToRight = (y & 1) === 0;
        for (let i = 0; i < GW; i++) {
          const x = leftToRight ? i : GW - 1 - i;
          const idx = y * GW + x;
          const v = grid[idx];
          if (v === 0) continue;

          const below = (y + 1) * GW + x;
          if (grid[below] === 0) {
            grid[below] = v;
            grid[idx] = 0;
            continue;
          }

          const dir = Math.random() < 0.5 ? -1 : 1;
          const d1 = x + dir;
          const d2 = x - dir;
          if (d1 >= 0 && d1 < GW && grid[(y + 1) * GW + d1] === 0) {
            grid[(y + 1) * GW + d1] = v;
            grid[idx] = 0;
          } else if (d2 >= 0 && d2 < GW && grid[(y + 1) * GW + d2] === 0) {
            grid[(y + 1) * GW + d2] = v;
            grid[idx] = 0;
          } else if (v === 4) {
            // Water flows sideways
            if (d1 >= 0 && d1 < GW && grid[y * GW + d1] === 0) {
              grid[y * GW + d1] = v;
              grid[idx] = 0;
            } else if (d2 >= 0 && d2 < GW && grid[y * GW + d2] === 0) {
              grid[y * GW + d2] = v;
              grid[idx] = 0;
            }
          }
        }
      }

      const d = imgData.data;
      for (let i = 0; i < grid.length; i++) {
        const v = grid[i];
        const p = i * 4;
        if (v === 0) {
          d[p] = 249; d[p + 1] = 250; d[p + 2] = 251; d[p + 3] = 255;
        } else {
          const mat = MATERIALS[MAT_KEYS[v - 1]];
          const shade = ((i * 37) % 15) - 7;
          d[p] = Math.min(255, Math.max(0, mat.color[0] + shade));
          d[p + 1] = Math.min(255, Math.max(0, mat.color[1] + shade));
          d[p + 2] = Math.min(255, Math.max(0, mat.color[2] + shade));
          d[p + 3] = 255;
        }
      }
      offCtx.putImageData(imgData, 0, 0);
      ctx.drawImage(off, 0, 0, canvas.width, canvas.height);

      rafId = requestAnimationFrame(step);
    }
    rafId = requestAnimationFrame(step);

    cleanup = () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      container.innerHTML = '';
    };
  }

  function unmount() {
    if (cleanup) { cleanup(); cleanup = null; }
  }

  window.TappyGames['kinetic-sand'] = {
    id: 'kinetic-sand',
    title: 'Falling Sand',
    subtitle: 'Pour Pastel Sand & Water',
    icon: '⏳',
    accent: '#fbbf24',
    tag: 'Physics',
    mount,
    unmount
  };
})();
