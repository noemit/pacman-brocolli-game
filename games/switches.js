(() => {
  'use strict';

  window.TappyGames = window.TappyGames || {};
  let cleanup = null;

  const SWITCH_DEFS = [
    { type: 'rocker', label: 'MAIN', color: '#ff7ec8' },
    { type: 'toggle', label: 'AUX 1', color: '#6dff9c' },
    { type: 'push', label: 'TURBO', color: '#ffd166' },
    { type: 'breaker', label: 'DRIVE', color: '#5fd4ff' },
    { type: 'rocker', label: 'GLOW', color: '#c07fff' },
    { type: 'toggle', label: 'SYNC', color: '#ff9a62' },
    { type: 'push', label: 'PULSE', color: '#ff7ec8' },
    { type: 'breaker', label: 'CORE', color: '#6dff9c' },
    { type: 'rocker', label: 'CHIME', color: '#5fd4ff' },
    { type: 'toggle', label: 'LAMP', color: '#ffd166' },
    { type: 'push', label: 'BOOST', color: '#c07fff' },
    { type: 'breaker', label: 'LOCK', color: '#ff8a8a' }
  ];

  function mount(container) {
    unmount();
    const Audio = window.TappyAudio;
    const states = new Array(SWITCH_DEFS.length).fill(false);
    let clicks = 0;
    let cascadeTimers = [];

    container.innerHTML =
      '<div class="mini-wrap switches-game">' +
        '<div class="mini-toolbar">' +
          '<div class="mini-stats">' +
            '<span class="stat-pill" id="sw-on">ON: <b>0</b>/' + SWITCH_DEFS.length + '</span>' +
            '<span class="stat-pill" id="sw-clicks">Clicks: <b>0</b></span>' +
          '</div>' +
          '<button type="button" class="action-btn" id="sw-all-off">⚡ Flip All Off</button>' +
        '</div>' +
        '<div class="switch-grid" id="sw-grid"></div>' +
      '</div>';

    const grid = container.querySelector('#sw-grid');
    const onEl = container.querySelector('#sw-on b');
    const clicksEl = container.querySelector('#sw-clicks b');
    const allOffBtn = container.querySelector('#sw-all-off');

    function updateStats() {
      const onCount = states.filter(Boolean).length;
      onEl.textContent = String(onCount);
      clicksEl.textContent = String(clicks);
    }

    function setSwitchState(idx, nextOn, playSound = true) {
      const card = grid.children[idx];
      if (!card) return;
      states[idx] = nextOn;
      card.classList.toggle('is-on', nextOn);
      card.setAttribute('aria-pressed', nextOn ? 'true' : 'false');
      if (playSound) {
        const heavy = SWITCH_DEFS[idx].type === 'breaker';
        Audio.switchClick(nextOn, heavy);
      }
      updateStats();
    }

    SWITCH_DEFS.forEach((def, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'switch-card sw-' + def.type;
      btn.style.setProperty('--sw-accent', def.color);
      btn.setAttribute('aria-pressed', 'false');
      btn.innerHTML =
        '<div class="sw-led"></div>' +
        '<div class="sw-mech"><div class="sw-actuator"></div></div>' +
        '<div class="sw-label">' + def.label + '</div>';

      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        clicks++;
        setSwitchState(idx, !states[idx], true);
      });

      grid.appendChild(btn);
    });

    allOffBtn.addEventListener('click', () => {
      cascadeTimers.forEach(clearTimeout);
      cascadeTimers = [];
      let delay = 0;
      let anyOn = false;
      states.forEach((on, idx) => {
        if (!on) return;
        anyOn = true;
        const t = setTimeout(() => {
          setSwitchState(idx, false, true);
        }, delay);
        cascadeTimers.push(t);
        delay += 55;
      });
      if (!anyOn) Audio.uiTap();
    });

    updateStats();

    cleanup = () => {
      cascadeTimers.forEach(clearTimeout);
      cascadeTimers = [];
      container.innerHTML = '';
    };
  }

  function unmount() {
    if (cleanup) {
      cleanup();
      cleanup = null;
    }
  }

  window.TappyGames['switches'] = {
    id: 'switches',
    title: 'Clicky Switches',
    subtitle: 'Rockers, Toggles & Breakers',
    icon: '🎛️',
    accent: '#6dff9c',
    tag: 'Tactile',
    mount,
    unmount
  };
})();
