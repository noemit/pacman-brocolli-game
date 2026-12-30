(() => {
  'use strict';

  window.TappyGames = window.TappyGames || {};
  let cleanup = null;

  const SETS = [
    ['🍓', '🍌', '🫐'],
    ['⭐', '🌙', '☀️'],
    ['🐱', '🐶', '🐰'],
    ['🌸', '🍀', '🦋'],
    ['🔴', '🟡', '🔵']
  ];

  function mount(container) {
    unmount();
    const Audio = window.TappyAudio;
    let streak = 0;
    let answer = '🍓';
    let locked = false;

    container.innerHTML =
      '<div class="mini-wrap train-game">' +
        '<div class="mini-toolbar">' +
          '<span class="stat-pill" id="pt-streak">Streak: <b>0</b></span>' +
          '<span class="mini-hint">Pick the next train car!</span>' +
        '</div>' +
        '<div class="train-arena">' +
          '<div class="train-track" id="pt-track"></div>' +
          '<div class="train-choices" id="pt-choices"></div>' +
        '</div>' +
      '</div>';

    const track = container.querySelector('#pt-track');
    const choicesEl = container.querySelector('#pt-choices');
    const streakEl = container.querySelector('#pt-streak b');

    function nextPuzzle() {
      locked = false;
      const set = SETS[Math.floor(Math.random() * SETS.length)];
      const a = set[0], b = set[1], c = set[2];
      const useABAB = Math.random() < 0.6;
      const seq = useABAB ? [a, b, a, b, a] : [a, b, c, a, b];
      answer = useABAB ? b : c;

      track.innerHTML = '<div class="train-engine">🚂</div>';
      seq.forEach((sym) => {
        const car = document.createElement('div');
        car.className = 'train-car';
        car.textContent = sym;
        track.appendChild(car);
      });
      const blank = document.createElement('div');
      blank.className = 'train-car is-blank';
      blank.id = 'pt-blank';
      blank.textContent = '?';
      track.appendChild(blank);

      const opts = [...set].sort(() => Math.random() - 0.5);
      choicesEl.innerHTML = '';
      opts.forEach((sym) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'train-opt';
        btn.textContent = sym;
        btn.addEventListener('click', () => {
          if (locked) return;
          if (sym === answer) {
            locked = true;
            streak++;
            streakEl.textContent = String(streak);
            blank.textContent = sym;
            blank.classList.remove('is-blank');
            blank.classList.add('is-right');
            Audio.chime(streak);
            if (streak % 3 === 0 && window.TappyPet) window.TappyPet.addSparkles(1);
            setTimeout(() => {
              if (track.isConnected) nextPuzzle();
            }, 650);
          } else {
            streak = 0;
            streakEl.textContent = '0';
            btn.classList.add('is-wrong');
            Audio.switchClick(false, false);
            setTimeout(() => btn.classList.remove('is-wrong'), 260);
          }
        });
        choicesEl.appendChild(btn);
      });
    }

    nextPuzzle();

    cleanup = () => {
      container.innerHTML = '';
    };
  }

  function unmount() {
    if (cleanup) { cleanup(); cleanup = null; }
  }

  window.TappyGames['pattern-train'] = {
    id: 'pattern-train',
    title: 'Pattern Train',
    subtitle: 'Finish the Train Pattern',
    icon: '🚂',
    accent: '#ff9a62',
    tag: 'Logic',
    mount,
    unmount
  };
})();
