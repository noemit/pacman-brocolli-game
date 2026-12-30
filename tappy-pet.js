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
    { id: 'propeller', slot: 'hat', label: 'Propeller', icon: '🧢', cost: 0 },
    { id: 'crown', slot: 'hat', label: 'Crown', icon: '👑', cost: 25 },
    { id: 'broccoli', slot: 'hat', label: 'Broccoli', icon: '🥦', cost: 20 },
    { id: 'glasses', slot: 'eyewear', label: 'Glasses', icon: '👓', cost: 0 },
    { id: 'cape', slot: 'cape', label: 'Hero Cape', icon: '🦸', cost: 30 },
    { id: 'wand', slot: 'item', label: 'Star Wand', icon: '🪄', cost: 35 },
    { id: 'beach', slot: 'scene', label: 'Sky Aura', icon: '🏖️', cost: 0 },
    { id: 'meadow', slot: 'scene', label: 'Mint Aura', icon: '🌼', cost: 25 },
    { id: 'clouds', slot: 'scene', label: 'Lilac Aura', icon: '☁️', cost: 30 }
  ];

  const AURA_COLORS = {
    beach: '#dff2ff',
    meadow: '#e3fae9',
    clouds: '#f1e7ff',
    night: '#dfe3ff'
  };

  const DEFAULT_STATE = {
    happiness: 80,
    fullness: 65,
    energy: 80,
    sparkles: 50,
    level: 1,
    xp: 20,
    sleeping: false,
    lastTick: Date.now(),
    equipped: {
      hat: 'propeller',
      eyewear: 'glasses',
      cape: 'cape',
      item: 'wand',
      scene: 'clouds'
    },
    unlocked: ['propeller', 'glasses', 'cape', 'wand', 'beach', 'clouds', 'night']
  };

  function clamp(v, min = 0, max = 100) {
    return Math.max(min, Math.min(max, v));
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(DEFAULT_STATE),
        ...parsed,
        fullness: typeof parsed.fullness === 'number' ? parsed.fullness : DEFAULT_STATE.fullness,
        energy: typeof parsed.energy === 'number' ? parsed.energy : DEFAULT_STATE.energy,
        lastTick: typeof parsed.lastTick === 'number' ? parsed.lastTick : Date.now(),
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
    state.lastTick = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function applyElapsedDecay() {
    const now = Date.now();
    const mins = Math.max(0, Math.min(180, (now - (state.lastTick || now)) / 60000));
    if (mins < 0.05) return;
    if (state.sleeping) {
      state.energy = clamp(state.energy + mins * 12, 0, 100);
      state.fullness = clamp(state.fullness - mins * 0.6, 15, 100);
      if (state.energy >= 100) state.sleeping = false;
    } else {
      state.fullness = clamp(state.fullness - mins * 1.5, 15, 100);
      state.energy = clamp(state.energy - mins * 1.2, 15, 100);
      state.happiness = clamp(state.happiness - mins * 0.8, 15, 100);
    }
    state.lastTick = now;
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

  function buildTappyCharacterSvg(eq, mood) {
    const isSleep = mood === 'sleep';
    const isEat = mood === 'eat';
    const isHappy = mood === 'happy' || mood === 'celebrate';
    const isTired = mood === 'tired';

    const capeSvg = eq.cape === 'cape'
      ? '<path d="M36 96 Q24 140 34 156 L146 156 Q156 140 144 96 Z" fill="#ef4444" stroke="#dc2626" stroke-width="2.5"/>' +
        '<path d="M48 96 Q90 112 132 96" stroke="#b91c1c" stroke-width="5" fill="none"/>' +
        '<circle cx="90" cy="106" r="6" fill="#ffd166" stroke="#d97706" stroke-width="1.5"/>'
      : '';

    const wandSvg = eq.item === 'wand'
      ? '<g transform="translate(136, 72) rotate(12)">' +
          '<rect x="-2.5" y="10" width="5" height="46" rx="2.5" fill="#7c5230"/>' +
          '<polygon points="0,-12 4,-3 14,-3 6,3 9,12 0,6 -9,12 -6,3 -14,-3 -4,-3" fill="#fde047" stroke="#eab308" stroke-width="1.5"/>' +
        '</g>'
      : '';

    let hatSvg = '';
    if (eq.hat === 'propeller') {
      hatSvg =
        '<g transform="translate(90, 34)">' +
          '<path d="M-30 12 A30 26 0 0 1 30 12 Z" fill="#ff4d5a"/>' +
          '<path d="M-16 12 A16 25 0 0 1 0 -14 L0 12 Z" fill="#ffd166"/>' +
          '<path d="M0 -14 A16 25 0 0 1 16 12 L0 12 Z" fill="#1cb0f6"/>' +
          '<rect x="-32" y="10" width="64" height="6" rx="3" fill="#e63946"/>' +
          '<rect x="-2" y="-21" width="4" height="8" rx="2" fill="#2b2d42"/>' +
          '<ellipse cx="-11" cy="-21" rx="11" ry="3.5" fill="#1cb0f6"/>' +
          '<ellipse cx="11" cy="-21" rx="11" ry="3.5" fill="#ffd166"/>' +
          '<circle cx="0" cy="-21" r="3" fill="#ff4d5a"/>' +
        '</g>';
    } else if (eq.hat === 'crown') {
      hatSvg =
        '<g transform="translate(90, 34)">' +
          '<polygon points="-24,10 -28,-12 -12,0 0,-16 12,0 28,-12 24,10" fill="#ffd166" stroke="#eab308" stroke-width="2.5" stroke-linejoin="round"/>' +
          '<circle cx="0" cy="2" r="3.5" fill="#ff5e92"/>' +
        '</g>';
    } else if (eq.hat === 'broccoli') {
      hatSvg =
        '<g transform="translate(90, 32)">' +
          '<rect x="-6" y="0" width="12" height="14" rx="4" fill="#86efac"/>' +
          '<circle cx="-12" cy="-6" r="11" fill="#46a302"/>' +
          '<circle cx="12" cy="-6" r="11" fill="#46a302"/>' +
          '<circle cx="0" cy="-12" r="13" fill="#58cc02"/>' +
        '</g>';
    }

    const eyesSvg = isSleep
      ? '<path d="M58 84 Q68 92 78 84" stroke="#2b2d42" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
        '<path d="M102 84 Q112 92 122 84" stroke="#2b2d42" stroke-width="3.5" fill="none" stroke-linecap="round"/>'
      : isHappy
        ? '<path d="M58 84 Q68 74 78 84" stroke="#2b2d42" stroke-width="3.8" fill="none" stroke-linecap="round"/>' +
          '<path d="M102 84 Q112 74 122 84" stroke="#2b2d42" stroke-width="3.8" fill="none" stroke-linecap="round"/>'
        : isTired
          ? '<circle cx="68" cy="84" r="13" fill="#fff"/><circle cx="112" cy="84" r="13" fill="#fff"/>' +
            '<circle cx="69" cy="86" r="7" fill="#2b2d42"/><circle cx="111" cy="86" r="7" fill="#2b2d42"/>' +
            '<path d="M55 78 L81 81" stroke="#00b4d8" stroke-width="5" stroke-linecap="round"/>' +
            '<path d="M99 81 L125 78" stroke="#00b4d8" stroke-width="5" stroke-linecap="round"/>'
          : '<circle cx="68" cy="82" r="14" fill="#fff"/>' +
            '<circle cx="112" cy="82" r="14" fill="#fff"/>' +
            '<circle cx="71" cy="83" r="8" fill="#2b2d42"/>' +
            '<circle cx="109" cy="83" r="8" fill="#2b2d42"/>' +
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
      ? '<ellipse cx="90" cy="108" rx="5" ry="4" fill="#2b2d42"/>'
      : isEat
        ? '<ellipse cx="90" cy="112" rx="13" ry="11" fill="#9f1239"/><ellipse cx="90" cy="117" rx="8" ry="4" fill="#fb7185"/>'
        : isTired
          ? '<path d="M78 109 Q90 104 102 109" stroke="#2b2d42" stroke-width="3.5" fill="none" stroke-linecap="round"/>'
          : '<path d="M74 106 Q90 118 106 106" stroke="#2b2d42" stroke-width="4" fill="none" stroke-linecap="round"/>';

    const blanketSvg = isSleep
      ? '<path d="M34 114 Q90 102 146 114 L144 152 Q90 162 36 152 Z" fill="#a78bfa" opacity="0.92"/>' +
        '<path d="M34 114 Q90 102 146 114" stroke="#ffffff" stroke-width="5" fill="none" opacity="0.7"/>'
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
    applyElapsedDecay();
    const Audio = window.TappyAudio;
    let openPanel = null; // 'feed' | 'shop' | null
    let mood = state.sleeping ? 'sleep' : (state.energy <= 25 ? 'tired' : 'idle');
    let moodTimer = 0;

    function getIdleSpeech() {
      if (state.sleeping) return 'Zzz… sweet dreams!';
      if (state.energy <= 25) return "Yawn… I'm getting sleepy 😴";
      if (state.fullness <= 25) return 'My tummy is rumbling… snack? 🍪';
      if (state.fullness >= 95) return "So full & happy! Let's play!";
      return "Hi! I'm Tappy, ready to play?";
    }

    container.innerHTML =
      '<div class="tp-hero" id="tp-hero">' +
        '<div class="tp-top-pills">' +
          '<span class="tp-pill">✨ <b id="tp-sparkles">' + state.sparkles + '</b></span>' +
          '<span class="tp-pill">Lv <b id="tp-level">' + state.level + '</b></span>' +
        '</div>' +
        '<div class="tp-speech" id="tp-speech">' + getIdleSpeech() + '</div>' +
        '<div class="tp-stage-center">' +
          '<svg class="tp-arc-svg" viewBox="0 0 260 155" aria-hidden="true">' +
            '<path class="tp-arc-track" d="M 28 138 A 104 104 0 0 1 232 138" fill="none" stroke-width="10" stroke-linecap="round"/>' +
            '<path class="tp-arc-fill" id="tp-arc-fill" d="M 28 138 A 104 104 0 0 1 232 138" fill="none" stroke-width="10" stroke-linecap="round"/>' +
          '</svg>' +
          '<button type="button" class="tp-pet-btn" id="tp-pet-btn" aria-label="Pet Tappy">' +
            '<div class="tp-char-wrap" id="tp-char-wrap"></div>' +
          '</button>' +
          '<div class="tp-fx-layer" id="tp-fx-layer"></div>' +
          '<div class="tp-zzz' + (state.sleeping ? '' : ' hidden') + '" id="tp-zzz">Zzz…</div>' +
        '</div>' +
        '<div class="tp-bars">' +
          '<div class="tp-bar-item">' +
            '<div class="tp-bar-head"><span>💗 Mood</span><b id="tp-lbl-mood"></b></div>' +
            '<div class="tp-bar-track"><div class="tp-bar-fill is-mood" id="tp-bar-mood"></div></div>' +
          '</div>' +
          '<div class="tp-bar-item">' +
            '<div class="tp-bar-head"><span>🍪 Belly</span><b id="tp-lbl-belly"></b></div>' +
            '<div class="tp-bar-track"><div class="tp-bar-fill is-belly" id="tp-bar-belly"></div></div>' +
          '</div>' +
          '<div class="tp-bar-item">' +
            '<div class="tp-bar-head"><span>⚡ Energy</span><b id="tp-lbl-energy"></b></div>' +
            '<div class="tp-bar-track"><div class="tp-bar-fill is-energy" id="tp-bar-energy"></div></div>' +
          '</div>' +
        '</div>' +
        '<div class="tp-dock">' +
          '<button type="button" class="tp-act" data-act="feed"><span class="tp-act-ico">🍽️</span><span>Feed</span></button>' +
          '<button type="button" class="tp-act" data-act="hug"><span class="tp-act-ico">💕</span><span>Hug</span></button>' +
          '<button type="button" class="tp-act" data-act="celebrate"><span class="tp-act-ico">🎉</span><span>Party</span></button>' +
          '<button type="button" class="tp-act" data-act="sleep"><span class="tp-act-ico" id="tp-sleep-ico">' + (state.sleeping ? '☀️' : '🌙') + '</span><span id="tp-sleep-lbl">' + (state.sleeping ? 'Wake' : 'Sleep') + '</span></button>' +
          '<button type="button" class="tp-act" data-act="shop"><span class="tp-act-ico">🛍️</span><span>Shop</span></button>' +
        '</div>' +
        '<div class="tp-drawer hidden" id="tp-feed-drawer">' +
          '<div class="tp-drawer-title">Pick a snack for Tappy</div>' +
          '<div class="tp-snack-row" id="tp-snack-row"></div>' +
        '</div>' +
        '<div class="tp-drawer hidden" id="tp-shop-drawer">' +
          '<div class="tp-shop-head"><span>Tappy Wardrobe</span><button type="button" class="tp-close-x" id="tp-shop-close">✕</button></div>' +
          '<div class="tp-shop-grid" id="tp-shop-grid"></div>' +
        '</div>' +
      '</div>';

    const heroEl = container.querySelector('#tp-hero');
    const speechEl = container.querySelector('#tp-speech');
    const arcFill = container.querySelector('#tp-arc-fill');
    const charWrap = container.querySelector('#tp-char-wrap');
    const petBtn = container.querySelector('#tp-pet-btn');
    const fxLayer = container.querySelector('#tp-fx-layer');
    const zzzEl = container.querySelector('#tp-zzz');
    const sparklesEl = container.querySelector('#tp-sparkles');
    const levelEl = container.querySelector('#tp-level');
    const barMood = container.querySelector('#tp-bar-mood');
    const barBelly = container.querySelector('#tp-bar-belly');
    const barEnergy = container.querySelector('#tp-bar-energy');
    const lblMood = container.querySelector('#tp-lbl-mood');
    const lblBelly = container.querySelector('#tp-lbl-belly');
    const lblEnergy = container.querySelector('#tp-lbl-energy');
    const feedDrawer = container.querySelector('#tp-feed-drawer');
    const snackRow = container.querySelector('#tp-snack-row');
    const shopDrawer = container.querySelector('#tp-shop-drawer');
    const shopGrid = container.querySelector('#tp-shop-grid');
    const sleepIco = container.querySelector('#tp-sleep-ico');
    const sleepLbl = container.querySelector('#tp-sleep-lbl');
    activeSparkleEl = sparklesEl;

    const ARC_LEN = 340;
    arcFill.style.strokeDasharray = String(ARC_LEN);

    function setSpeech(text) {
      speechEl.textContent = text;
    }

    function idleMood() {
      if (state.sleeping) return 'sleep';
      if (state.energy <= 25) return 'tired';
      return 'idle';
    }

    function updateBar(fillEl, lblEl, val, lowText, highText) {
      const pct = Math.round(clamp(val));
      fillEl.style.width = pct + '%';
      fillEl.classList.toggle('is-low', pct <= 25);
      if (highText && pct >= 95) lblEl.textContent = highText;
      else if (lowText && pct <= 25) lblEl.textContent = lowText;
      else lblEl.textContent = pct + '%';
    }

    function renderHud() {
      const overall = (state.happiness + state.fullness + state.energy) / 3;
      const pct = Math.max(0.08, Math.min(1, overall / 100));
      arcFill.style.strokeDashoffset = String(ARC_LEN * (1 - pct));
      arcFill.style.stroke = overall >= 60 ? '#58cc02' : overall >= 30 ? '#fbbf24' : '#f97316';

      updateBar(barMood, lblMood, state.happiness, 'Sad', '');
      updateBar(barBelly, lblBelly, state.fullness, 'Hungry', 'Full');
      updateBar(barEnergy, lblEnergy, state.energy, 'Tired', '');

      sparklesEl.textContent = String(state.sparkles);
      levelEl.textContent = String(state.level);
      sleepIco.textContent = state.sleeping ? '☀️' : '🌙';
      sleepLbl.textContent = state.sleeping ? 'Wake' : 'Sleep';
      zzzEl.classList.toggle('hidden', !state.sleeping);

      const auraKey = state.sleeping ? 'night' : (state.equipped.scene || 'clouds');
      heroEl.style.setProperty('--tp-aura', AURA_COLORS[auraKey] || AURA_COLORS.clouds);
    }

    function renderCharacter() {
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
          mood = idleMood();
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
      petBtn.classList.remove('is-bounce', 'is-squish', 'is-shake');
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
            setSpeech('Ooh, looking sharp!');
            saveState();
            renderHud();
            renderCharacter();
            renderShop();
          } else if (state.sparkles >= item.cost) {
            state.sparkles -= item.cost;
            state.unlocked.push(item.id);
            state.equipped[item.slot] = item.id;
            Audio.celebrate();
            setSpeech('Yay! Love the new look!');
            saveState();
            renderHud();
            renderCharacter();
            renderShop();
          } else {
            Audio.switchClick(false, false);
            setSpeech('Play mini-games for more ✨!');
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
        if (state.fullness >= 95) {
          bouncePet('is-shake');
          setSpeech("Oof, I'm too full! Maybe later 😋");
          Audio.switchClick(false, false);
          return;
        }
        if (state.sleeping) state.sleeping = false;
        state.fullness = clamp(state.fullness + 24);
        state.happiness = clamp(state.happiness + 8);
        state.sparkles += 3;
        const lvlUp = gainXp(12);
        saveState();
        renderHud();
        setMood('eat', 780);
        bouncePet('is-squish');
        spawnFx([snack.emoji, '✨', '💗']);
        setSpeech(
          state.fullness >= 95
            ? 'Burp! Now I am super full!'
            : snack.id === 'cookie'
              ? 'Yum! Best cookie ever!'
              : `Mmm, ${snack.label.toLowerCase()}!`
        );
        Audio.chomp();
        if (lvlUp) {
          setTimeout(() => {
            Audio.celebrate();
            setSpeech(`Level ${state.level}! Woohoo!`);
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
        setSpeech('Good morning!');
      } else {
        Audio.giggle();
        setSpeech('Hehe, that tickles!');
      }
      state.happiness = clamp(state.happiness + 3);
      state.energy = clamp(state.energy - 1, 10, 100);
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
          if (openPanel === 'feed') {
            setSpeech(state.fullness >= 95 ? "I'm still pretty full 😋" : 'Ooh, snack time?');
          }
        } else if (act === 'shop') {
          Audio.uiTap();
          toggleDrawer('shop');
        } else if (act === 'hug') {
          toggleDrawer(null);
          state.sleeping = false;
          state.happiness = clamp(state.happiness + 10);
          state.energy = clamp(state.energy - 4, 10, 100);
          state.fullness = clamp(state.fullness - 3, 10, 100);
          state.sparkles += 2;
          gainXp(10);
          saveState();
          renderHud();
          setMood('happy', 850);
          bouncePet('is-squish');
          spawnFx(['💕', '💗', '💕']);
          setSpeech('Aww, best hug ever!');
          Audio.giggle();
        } else if (act === 'celebrate') {
          toggleDrawer(null);
          if (state.energy <= 15) {
            state.sleeping = false;
            bouncePet('is-shake');
            setSpeech('Too sleepy to party… nap first? 😴');
            setMood('tired', 0);
            Audio.switchClick(false, false);
            return;
          }
          state.sleeping = false;
          state.happiness = clamp(state.happiness + 8);
          state.energy = clamp(state.energy - 12, 10, 100);
          state.fullness = clamp(state.fullness - 8, 10, 100);
          state.sparkles += 2;
          gainXp(8);
          saveState();
          renderHud();
          setMood('celebrate', 1000);
          bouncePet('is-bounce');
          spawnFx(['🎉', '⭐', '✨', '🎊']);
          setSpeech(state.energy <= 25 ? 'Woo… now I need a nap 😴' : 'Party time! Woohoo!');
          Audio.celebrate();
        } else if (act === 'sleep') {
          toggleDrawer(null);
          state.sleeping = !state.sleeping;
          saveState();
          renderHud();
          setMood(idleMood(), 0);
          setSpeech(state.sleeping ? 'Zzz… sweet dreams!' : 'Good morning! Ready to play?');
          Audio.lullaby(state.sleeping);
        }
      });
    });

    const tickId = setInterval(() => {
      if (state.sleeping) {
        state.energy = clamp(state.energy + 6);
        state.fullness = clamp(state.fullness - 0.5, 15, 100);
        if (state.energy >= 100) {
          state.sleeping = false;
          setMood('idle', 0);
          setSpeech('All rested! Ready to play! ☀️');
          Audio.lullaby(false);
        }
      } else {
        state.fullness = clamp(state.fullness - 0.35, 15, 100);
        state.energy = clamp(state.energy - 0.25, 15, 100);
        if (!moodTimer && state.energy <= 25 && mood !== 'tired') {
          mood = 'tired';
          renderCharacter();
        }
      }
      saveState();
      renderHud();
    }, 2000);

    renderHud();
    renderCharacter();

    cleanup = () => {
      clearInterval(tickId);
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
