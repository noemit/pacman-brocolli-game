(() => {
  'use strict';

  window.TappyGames = window.TappyGames || {};
  let cleanup = null;

  const BASKETS = [
    { id: 'red', label: 'Red', color: '#fb7185' },
    { id: 'yellow', label: 'Yellow', color: '#facc15' },
    { id: 'green', label: 'Green', color: '#4ade80' },
    { id: 'purple', label: 'Purple', color: '#c084fc' }
  ];

  const ITEMS = [
    { emoji: '🍓', color: 'red' },
    { emoji: '🍎', color: 'red' },
    { emoji: '🍅', color: 'red' },
    { emoji: '🍌', color: 'yellow' },
    { emoji: '🍋', color: 'yellow' },
    { emoji: '🍍', color: 'yellow' },
    { emoji: '🥦', color: 'green' },
    { emoji: '🍏', color: 'green' },
    { emoji: '🥝', color: 'green' },
    { emoji: '🍇', color: 'purple' },
    { emoji: '🍆', color: 'purple' },
    { emoji: '🫐', color: 'purple' }
  ];

  function mount(container) {
    unmount();
    const Audio = window.TappyAudio;
    let streak = 0;
    let current = ITEMS[0];

    container.innerHTML =
      '<div class="mini-wrap sorter-game">' +
        '<div class="mini-toolbar">' +
          '<span class="stat-pill" id="fs-streak">Sorted: <b>0</b></span>' +
          '<span class="mini-hint">Tap the matching color basket!</span>' +
        '</div>' +
        '<div class="sorter-arena">' +
          '<div class="sorter-item" id="fs-item">🍓</div>' +
          '<div class="sorter-baskets">' +
            BASKETS.map((b) =>
              `<button type="button" class="sorter-basket" data-col="${b.id}" style="--bk-col:${b.color}">` +
                `<span>🧺</span><b>${b.label}</b>` +
              '</button>'
            ).join('') +
          '</div>' +
        '</div>' +
      '</div>';

    const itemEl = container.querySelector('#fs-item');
    const streakEl = container.querySelector('#fs-streak b');

    function nextItem() {
      current = ITEMS[Math.floor(Math.random() * ITEMS.length)];
      itemEl.textContent = current.emoji;
      itemEl.classList.remove('is-pop');
      void itemEl.offsetWidth;
      itemEl.classList.add('is-pop');
    }

    container.querySelectorAll('.sorter-basket').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.col === current.color) {
          streak++;
          streakEl.textContent = String(streak);
          Audio.pop('silicone', 1.05);
          if (streak % 4 === 0) {
            Audio.chime(streak / 4);
            if (window.TappyPet) window.TappyPet.addSparkles(1);
          }
          nextItem();
        } else {
          btn.classList.add('is-wrong');
          Audio.switchClick(false, false);
          setTimeout(() => btn.classList.remove('is-wrong'), 220);
        }
      });
    });

    nextItem();

    cleanup = () => {
      container.innerHTML = '';
    };
  }

  function unmount() {
    if (cleanup) { cleanup(); cleanup = null; }
  }

  window.TappyGames['fruit-sorter'] = {
    id: 'fruit-sorter',
    title: 'Basket Sorter',
    subtitle: 'Sort Fruits by Color',
    icon: '🍓',
    accent: '#fb7185',
    tag: 'Sort',
    mount,
    unmount
  };
})();
