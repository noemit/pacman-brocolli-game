(() => {
  'use strict';

  const Audio = window.TappyAudio;
  const G = window.TappyGames || {};

  const GAMES = [
    G['bubble-pop'],
    G['zipper'],
    G['zen-pond'],
    G['ball-pit'],
    G['color-mix'],
    G['magna-beads'],
    G['kinetic-sand'],
    G['bubble-bath'],
    G['xylophone'],
    G['wind-chimes'],
    G['abacus'],
    G['pattern-train'],
    G['butterfly-garden'],
    G['aquarium'],
    G['fruit-sorter'],
    G['balloon-pump'],
    G['switches'],
    G['keyboard'],
    G['dial'],
    G['cracker'],
    G['color-swipe'],
    {
      id: 'broccoli-pac',
      title: 'Broccoli Pac-Man',
      subtitle: '1P or 2P Split · Dodge your gas',
      icon: '🥦',
      accent: '#3bb54a',
      tag: 'Arcade',
      mount(container) {
        if (window.BroccoliPac) window.BroccoliPac.mount(container);
      },
      unmount() {
        if (window.BroccoliPac) window.BroccoliPac.unmount();
      }
    }
  ].filter(Boolean);

  const homeView = document.getElementById('home-view');
  const stageView = document.getElementById('stage-view');
  const petSlot = document.getElementById('tappy-pet-slot');
  const gameGrid = document.getElementById('game-grid');
  const stageHost = document.getElementById('stage-host');
  const stageTitle = document.getElementById('stage-title');
  const backBtn = document.getElementById('back-btn');
  const muteHome = document.getElementById('mute-home');
  const muteStage = document.getElementById('mute-stage');

  let activeGame = null;

  function syncMuteButtons(muted) {
    const icon = muted ? '🔇' : '🔊';
    muteHome.textContent = icon;
    muteStage.textContent = icon;
    muteHome.setAttribute('aria-pressed', muted ? 'true' : 'false');
    muteStage.setAttribute('aria-pressed', muted ? 'true' : 'false');
  }

  Audio.onMuteChange(syncMuteButtons);
  syncMuteButtons(Audio.isMuted());

  muteHome.addEventListener('click', () => Audio.toggleMute());
  muteStage.addEventListener('click', () => Audio.toggleMute());

  function mountPet() {
    if (window.TappyPet && petSlot) {
      window.TappyPet.mount(petSlot);
    }
  }

  function renderGrid() {
    gameGrid.innerHTML = '';
    for (const game of GAMES) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'game-card';
      card.dataset.gameId = game.id;
      card.style.setProperty('--card-accent', game.accent || '#56b4ff');
      card.innerHTML =
        '<div class="card-top">' +
          '<span class="card-icon">' + game.icon + '</span>' +
          '<span class="card-arrow">→</span>' +
        '</div>' +
        '<div class="card-body">' +
          '<div class="card-title">' + game.title + '</div>' +
          '<div class="card-sub">' + game.subtitle + '</div>' +
        '</div>';
      card.addEventListener('click', () => {
        Audio.uiTap();
        openGame(game.id, true);
      });
      gameGrid.appendChild(card);
    }
  }

  function closeGame(pushHash = false) {
    if (activeGame) {
      try { activeGame.unmount(); } catch (_) {}
      activeGame = null;
    }
    stageHost.innerHTML = '';
    stageView.classList.add('hidden');
    stageView.classList.remove('is-dark-stage');
    homeView.classList.remove('hidden');
    mountPet();
    if (pushHash && location.hash && location.hash !== '#dev') {
      history.replaceState(null, '', location.pathname + location.search);
    }
  }

  function openGame(id, pushHash = false) {
    const game = GAMES.find((g) => g.id === id);
    if (!game) {
      closeGame(false);
      return;
    }
    if (window.TappyPet) window.TappyPet.unmount();
    if (activeGame) {
      try { activeGame.unmount(); } catch (_) {}
    }
    activeGame = game;
    stageTitle.textContent = game.icon + ' ' + game.title;
    stageView.classList.toggle('is-dark-stage', id === 'broccoli-pac' || id === 'zen-pond');
    homeView.classList.add('hidden');
    stageView.classList.remove('hidden');
    stageHost.innerHTML = '';
    game.mount(stageHost, { audio: Audio });
    if (pushHash && location.hash !== '#' + game.id) {
      location.hash = game.id;
    }
  }

  backBtn.addEventListener('click', () => {
    Audio.uiTap();
    closeGame(true);
  });

  window.addEventListener('hashchange', () => {
    const id = location.hash.replace(/^#/, '');
    if (!id || id === 'dev') {
      closeGame(false);
    } else if (!activeGame || activeGame.id !== id) {
      openGame(id, false);
    }
  });

  renderGrid();
  mountPet();

  const initialId = location.hash.replace(/^#/, '');
  if (initialId && initialId !== 'dev') {
    openGame(initialId, false);
  }
})();
