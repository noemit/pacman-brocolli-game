(() => {
  'use strict';

  const STORAGE_KEY = 'tappy_pet_state_v1';

  const SNACKS = [
    { id: 'cookie', emoji: '🍪', label: 'Cookie' },
    { id: 'berry', emoji: '🍓', label: 'Berry' },
    { id: 'donut', emoji: '🍩', label: 'Donut' },
    { id: 'broccoli', emoji: '🥦', label: 'Broccoli' },
    { id: 'cupcake', emoji: '🧁', label: 'Cupcake' },
    { id: 'boba', emoji: '🧋', label: 'Boba' }
  ];

  const SHOP_ITEMS = [
    { id: 'propeller', slot: 'hat', label: 'Propeller Hat', icon: '🧢', cost: 0 },
    { id: 'crown', slot: 'hat', label: 'Gold Crown', icon: '👑', cost: 25 },
    { id: 'broccoli', slot: 'hat', label: 'Broccoli Hat', icon: '🥦', cost: 20 },
    { id: 'glasses', slot: 'eyewear', label: 'Round Glasses', icon: '👓', cost: 0 },
    { id: 'cape', slot: 'cape', label: 'Hero Cape', icon: '🦸', cost: 30 },
    { id: 'wand', slot: 'item', label: 'Star Wand', icon: '🪄', cost: 35 },
    { id: 'beach', slot: 'scene', label: 'Sunny Beach', icon: '🏖️', cost: 0 },
    { id: 'meadow', slot: 'scene', label: 'Meadow Hills', icon: '🌼', cost: 25 },
    { id: 'clouds', slot: 'scene', label: 'Candy Clouds', icon: '☁️', cost: 30 }
  ];

  const DEFAULT_STATE = {
    happiness: 80,
    sparkles: 50,
    level: 1,
    xp: 20,
    sleeping: false,
    equipped: {
      hat: 'propeller',
      eyewear: 'glasses',
      cape: 'cape',
      item: 'wand',
      scene: 'beach'
    },
    unlocked: ['propeller', 'glasses', 'cape', 'wand', 'beach', 'night']
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(DEFAULT_STATE),
        ...parsed,
        equipped: { ...DEFAULT_STATE.equipped, ...(parsed.equipped || {}) },
        unlocked: Array.isArray(parsed.unlocked) ? parsed.unlocked : [...DEFAULT_STATE.unlocked]
      };
    } catch (_) {
      return structuredClone(DEFAULT_STATE);
    }
  }

  let state = loadState();
  let cleanup = null;
  let activeSparkleEl = null;

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function addSparkles(n = 1) {
    state.sparkles = Math.max(0, (state.sparkles || 0) + n);
    saveState();
    if (activeSparkleEl) activeSparkleEl.textContent = String(state.sparkles);
  }

  function gainXp(amount) {
    state.xp += amount;
    let leveledUp = false;
    while (state.xp >= 100) {
      state.xp -= 100;
      state.level += 1;
      leveledUp = true;
    }
    return leveledUp;
  }

  function buildSceneSvg(sceneName, sleeping) {
    const sc = sleeping ? 'night' : sceneName;
    if (sc === 'night') {
      return (
        '<svg class="tp-bg-svg" viewBox="0 0 360 360" preserveAspectRatio="xMidYMid slice">' +
          '<defs><linearGradient id="tp-night-g" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="#141e46"/><stop offset="68%" stop-color="#2c3e78"/><stop offset="100%" stop-color="#24315c"/>' +
          '</linearGradient></defs>' +
          '<rect width="360" height="360" fill="url(#tp-night-g)"/>' +
          '<circle cx="290" cy="68" r="24" fill="#fff5b8"/>' +
          '<circle cx="300" cy="62" r="20" fill="#182552"/>' +
          '<circle cx="62" cy="58" r="2.2" fill="#fff"/><circle cx="120" cy="44" r="1.8" fill="#ffe9f5"/>' +
          '<circle cx="210" cy="52" r="2.5" fill="#fff"/><circle cx="170" cy="96" r="1.6" fill="#fff"/>' +
          '<circle cx="88" cy="112" r="2" fill="#ffe9f5"/><circle cx="322" cy="122" r="1.8" fill="#fff"/>' +
          '<ellipse cx="180" cy="332" rx="220" ry="62" fill="#2c396b"/>' +
        '</svg>'
      );
    }
    if (sc === 'meadow') {
      return (
        '<svg class="tp-bg-svg" viewBox="0 0 360 360" preserveAspectRatio="xMidYMid slice">' +
          '<defs><linearGradient id="tp-mead-g" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="#76d7ff"/><stop offset="70%" stop-color="#c9f1ff"/><stop offset="100%" stop-color="#e3fbff"/>' +
          '</linearGradient></defs>' +
          '<rect width="360" height="360" fill="url(#tp-mead-g)"/>' +
          '<circle cx="72" cy="66" r="22" fill="#ffe066"/>' +
          '<ellipse cx="265" cy="72" rx="36" ry="16" fill="#fff" opacity="0.9"/>' +
          '<ellipse cx="292" cy="76" rx="22" ry="13" fill="#fff" opacity="0.9"/>' +
          '<ellipse cx="110" cy="292" rx="200" ry="70" fill="#8ce97f"/>' +
          '<ellipse cx="260" cy="316" rx="210" ry="75" fill="#6ad464"/>' +
          '<circle cx="76" cy="288" r="5" fill="#ff8ec6"/><circle cx="290" cy="295" r="5" fill="#ffd166"/>' +
        '</svg>'
      );
    }
    if (sc === 'clouds') {
      return (
        '<svg class="tp-bg-svg" viewBox="0 0 360 360" preserveAspectRatio="xMidYMid slice">' +
          '<defs><linearGradient id="tp-cld-g" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="#c79bff"/><stop offset="65%" stop-color="#ffc2e2"/><stop offset="100%" stop-color="#ffe7f3"/>' +
          '</linearGradient></defs>' +
          '<rect width="360" height="360" fill="url(#tp-cld-g)"/>' +
          '<ellipse cx="90" cy="115" rx="44" ry="18" fill="#fff" opacity="0.8"/>' +
          '<ellipse cx="280" cy="86" rx="38" ry="16" fill="#fff" opacity="0.75"/>' +
          '<ellipse cx="90" cy="318" rx="135" ry="52" fill="#fff6fb"/>' +
          '<ellipse cx="265" cy="322" rx="145" ry="56" fill="#ffffff"/>' +
          '<ellipse cx="180" cy="336" rx="170" ry="44" fill="#fff2fa"/>' +
        '</svg>'
      );
    }
    // Default: sunny beach matching reference
    return (
      '<svg class="tp-bg-svg" viewBox="0 0 360 360" preserveAspectRatio="xMidYMid slice">' +
        '<defs><linearGradient id="tp-sky-g" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="#0584ff"/><stop offset="62%" stop-color="#2bb5ff"/><stop offset="100%" stop-color="#69d2ff"/>' +
        '</linearGradient></defs>' +
        '<rect width="360" height="225" fill="url(#tp-sky-g)"/>' +
        '<rect y="200" width="360" height="65" fill="#1b6dc1"/>' +
        '<ellipse cx="52" cy="204" rx="40" ry="7" fill="#f7db94"/>' +
        '<path d="M52 200 Q54 176 58 164" stroke="#7c5230" stroke-width="4" fill="none" stroke-linecap="round"/>' +
        '<path d="M58 164 Q40 156 34 166 M58 164 Q56 146 68 152 M58 164 Q76 158 80 170" stroke="#228b3d" stroke-width="4.5" fill="none" stroke-linecap="round"/>' +
        '<path d="M0 248 Q180 232 360 248 L360 360 L0 360 Z" fill="#ebd6a2"/>' +
        '<path d="M0 248 Q180 236 360 248" stroke="#fff4d6" stroke-width="4" fill="none" opacity="0.7"/>' +
        '<g class="tp-crab" transform="translate(296, 250)">' +
          '<ellipse cx="0" cy="0" rx="13" ry="9" fill="#ff5e3a"/>' +
          '<circle cx="-5" cy="-10" r="2.5" fill="#fff"/><circle cx="5" cy="-10" r="2.5" fill="#fff"/>' +
          '<circle cx="-5" cy="-10" r="1.2" fill="#142a42"/><circle cx="5" cy="-10" r="1.2" fill="#142a42"/>' +
          '<path d="M-12 2 L-19 7 M-11 5 L-17 10 M12 2 L19 7 M11 5 L17 10" stroke="#ff5e3a" stroke-width="2.4" stroke-linecap="round"/>' +
        '</g>' +
      '</svg>'
    );
  }

  function buildTappyCharacterSvg(eq, mood) {
    const isSleep = mood === 'sleep';
    const isEat = mood === 'eat';
    const isHappy = mood === 'happy' || mood === 'celebrate';

    const capeSvg = eq.cape === 'cape'
      ? '<path d="M36 96 Q24 140 34 156 L146 156 Q156 140 144 96 Z" fill="#d92b3a" stroke="#9e1925" stroke-width="3"/>' +
        '<path d="M48 96 Q90 112 132 96" stroke="#c0202e" stroke-width="5" fill="none"/>' +
        '<circle cx="90" cy="106" r="6" fill="#ffd166" stroke="#c98a18" stroke-width="1.5"/>'
      : '';

    const wandSvg = eq.item === 'wand'
      ? '<g transform="translate(136, 72) rotate(12)">' +
          '<rect x="-2.5" y="10" width="5" height="46" rx="2.5" fill="#6b4423"/>' +
          '<polygon points="0,-12 4,-3 14,-3 6,3 9,12 0,6 -9,12 -6,3 -14,-3 -4,-3" fill="#ffe66d" stroke="#f4b942" stroke-width="1.5"/>' +
        '</g>'
      : '';

    let hatSvg = '';
    if (eq.hat === 'propeller') {
      hatSvg =
        '<g transform="translate(90, 34)">' +
          '<path d="M-30 12 A30 26 0 0 1 30 12 Z" fill="#ff4d5a"/>' +
          '<path d="M-16 12 A16 25 0 0 1 0 -14 L0 12 Z" fill="#ffd166"/>' +
          '<path d="M0 -14 A16 25 0 0 1 16 12 L0 12 Z" fill="#2980ff"/>' +
          '<rect x="-32" y="10" width="64" height="6" rx="3" fill="#e63946"/>' +
          '<rect x="-2" y="-21" width="4" height="8" rx="2" fill="#142a42"/>' +
          '<ellipse cx="-11" cy="-21" rx="11" ry="3.5" fill="#2980ff"/>' +
          '<ellipse cx="11" cy="-21" rx="11" ry="3.5" fill="#ffd166"/>' +
          '<circle cx="0" cy="-21" r="3" fill="#ff4d5a"/>' +
        '</g>';
    } else if (eq.hat === 'crown') {
      hatSvg =
        '<g transform="translate(90, 34)">' +
          '<polygon points="-24,10 -28,-12 -12,0 0,-16 12,0 28,-12 24,10" fill="#ffd166" stroke="#d49117" stroke-width="2.5" stroke-linejoin="round"/>' +
          '<circle cx="0" cy="2" r="3.5" fill="#ff5e92"/>' +
        '</g>';
    } else if (eq.hat === 'broccoli') {
      hatSvg =
        '<g transform="translate(90, 32)">' +
          '<rect x="-6" y="0" width="12" height="14" rx="4" fill="#90e072"/>' +
          '<circle cx="-12" cy="-6" r="11" fill="#3bb54a"/>' +
          '<circle cx="12" cy="-6" r="11" fill="#3bb54a"/>' +
          '<circle cx="0" cy="-12" r="13" fill="#4cd45c"/>' +
        '</g>';
    }

    const eyesSvg = isSleep
      ? '<path d="M58 84 Q68 92 78 84" stroke="#142a42" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
        '<path d="M102 84 Q112 92 122 84" stroke="#142a42" stroke-width="3.5" fill="none" stroke-linecap="round"/>'
      : isHappy
        ? '<path d="M58 84 Q68 74 78 84" stroke="#142a42" stroke-width="3.8" fill="none" stroke-linecap="round"/>' +
          '<path d="M102 84 Q112 74 122 84" stroke="#142a42" stroke-width="3.8" fill="none" stroke-linecap="round"/>'
        : '<circle cx="68" cy="82" r="14" fill="#fff"/>' +
          '<circle cx="112" cy="82" r="14" fill="#fff"/>' +
          '<circle cx="71" cy="83" r="8" fill="#2c2c34"/>' +
          '<circle cx="109" cy="83" r="8" fill="#2c2c34"/>' +
          '<circle cx="74" cy="79" r="3" fill="#fff"/>' +
          '<circle cx="112" cy="79" r="3" fill="#fff"/>';

    const glassesSvg = eq.eyewear === 'glasses'
      ? '<g fill="none" stroke="#6b4423" stroke-width="3.5">' +
          '<circle cx="68" cy="82" r="17"/><circle cx="112" cy="82" r="17"/>' +
          '<line x1="85" y1="82" x2="95" y2="82"/>' +
          '<line x1="36" y1="78" x2="51" y2="81"/><line x1="129" y1="81" x2="144" y2="78"/>' +
        '</g>'
      : '';

    const mouthSvg = isSleep
      ? '<ellipse cx="90" cy="108" rx="5" ry="4" fill="#142a42"/>'
      : isEat
        ? '<ellipse cx="90" cy="112" rx="13" ry="11" fill="#8b1d3d"/><ellipse cx="90" cy="117" rx="8" ry="4" fill="#ff7aa2"/>'
        : '<path d="M74 106 Q90 118 106 106" stroke="#142a42" stroke-width="4" fill="none" stroke-linecap="round"/>';

    const blanketSvg = isSleep
      ? '<path d="M34 114 Q90 102 146 114 L144 152 Q90 162 36 152 Z" fill="#a88bff" opacity="0.92"/>' +
        '<path d="M34 114 Q90 102 146 114" stroke="#ffffff" stroke-width="5" fill="none" opacity="0.65"/>'
      : '';

    return (
      '<svg class="tp-char-svg" viewBox="0 0 180 175">' +
        capeSvg +
        '<ellipse cx="64" cy="154" rx="15" ry="8" fill="#00b4d8"/>' +
        '<ellipse cx="116" cy="154" rx="15" ry="8" fill="#00b4d8"/>' +
        '<ellipse cx="32" cy="108" rx="10" ry="14" transform="rotate(20 32 108)" fill="#00c8f8"/>' +
        '<ellipse cx="148" cy="108" rx="10" ry="14" transform="rotate(-20 148 108)" fill="#00c8f8"/>' +
        wandSvg +
        '<ellipse cx="90" cy="96" rx="58" ry="54" fill="#17d4ff"/>' +
        '<ellipse cx="70" cy="64" rx="18" ry="10" transform="rotate(-20 70 64)" fill="#6ae8ff" opacity="0.55"/>' +
        '<ellipse cx="52" cy="98" rx="9" ry="5" fill="#ff8eb8" opacity="0.55"/>' +
        '<ellipse cx="128" cy="98" rx="9" ry="5" fill="#ff8eb8" opacity="0.55"/>' +
        eyesSvg +
        glassesSvg +
        mouthSvg +
        blanketSvg +
        hatSvg +
      '</svg>'
    );
  }

  function mount(container) {
    unmount();
    const Audio = window.TappyAudio;
    let openPanel = null; // 'feed' | 'shop' | null
    let mood = state.sleeping ? 'sleep' : 'idle';
    let moodTimer = 0;

    container.innerHTML =
      '<div class="tp-card">' +
        '<div class="tp-scene" id="tp-scene">' +
          '<div class="tp-bg" id="tp-bg"></div>' +
          '<div class="tp-hud">' +
            '<div class="tp-happy-pill">' +
              '<span class="tp-heart">💗</span>' +
              '<div class="tp-segments" id="tp-segments">' +
                '<span></span><span></span><span></span><span></span><span></span>' +
              '</div>' +
            '</div>' +
            '<div class="tp-meta-pills">' +
              '<span class="tp-pill">✨ <b id="tp-sparkles">' + state.sparkles + '</b></span>' +
              '<span class="tp-pill">Level <b id="tp-level">' + state.level + '</b></span>' +
            '</div>' +
          '</div>' +
          '<div class="tp-stage-center">' +
            '<button type="button" class="tp-pet-btn" id="tp-pet-btn" aria-label="Pet Tappy">' +
              '<div class="tp-char-wrap" id="tp-char-wrap"></div>' +
            '</button>' +
            '<div class="tp-fx-layer" id="tp-fx-layer"></div>' +
            '<div class="tp-zzz' + (state.sleeping ? '' : ' hidden') + '" id="tp-zzz">Zzz…</div>' +
          '</div>' +
          '<div class="tp-drawer hidden" id="tp-feed-drawer">' +
            '<div class="tp-drawer-title">Pick a snack for Tappy</div>' +
            '<div class="tp-snack-row" id="tp-snack-row"></div>' +
          '</div>' +
          '<div class="tp-drawer tp-shop-drawer hidden" id="tp-shop-drawer">' +
            '<div class="tp-shop-head"><span>Tappy Wardrobe</span><button type="button" class="tp-close-x" id="tp-shop-close">✕</button></div>' +
            '<div class="tp-shop-grid" id="tp-shop-grid"></div>' +
          '</div>' +
          '<div class="tp-dock">' +
            '<button type="button" class="tp-act" data-act="feed"><span class="tp-act-ico c-feed">🍽️</span><span>Feed</span></button>' +
            '<button type="button" class="tp-act" data-act="hug"><span class="tp-act-ico c-hug">💕</span><span>Hug</span></button>' +
            '<button type="button" class="tp-act" data-act="celebrate"><span class="tp-act-ico c-cel">🎉</span><span>Party</span></button>' +
            '<button type="button" class="tp-act" data-act="sleep"><span class="tp-act-ico c-slp" id="tp-sleep-ico">' + (state.sleeping ? '☀️' : '🌙') + '</span><span id="tp-sleep-lbl">' + (state.sleeping ? 'Wake' : 'Sleep') + '</span></button>' +
            '<button type="button" class="tp-act" data-act="shop"><span class="tp-act-ico c-shop">🛍️</span><span>Shop</span></button>' +
          '</div>' +
        '</div>' +
      '</div>';

    const bgEl = container.querySelector('#tp-bg');
    const charWrap = container.querySelector('#tp-char-wrap');
    const petBtn = container.querySelector('#tp-pet-btn');
    const fxLayer = container.querySelector('#tp-fx-layer');
    const zzzEl = container.querySelector('#tp-zzz');
    const segEls = container.querySelectorAll('#tp-segments span');
    const sparklesEl = container.querySelector('#tp-sparkles');
    const levelEl = container.querySelector('#tp-level');
    const feedDrawer = container.querySelector('#tp-feed-drawer');
    const snackRow = container.querySelector('#tp-snack-row');
    const shopDrawer = container.querySelector('#tp-shop-drawer');
    const shopGrid = container.querySelector('#tp-shop-grid');
    const sleepIco = container.querySelector('#tp-sleep-ico');
    const sleepLbl = container.querySelector('#tp-sleep-lbl');
    activeSparkleEl = sparklesEl;

    function renderHud() {
      const filled = Math.max(1, Math.min(5, Math.ceil(state.happiness / 20)));
      segEls.forEach((el, i) => el.classList.toggle('on', i < filled));
      sparklesEl.textContent = String(state.sparkles);
      levelEl.textContent = String(state.level);
      sleepIco.textContent = state.sleeping ? '☀️' : '🌙';
      sleepLbl.textContent = state.sleeping ? 'Wake' : 'Sleep';
      zzzEl.classList.toggle('hidden', !state.sleeping);
    }

    function renderCharacter() {
      bgEl.innerHTML = buildSceneSvg(state.equipped.scene, state.sleeping);
      charWrap.innerHTML = buildTappyCharacterSvg(state.equipped, mood);
    }

    function setMood(nextMood, duration = 0) {
      if (moodTimer) {
        clearTimeout(moodTimer);
        moodTimer = 0;
      }
      mood = nextMood;
      renderCharacter();
      if (duration > 0) {
        moodTimer = setTimeout(() => {
          mood = state.sleeping ? 'sleep' : 'idle';
          renderCharacter();
        }, duration);
      }
    }

    function spawnFx(items) {
      items.forEach((emoji, i) => {
        const el = document.createElement('span');
        el.className = 'tp-fx-item';
        el.textContent = emoji;
        el.style.setProperty('--fx-x', ((i - (items.length - 1) / 2) * 26 + (Math.random() - 0.5) * 18) + 'px');
        el.style.animationDelay = (i * 45) + 'ms';
        fxLayer.appendChild(el);
        setTimeout(() => el.remove(), 950);
      });
    }

    function bouncePet(cls = 'is-bounce') {
      petBtn.classList.remove('is-bounce', 'is-squish');
      void petBtn.offsetWidth;
      petBtn.classList.add(cls);
    }

    function renderShop() {
      shopGrid.innerHTML = '';
      SHOP_ITEMS.forEach((item) => {
        const unlocked = state.unlocked.includes(item.id);
        const equipped = state.equipped[item.slot] === item.id;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tp-shop-item' + (equipped ? ' is-eq' : '');
        btn.innerHTML =
          '<span class="tp-si-ico">' + item.icon + '</span>' +
          '<span class="tp-si-name">' + item.label + '</span>' +
          '<span class="tp-si-cost">' + (equipped ? 'On' : unlocked ? 'Wear' : '✨ ' + item.cost) + '</span>';
        btn.addEventListener('click', () => {
          if (unlocked) {
            if (item.slot !== 'scene' && equipped) {
              state.equipped[item.slot] = '';
            } else {
              state.equipped[item.slot] = item.id;
            }
            Audio.uiTap();
            saveState();
            renderCharacter();
            renderShop();
          } else if (state.sparkles >= item.cost) {
            state.sparkles -= item.cost;
            state.unlocked.push(item.id);
            state.equipped[item.slot] = item.id;
            Audio.celebrate();
            saveState();
            renderHud();
            renderCharacter();
            renderShop();
          } else {
            Audio.switchClick(false, false);
          }
        });
        shopGrid.appendChild(btn);
      });
    }

    SNACKS.forEach((snack) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tp-snack-btn';
      btn.innerHTML = '<span>' + snack.emoji + '</span><small>' + snack.label + '</small>';
      btn.addEventListener('click', () => {
        if (state.sleeping) {
          state.sleeping = false;
        }
        state.happiness = Math.min(100, state.happiness + 14);
        state.sparkles += 3;
        const lvlUp = gainXp(15);
        saveState();
        renderHud();
        setMood('eat', 780);
        bouncePet('is-squish');
        spawnFx([snack.emoji, '✨', '💗']);
        Audio.chomp();
        if (lvlUp) {
          setTimeout(() => {
            Audio.celebrate();
            spawnFx(['🌟', '🎉', '🌟']);
          }, 260);
        }
      });
      snackRow.appendChild(btn);
    });

    function toggleDrawer(which) {
      openPanel = openPanel === which ? null : which;
      feedDrawer.classList.toggle('hidden', openPanel !== 'feed');
      shopDrawer.classList.toggle('hidden', openPanel !== 'shop');
      if (openPanel === 'shop') renderShop();
    }

    petBtn.addEventListener('click', () => {
      if (state.sleeping) {
        state.sleeping = false;
        Audio.lullaby(false);
      } else {
        Audio.giggle();
      }
      state.happiness = Math.min(100, state.happiness + 3);
      state.sparkles += 1;
      saveState();
      renderHud();
      setMood('happy', 650);
      bouncePet('is-squish');
      spawnFx(['💗', '✨']);
    });

    container.querySelector('#tp-shop-close').addEventListener('click', () => {
      Audio.uiTap();
      toggleDrawer(null);
    });

    container.querySelectorAll('.tp-act').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.act;
        if (act === 'feed') {
          Audio.uiTap();
          toggleDrawer('feed');
        } else if (act === 'shop') {
          Audio.uiTap();
          toggleDrawer('shop');
        } else if (act === 'hug') {
          toggleDrawer(null);
          state.sleeping = false;
          state.happiness = Math.min(100, state.happiness + 10);
          state.sparkles += 2;
          gainXp(10);
          saveState();
          renderHud();
          setMood('happy', 850);
          bouncePet('is-squish');
          spawnFx(['💕', '💗', '💕']);
          Audio.giggle();
        } else if (act === 'celebrate') {
          toggleDrawer(null);
          state.sleeping = false;
          state.happiness = Math.min(100, state.happiness + 8);
          state.sparkles += 2;
          gainXp(8);
          saveState();
          renderHud();
          setMood('celebrate', 1000);
          bouncePet('is-bounce');
          spawnFx(['🎉', '⭐', '✨', '🎊']);
          Audio.celebrate();
        } else if (act === 'sleep') {
          toggleDrawer(null);
          state.sleeping = !state.sleeping;
          saveState();
          renderHud();
          setMood(state.sleeping ? 'sleep' : 'idle', 0);
          Audio.lullaby(state.sleeping);
        }
      });
    });

    renderHud();
    renderCharacter();

    cleanup = () => {
      if (moodTimer) clearTimeout(moodTimer);
      activeSparkleEl = null;
      container.innerHTML = '';
    };
  }

  function unmount() {
    if (cleanup) {
      cleanup();
      cleanup = null;
    }
  }

  window.TappyPet = { mount, unmount, addSparkles };
})();
