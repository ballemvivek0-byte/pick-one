/* ==========================================================================
   PICK ONE — Main Application Controller
   ========================================================================== */
(function () {
  'use strict';

  const Data = window.PickOneData;
  const Posters = window.PickOnePosters;
  const Images = window.PickOneImages;
  const Agents = window.PickOneAgents;

  function renderPoster(item, opts) {
    if (Images && typeof Images.renderPosterCard === 'function') {
      return Images.renderPosterCard(item, opts);
    }
    return Posters.renderPosterSVG(item);
  }

  function hydratePosters(items, container) {
    if (Images && typeof Images.hydrateItems === 'function') {
      Images.hydrateItems(items, container || document);
    }
  }

  const THEME_KEY = 'pickone_theme_v1';
  const REGION_KEY = 'pickone_region_v1';
  const WATCHLIST_KEY = 'pickone_watchlist_v1';
  const SFX_KEY = 'pickone_sfx_v1';

  const MODE_META = {
    movie: {
      badge: 'MOVIE MODE',
      title: 'Dial in your cinema frequency.',
      subtitle: 'Moving posters shifted to Movie theme. Tell us your mood & language to pick one film.',
      moodHeading: 'Which mood are you feeling now?',
      langHeading: 'Which language movie do you want to see now?',
    },
    anime: {
      badge: 'ANIME MODE',
      title: 'Welcome to Neo-Tokyo drift.',
      subtitle: 'Interface shifted to Anime theme with drifting anime posters & digital sakura.',
      moodHeading: 'Which mood are you feeling now?',
      langHeading: 'Which language anime do you want to see now?',
    },
    series: {
      badge: 'SERIES MODE',
      title: 'Lock onto your next binge signal.',
      subtitle: 'Interface shifted to Series theme with moving show posters across genres & regions.',
      moodHeading: 'Which mood are you feeling now?',
      langHeading: 'Which language series do you want to see now?',
    },
  };

  const state = {
    mode: 'home', // 'home' | 'movie' | 'anime' | 'series' | 'chat'
    theme: localStorage.getItem(THEME_KEY) || 'neon',
    region: localStorage.getItem(REGION_KEY) || 'IN',
    step: 1,
    selectedMood: null,
    selectedLanguage: 'English',
    customVibe: '',
    lastResult: null,
    seenIds: new Set(),
    seenTitles: [],
    activePersona: 'ensemble',
    chatContextItem: null,
    watchlist: loadWatchlist(),
    sfxEnabled: localStorage.getItem(SFX_KEY) === 'true',
    currentDetailItem: null,
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  let audioCtx = null;
  function playBlip(freq = 540, dur = 0.055, type = 'triangle') {
    if (!state.sfxEnabled) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, audioCtx.currentTime + dur);
      gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur);
    } catch {
      // audio unavailable
    }
  }

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRichText(text) {
    return esc(text)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/\n/g, '<br>');
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  function loadWatchlist() {
    try {
      const raw = localStorage.getItem(WATCHLIST_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveWatchlist() {
    try {
      localStorage.setItem(WATCHLIST_KEY, JSON.stringify(state.watchlist));
    } catch {
      // ignore
    }
    updateWatchlistBadge();
  }

  function isSaved(id) {
    return state.watchlist.some((x) => x.id === id);
  }

  function toggleWatchlist(item) {
    if (!item) return;
    if (isSaved(item.id)) {
      state.watchlist = state.watchlist.filter((x) => x.id !== item.id);
      showToast(`Removed "${item.title}" from watchlist`);
    } else {
      state.watchlist.unshift(item);
      showToast(`Saved "${item.title}" to watchlist ★`);
      playBlip(760, 0.08);
    }
    saveWatchlist();
    renderWatchlist();
    if (state.currentDetailItem && state.currentDetailItem.id === item.id) {
      openDetailModal(item);
    }
  }

  function updateWatchlistBadge() {
    $('#watchlistCount').textContent = state.watchlist.length;
  }

  /* ==========================================================================
     THEME & ENGINE BADGES
     ========================================================================== */
  function applyTheme(theme) {
    state.theme = ['neon', 'amber', 'ghost'].includes(theme) ? theme : 'neon';
    document.documentElement.setAttribute('data-theme', state.theme);
    localStorage.setItem(THEME_KEY, state.theme);
    $$('.theme-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.themePick === state.theme);
    });
    playBlip(620, 0.05);
  }

  function updateEngineUI() {
    const info = Agents.getActiveEngineLabel();
    $('#engineLabel').textContent = info.label;
    $('#engineDot').classList.toggle('live', info.live);
    const pill = $('#chatEnginePill');
    if (pill) {
      pill.textContent = info.label;
      pill.classList.toggle('live', info.live);
    }
  }

  /* ==========================================================================
     MOVING POSTER WALL & ANIME SAKURA FX
     ========================================================================== */
  function shuffleCopy(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function buildPosterWall(mode) {
    const sourceItems =
      mode === 'movie' || mode === 'anime' || mode === 'series'
        ? Data.getByCategory(mode)
        : Data.CATALOG;

    const lanes = [$('#posterLane1'), $('#posterLane2'), $('#posterLane3')];
    lanes.forEach((lane, laneIdx) => {
      const ordered = shuffleCopy(sourceItems);
      // Duplicate enough times so seamless -50% marquee never leaves a gap on wide screens
      let strip = [];
      while (strip.length < 10) strip = strip.concat(ordered);
      const doubled = strip.concat(strip);
      lane.innerHTML = doubled
        .map((item) => {
          return `<button class="wall-poster" type="button" data-poster-id="${esc(item.id)}" title="${esc(item.title)} (${item.year}) — Click for streaming platforms">${renderPoster(item)}</button>`;
        })
        .join('');

      lane.querySelectorAll('.wall-poster').forEach((btn) => {
        btn.addEventListener('click', () => {
          const found = Data.getTitleById(btn.dataset.posterId);
          if (found) {
            playBlip(700, 0.06);
            openDetailModal(found);
          }
        });
      });

      // Reset animation slightly per lane for lively parallax
      lane.style.animationDuration = `${[56, 66, 48][laneIdx]}s`;
    });

    // Fetch real official HD posters for the drifting wall asynchronously
    hydratePosters(sourceItems, $('#posterWall'));
  }

  function initSakuraField() {
    const field = $('#sakuraField');
    if (!field || field.childElementCount > 0) return;
    let html = '';
    for (let i = 0; i < 18; i++) {
      const left = Math.random() * 100;
      const dur = 8 + Math.random() * 10;
      const delay = -Math.random() * 14;
      const size = 7 + Math.random() * 8;
      html += `<span class="petal" style="left:${left}%;width:${size}px;height:${size}px;animation-duration:${dur}s;animation-delay:${delay}s;"></span>`;
    }
    field.innerHTML = html;
  }

  /* ==========================================================================
     NAVIGATION & MODE SWITCHING
     ========================================================================== */
  function setMode(mode) {
    state.mode = mode;
    document.body.classList.remove('wall-focus');
    $('#exitWallFocusBtn').classList.add('hidden');
    document.documentElement.setAttribute('data-mode', mode);

    $$('.nav-pill').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.nav === mode);
    });

    // Show active view
    $$('.view').forEach((v) => v.classList.remove('active'));
    if (mode === 'home') {
      $('#viewHome').classList.add('active');
    } else if (mode === 'chat') {
      $('#viewChat').classList.add('active');
      if ($('#chatMessages').childElementCount === 0) {
        appendWelcomeChatMessage();
      }
    } else {
      const meta = MODE_META[mode];
      $('#modeBadge').textContent = meta.badge;
      $('#modeTitle').textContent = meta.title;
      $('#modeSubtitle').textContent = meta.subtitle;
      $('#moodPromptHeading').textContent = meta.moodHeading;
      $('#langPromptHeading').textContent = meta.langHeading;

      // Reset discovery flow cleanly when changing categories
      state.selectedMood = null;
      state.seenIds.clear();
      state.seenTitles = [];
      state.customVibe = '';
      $('#customVibeInput').value = '';
      $('#moodReadout').textContent = 'None selected';
      $('#toLanguageBtn').disabled = true;
      renderMoodGrid();
      renderLangGrid();
      setStep(1);
      $('#viewDiscover').classList.add('active');
    }

    buildPosterWall(mode);
    playBlip(mode === 'chat' ? 660 : 500, 0.06);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function setStep(step) {
    state.step = step;
    $$('.step-item').forEach((el) => {
      const n = Number(el.dataset.stepGo);
      el.classList.toggle('active', n === step);
      el.classList.toggle('done', n < step);
    });
    $('#stepMood').classList.toggle('active', step === 1);
    $('#stepLanguage').classList.toggle('active', step === 2);
    $('#stepResults').classList.toggle('active', step === 3);
    if (step === 2) updateSummaryBar();
  }

  /* ==========================================================================
     RENDER MOOD, LANGUAGE & REGION SELECTORS
     ========================================================================== */
  function renderRegionSelect() {
    const sel = $('#regionSelect');
    sel.innerHTML = Data.REGIONS.map(
      (r) => `<option value="${r.id}" ${r.id === state.region ? 'selected' : ''}>${r.flag} ${r.label}</option>`
    ).join('');
  }

  function renderMoodGrid() {
    const grid = $('#moodGrid');
    grid.innerHTML = Data.MOODS.map(
      (m) => `
      <button class="mood-card ${state.selectedMood === m.id ? 'selected' : ''}" type="button" data-mood="${m.id}">
        <span class="mood-emoji">${m.icon}</span>
        <span class="mood-name">${esc(m.label)}</span>
        <span class="mood-desc">${esc(m.desc)}</span>
      </button>`
    ).join('');

    grid.querySelectorAll('.mood-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedMood = btn.dataset.mood;
        const moodObj = Data.MOODS.find((x) => x.id === state.selectedMood);
        grid.querySelectorAll('.mood-card').forEach((c) => c.classList.toggle('selected', c === btn));
        $('#moodReadout').textContent = `${moodObj.icon} ${moodObj.label}`;
        $('#toLanguageBtn').disabled = false;
        playBlip(580, 0.05);
      });
    });
  }

  function renderLangGrid() {
    const grid = $('#langGrid');
    grid.innerHTML = Data.LANGUAGES.map(
      (l) => `
      <button class="lang-card ${state.selectedLanguage === l.id ? 'selected' : ''}" type="button" data-lang="${l.id}">
        <span>${esc(l.label)}</span>
        <span class="lang-native">${esc(l.native)}</span>
      </button>`
    ).join('');
    $('#langReadout').textContent = state.selectedLanguage === 'Any' ? 'Any Language' : state.selectedLanguage;

    grid.querySelectorAll('.lang-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedLanguage = btn.dataset.lang;
        grid.querySelectorAll('.lang-card').forEach((c) => c.classList.toggle('selected', c === btn));
        $('#langReadout').textContent = state.selectedLanguage === 'Any' ? 'Any Language' : state.selectedLanguage;
        updateSummaryBar();
        playBlip(640, 0.05);
      });
    });
  }

  function updateSummaryBar() {
    const moodObj = Data.MOODS.find((m) => m.id === state.selectedMood);
    const regionObj = Data.REGIONS.find((r) => r.id === state.region);
    const vibe = ($('#customVibeInput').value || '').trim();
    $('#selectionSummary').innerHTML = `
      <span>MODE: <strong>${state.mode.toUpperCase()}</strong></span>
      <span>· MOOD: <strong>${moodObj ? moodObj.icon + ' ' + esc(moodObj.label) : '—'}</strong></span>
      <span>· LANGUAGE: <strong>${esc(state.selectedLanguage)}</strong></span>
      <span>· STREAM REGION: <strong>${regionObj ? regionObj.flag + ' ' + esc(regionObj.label) : state.region}</strong></span>
      ${vibe ? `<span>· VIBE: <strong>"${esc(vibe)}"</strong></span>` : ''}
    `;
  }

  /* ==========================================================================
     MULTI-AGENT PIPELINE EXECUTION & RESULTS RENDER
     ========================================================================== */
  function renderInitialPipeline() {
    $('#pipelineGrid').innerHTML = Agents.AGENTS.map(
      (a) => `
      <div class="pipe-node" id="pipe-${a.id}">
        <div class="pipe-top">
          <span>${a.icon} ${a.name}</span>
          <span class="pipe-state" id="pipe-state-${a.id}">QUEUED</span>
        </div>
        <p class="pipe-msg" id="pipe-msg-${a.id}">${esc(a.role)}</p>
      </div>`
    ).join('');
  }

  function updatePipeNode({ agent, status, message }) {
    const node = $(`#pipe-${agent}`);
    const st = $(`#pipe-state-${agent}`);
    const msg = $(`#pipe-msg-${agent}`);
    if (!node) return;
    node.classList.remove('working', 'done');
    node.classList.add(status);
    st.textContent = status === 'working' ? 'RUNNING...' : 'SYNCED';
    msg.textContent = message;
  }

  async function executeRecommendations(isReroll = false) {
    if (!state.selectedMood) {
      state.selectedMood = 'mind-bending';
    }
    state.customVibe = ($('#customVibeInput').value || '').trim();

    if (!isReroll) {
      state.seenIds.clear();
      state.seenTitles = [];
    }

    setStep(3);
    renderInitialPipeline();
    $('#heroPickContainer').innerHTML = '';
    $('#runnerGrid').innerHTML = '';
    $('#runnerUpsSection').classList.add('hidden');
    $('#resultNotice').classList.add('hidden');
    const pill = $('#resultSourcePill');
    pill.textContent = 'AGENTS RUNNING...';
    pill.classList.remove('live');
    playBlip(420, 0.08, 'sawtooth');

    const result = await Agents.recommend({
      category: state.mode,
      mood: state.selectedMood,
      language: state.selectedLanguage,
      region: state.region,
      customVibe: state.customVibe,
      excludeIds: state.seenIds,
      excludeTitles: state.seenTitles,
      onProgress: updatePipeNode,
    });

    state.lastResult = result;
    result.picks.forEach((p) => {
      state.seenIds.add(p.id);
      if (!state.seenTitles.includes(p.title)) state.seenTitles.push(p.title);
    });

    const isLive = result.source === 'gemini-live' || result.source === 'proxy';
    pill.textContent = isLive ? `LIVE · ${Agents.getConfig().model.toUpperCase()}` : 'LOCAL MULTI-AGENT ENGINE';
    pill.classList.toggle('live', isLive);

    if (result.heroNotice) {
      const notice = $('#resultNotice');
      notice.textContent = result.heroNotice;
      notice.classList.remove('hidden');
    }

    renderRecommendations(result.picks);
    playBlip(820, 0.09);
  }

  function renderPlatformBadgesHTML(item, region) {
    const platforms = Data.getPlatformsFor(item, region);
    if (!platforms.length) {
      return `<span class="tag-pill">Check local listings</span>`;
    }
    return platforms
      .map(
        (p) => `
      <a class="platform-badge" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer" title="Search ${esc(item.title)} on ${esc(p.name)}">
        <span class="plat-icon" style="background:${esc(p.color)}">${esc(p.short)}</span>
        <span><strong>${esc(p.name)}</strong><br><span class="plat-type">${esc(p.type)}</span></span>
      </a>`
      )
      .join('');
  }

  function renderRecommendations(picks) {
    if (!picks || !picks.length) return;
    const hero = picks[0];
    const runners = picks.slice(1);
    const regionObj = Data.REGIONS.find((r) => r.id === state.region) || { label: state.region, flag: '🌐' };
    const saved = isSaved(hero.id);
    const heroArt = Images ? Images.getImmediatePosterUrl(hero) : null;
    const heroArtKey = Images ? Images.cacheKey(hero) : '';

    $('#heroPickContainer').innerHTML = `
      <article class="hero-pick">
        <div class="card-backdrop-blur" data-backdrop-key="${esc(heroArtKey)}" style="background-image:url('${esc(heroArt ? (heroArt.banner || heroArt.url) : '')}')"></div>
        <div class="hero-pick-poster" id="heroPickPosterBtn" title="Open full streaming details">
          ${renderPoster(hero)}
        </div>
        <div class="hero-pick-info">
          <div class="pick-meta-row">
            <span class="match-badge">◈ #1 PICK ONE · ${hero.matchScore || 96}% MATCH</span>
            <span class="tag-pill">${esc(hero.language)}</span>
            <span class="tag-pill">${esc(hero.year)}</span>
            <span class="tag-pill">${esc(hero.runtime)}</span>
            <span class="tag-pill">★ ${Number(hero.rating).toFixed(1)}</span>
          </div>
          <h3 class="hero-pick-title">${esc(hero.title)}</h3>
          <div class="hero-pick-creator">Directed / Created by ${esc(hero.creator)} · ${esc((hero.genres || []).join(' / '))}</div>
          <p class="hero-pick-hook">${esc(hero.hook)}</p>
          <div class="agent-reason"><strong>WHY THE AGENTS PICKED THIS:</strong> ${esc(hero.agentReason || hero.vibeNote)}</div>

          <span class="platform-strip-label">▣ AVAILABLE TO STREAM IN ${regionObj.flag} ${esc(regionObj.label.toUpperCase())}</span>
          <div class="platform-badges">
            ${renderPlatformBadgesHTML(hero, state.region)}
          </div>

          <div class="hero-pick-actions">
            <button class="primary-btn" id="heroInspectBtn" type="button">Full Details &amp; Regions →</button>
            <button class="ghost-btn" id="heroSaveBtn" type="button">${saved ? '★ Saved' : '☆ Save to Watchlist'}</button>
            <button class="ghost-btn" id="heroAskChatBtn" type="button">🤖 Ask AI Chat</button>
          </div>
        </div>
      </article>
    `;

    $('#heroPickPosterBtn').addEventListener('click', () => openDetailModal(hero));
    $('#heroInspectBtn').addEventListener('click', () => openDetailModal(hero));
    $('#heroSaveBtn').addEventListener('click', () => {
      toggleWatchlist(hero);
      $('#heroSaveBtn').textContent = isSaved(hero.id) ? '★ Saved' : '☆ Save to Watchlist';
    });
    $('#heroAskChatBtn').addEventListener('click', () => jumpToChatWithItem(hero));

    if (runners.length) {
      $('#runnerUpsSection').classList.remove('hidden');
      $('#runnerGrid').innerHTML = runners
        .map((it) => {
          const miniPlats = Data.getPlatformsFor(it, state.region)
            .slice(0, 3)
            .map((p) => `<span class="mini-plat">${esc(p.name)}</span>`)
            .join('');
          return `
          <button class="runner-card" type="button" data-runner-id="${esc(it.id)}">
            <div class="runner-poster">${renderPoster(it)}</div>
            <div class="runner-meta">${it.matchScore || 90}% MATCH · ${esc(it.language)} · ${it.year}</div>
            <h4 class="runner-title">${esc(it.title)}</h4>
            <p class="runner-hook">${esc(it.hook)}</p>
            <div class="runner-plats">${miniPlats}</div>
          </button>`;
        })
        .join('');

      $('#runnerGrid').querySelectorAll('.runner-card').forEach((card) => {
        card.addEventListener('click', () => {
          const item = runners.find((r) => r.id === card.dataset.runnerId);
          if (item) {
            playBlip(680, 0.06);
            openDetailModal(item);
          }
        });
      });
    }

    // Hydrate real HD posters & blurred backdrop for all recommended titles
    hydratePosters(picks, $('#stepResults'));
  }

  /* ==========================================================================
     DETAIL & STREAMING PLATFORM MODAL
     ========================================================================== */
  function openDetailModal(item) {
    state.currentDetailItem = item;
    const saved = isSaved(item.id);
    const regionOptions = Data.REGIONS.map(
      (r) => `<option value="${r.id}" ${r.id === state.region ? 'selected' : ''}>${r.flag} ${r.label}</option>`
    ).join('');
    const art = Images ? Images.getImmediatePosterUrl(item) : null;
    const artKey = Images ? Images.cacheKey(item) : '';

    $('#detailBody').innerHTML = `
      <div class="card-backdrop-blur" data-backdrop-key="${esc(artKey)}" style="background-image:url('${esc(art ? (art.banner || art.url) : '')}')"></div>
      <div class="detail-poster-col">
        ${renderPoster(item)}
      </div>
      <div>
        <div class="pick-meta-row">
          <span class="match-badge">${esc(item.category.toUpperCase())}</span>
          <span class="tag-pill">${esc(item.language)}</span>
          <span class="tag-pill">${esc(item.year)}</span>
          <span class="tag-pill">${esc(item.runtime)}</span>
          <span class="tag-pill">★ ${Number(item.rating).toFixed(1)}</span>
        </div>
        <h2 class="detail-title" id="detailTitle">${esc(item.title)}</h2>
        <div class="detail-sub">${esc(item.creator)} · ${esc((item.genres || []).join(' / '))}</div>
        <p class="detail-hook">${esc(item.hook)}</p>
        <p class="detail-vibe">"${esc(item.vibeNote || item.agentReason || '')}"</p>

        <div class="detail-region-row">
          <span class="platform-strip-label" style="margin:0">▣ WHERE TO WATCH</span>
          <select id="detailRegionSelect" class="cyber-select" aria-label="Streaming region">${regionOptions}</select>
        </div>
        <div class="platform-badges" id="detailPlatforms">
          ${renderPlatformBadgesHTML(item, state.region)}
        </div>

        <div class="hero-pick-actions">
          <button class="primary-btn" id="detailSaveBtn" type="button">${saved ? '★ In Watchlist' : '☆ Save to Watchlist'}</button>
          <button class="ghost-btn" id="detailChatBtn" type="button">🤖 Ask AI About This</button>
          <button class="ghost-btn" id="detailEnterModeBtn" type="button">Open ${esc(item.category)} Theme</button>
        </div>
      </div>
    `;

    $('#detailRegionSelect').addEventListener('change', (e) => {
      state.region = e.target.value;
      localStorage.setItem(REGION_KEY, state.region);
      $('#regionSelect').value = state.region;
      $('#detailPlatforms').innerHTML = renderPlatformBadgesHTML(item, state.region);
      if (state.lastResult && state.step === 3) {
        renderRecommendations(state.lastResult.picks);
      }
    });

    $('#detailSaveBtn').addEventListener('click', () => toggleWatchlist(item));
    $('#detailChatBtn').addEventListener('click', () => {
      closeDetailModal();
      jumpToChatWithItem(item);
    });
    $('#detailEnterModeBtn').addEventListener('click', () => {
      closeDetailModal();
      setMode(item.category);
    });

    $('#detailModal').classList.remove('hidden');
    hydratePosters([item], $('#detailModal'));
  }

  function closeDetailModal() {
    $('#detailModal').classList.add('hidden');
    state.currentDetailItem = null;
  }

  /* ==========================================================================
     AI CHAT
     ========================================================================== */
  function appendWelcomeChatMessage() {
    appendChatBubble({
      role: 'bot',
      agent: 'PICK ONE ENSEMBLE',
      text: `Uplink established. I'm **pick one** — powered by **MOOD-SENSE**, **LORE-HUNTER**, **CRITIC-CORE**, and **STREAM-SCOUT**.\n\nTell me how you feel, name a title you loved, or pick a language & platform — I'll recommend what to watch next and tell you where it streams!`,
      suggestedTitles: [],
    });
  }

  function appendChatBubble({ role, agent, text, suggestedTitles }) {
    const box = $('#chatMessages');
    const div = document.createElement('div');
    div.className = `msg ${role}`;
    if (role === 'bot') {
      const cardsHtml =
        Array.isArray(suggestedTitles) && suggestedTitles.length
          ? `<div class="msg-cards">${suggestedTitles
              .map(
                (it) =>
                  `<button class="inline-pick-btn" type="button" data-chat-item="${esc(it.id)}"><span class="inline-thumb">${renderPoster(it, { compact: true, showOverlay: false })}</span><strong>${esc(it.title)}</strong> <span style="color:var(--accent-1)">· Platforms</span></button>`
              )
              .join('')}</div>`
          : '';
      div.innerHTML = `<span class="msg-agent-label">${esc(agent || 'AI AGENT')}</span><div>${formatRichText(text)}</div>${cardsHtml}`;
      div.querySelectorAll('.inline-pick-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const found = Data.getTitleById(btn.dataset.chatItem);
          if (found) openDetailModal(found);
        });
      });
      if (Array.isArray(suggestedTitles) && suggestedTitles.length) {
        hydratePosters(suggestedTitles, div);
      }
    } else {
      div.textContent = text;
    }
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
    return div;
  }

  async function sendChatMessage(rawText) {
    const text = String(rawText || '').trim();
    if (!text) return;
    $('#chatInput').value = '';
    appendChatBubble({ role: 'user', text });
    playBlip(540, 0.045);

    const typingEl = appendChatBubble({
      role: 'bot',
      agent: state.activePersona.toUpperCase(),
      text: 'Scanning signals & consulting agents...',
    });

    $('#chatSendBtn').disabled = true;
    const reply = await Agents.chat({
      message: text,
      persona: state.activePersona,
      region: state.region,
      contextItem: state.chatContextItem,
    });
    $('#chatSendBtn').disabled = false;

    typingEl.remove();
    appendChatBubble({
      role: 'bot',
      agent: reply.agent,
      text: reply.text,
      suggestedTitles: reply.suggestedTitles,
    });
    playBlip(760, 0.06);
  }

  function jumpToChatWithItem(item) {
    state.chatContextItem = item;
    setMode('chat');
    sendChatMessage(`Tell me why I should watch "${item.title}" (${item.language} ${item.category}), where it streams, and 2 similar picks.`);
  }

  /* ==========================================================================
     WATCHLIST DRAWER
     ========================================================================== */
  function renderWatchlist() {
    const body = $('#watchlistBody');
    if (!state.watchlist.length) {
      body.innerHTML = `<p class="muted-text" style="text-align:center;margin-top:40px;">No saved titles yet.<br>Click any movie, anime, or series and hit <strong>Save to Watchlist</strong>.</p>`;
      return;
    }
    body.innerHTML = state.watchlist
      .map(
        (it) => `
      <div class="wl-item">
        <div class="wl-thumb" data-wl-open="${esc(it.id)}">${renderPoster(it, { compact: true, showOverlay: false })}</div>
        <div class="wl-info" data-wl-open="${esc(it.id)}">
          <strong>${esc(it.title)}</strong>
          <small>${esc(it.category.toUpperCase())} · ${esc(it.language)} · ${esc(it.year)}</small>
        </div>
        <button class="wl-remove" type="button" data-wl-rm="${esc(it.id)}" title="Remove">✕</button>
      </div>`
      )
      .join('');
    hydratePosters(state.watchlist, body);

    body.querySelectorAll('[data-wl-open]').forEach((el) => {
      el.addEventListener('click', () => {
        const it = state.watchlist.find((x) => x.id === el.dataset.wlOpen);
        if (it) {
          $('#watchlistDrawer').classList.add('hidden');
          openDetailModal(it);
        }
      });
    });
    body.querySelectorAll('[data-wl-rm]').forEach((el) => {
      el.addEventListener('click', () => {
        const it = state.watchlist.find((x) => x.id === el.dataset.wlRm);
        if (it) toggleWatchlist(it);
      });
    });
  }

  /* ==========================================================================
     AI CONFIG MODAL
     ========================================================================== */
  function openConfigModal() {
    const cfg = Agents.getConfig();
    $('#cfgMode').value = cfg.mode;
    $('#cfgApiKey').value = cfg.apiKey;
    $('#cfgProxyUrl').value = cfg.proxyUrl;
    $('#cfgModel').value = cfg.model;
    $('#cfgGrounding').checked = Boolean(cfg.useSearchGrounding);
    syncConfigVisibility();
    $('#configModal').classList.remove('hidden');
  }

  function syncConfigVisibility() {
    const m = $('#cfgMode').value;
    $('#cfgKeyWrap').classList.toggle('hidden', m === 'proxy' || m === 'local');
    $('#cfgProxyWrap').classList.toggle('hidden', m !== 'proxy');
  }

  function renderFeaturedStrip() {
    const strip = $('#featuredStrip');
    if (!strip) return;
    const featuredIds = [
      'mv-blade-runner-2049',
      'mv-inception',
      'an-edgerunners',
      'an-your-name',
      'sr-severance',
      'sr-arcane',
    ];
    const items = featuredIds.map((id) => Data.getTitleById(id)).filter(Boolean);
    strip.innerHTML = items
      .map(
        (item) => `<button class="featured-poster-btn" type="button" data-featured-id="${esc(item.id)}" title="${esc(item.title)} (${item.year}) — Click to see streaming platforms">${renderPoster(item)}</button>`
      )
      .join('');
    strip.querySelectorAll('.featured-poster-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = Data.getTitleById(btn.dataset.featuredId);
        if (found) {
          playBlip(700, 0.06);
          openDetailModal(found);
        }
      });
    });
    hydratePosters(items, strip);
  }

  /* ==========================================================================
     BOOT & EVENT LISTENERS
     ========================================================================== */
  function init() {
    applyTheme(state.theme);
    renderRegionSelect();
    updateWatchlistBadge();
    updateEngineUI();
    initSakuraField();
    renderFeaturedStrip();
    buildPosterWall('home');

    // Navigation buttons (top bar & home mode cards & back buttons)
    document.addEventListener('click', (e) => {
      const navTarget = e.target.closest('[data-nav]');
      if (navTarget) {
        setMode(navTarget.dataset.nav);
      }
    });
    $('#brandHomeBtn').addEventListener('click', () => setMode('home'));

    // Themes
    $$('.theme-btn').forEach((btn) => {
      btn.addEventListener('click', () => applyTheme(btn.dataset.themePick));
    });

    // SFX toggle
    const updateSfxUI = () => {
      $('#sfxIcon').textContent = state.sfxEnabled ? '🔊' : '🔇';
      $('#sfxBtn').setAttribute('aria-pressed', String(state.sfxEnabled));
    };
    updateSfxUI();
    $('#sfxBtn').addEventListener('click', () => {
      state.sfxEnabled = !state.sfxEnabled;
      localStorage.setItem(SFX_KEY, String(state.sfxEnabled));
      updateSfxUI();
      if (state.sfxEnabled) playBlip(660, 0.08);
      showToast(state.sfxEnabled ? 'Cyber SFX enabled' : 'Cyber SFX muted');
    });

    // Region selector
    $('#regionSelect').addEventListener('change', (e) => {
      state.region = e.target.value;
      localStorage.setItem(REGION_KEY, state.region);
      updateSummaryBar();
      if (state.step === 3 && state.lastResult) {
        renderRecommendations(state.lastResult.picks);
      }
    });

    // Browse moving posters fullscreen toggle
    $('#toggleWallFocusBtn').addEventListener('click', () => {
      document.body.classList.add('wall-focus');
      $('#exitWallFocusBtn').classList.remove('hidden');
      showToast('Click any drifting poster to see where it streams!');
    });
    $('#exitWallFocusBtn').addEventListener('click', () => {
      document.body.classList.remove('wall-focus');
      $('#exitWallFocusBtn').classList.add('hidden');
    });

    // Stepper & flow buttons
    $$('.step-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = Number(btn.dataset.stepGo);
        if (target === 1) setStep(1);
        else if (target === 2 && state.selectedMood) setStep(2);
        else if (target === 3 && state.lastResult) setStep(3);
      });
    });

    $('#toLanguageBtn').addEventListener('click', () => {
      if (!state.selectedMood) return;
      setStep(2);
      playBlip(640, 0.06);
    });
    $('#backToMoodBtn').addEventListener('click', () => setStep(1));
    $('#runAgentsBtn').addEventListener('click', () => executeRecommendations(false));
    $('#rerollBtn').addEventListener('click', () => executeRecommendations(true));
    $('#editCriteriaBtn').addEventListener('click', () => setStep(1));

    // AI Chat controls
    $$('.persona-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activePersona = btn.dataset.persona;
        $$('.persona-btn').forEach((b) => b.classList.toggle('active', b === btn));
        playBlip(560, 0.05);
      });
    });
    $$('.starter-chip').forEach((btn) => {
      btn.addEventListener('click', () => sendChatMessage(btn.textContent));
    });
    $('#chatForm').addEventListener('submit', (e) => {
      e.preventDefault();
      sendChatMessage($('#chatInput').value);
    });
    $('#clearChatBtn').addEventListener('click', () => {
      Agents.resetChat();
      state.chatContextItem = null;
      $('#chatMessages').innerHTML = '';
      appendWelcomeChatMessage();
      showToast('Chat memory reset');
    });
    $('#openConfigFromChatBtn').addEventListener('click', openConfigModal);

    // Watchlist drawer
    $('#watchlistBtn').addEventListener('click', () => {
      renderWatchlist();
      $('#watchlistDrawer').classList.remove('hidden');
    });
    $('#closeWatchlistBtn').addEventListener('click', () => $('#watchlistDrawer').classList.add('hidden'));
    $('#watchlistDrawer').addEventListener('click', (e) => {
      if (e.target.id === 'watchlistDrawer') $('#watchlistDrawer').classList.add('hidden');
    });

    // Detail modal
    $('#closeDetailBtn').addEventListener('click', closeDetailModal);
    $('#detailModal').addEventListener('click', (e) => {
      if (e.target.id === 'detailModal') closeDetailModal();
    });

    // AI Config modal
    $('#aiConfigBtn').addEventListener('click', openConfigModal);
    $('#closeConfigBtn').addEventListener('click', () => $('#configModal').classList.add('hidden'));
    $('#configModal').addEventListener('click', (e) => {
      if (e.target.id === 'configModal') $('#configModal').classList.add('hidden');
    });
    $('#cfgMode').addEventListener('change', syncConfigVisibility);
    $('#clearKeyBtn').addEventListener('click', () => {
      $('#cfgApiKey').value = '';
      Agents.saveConfig({ apiKey: '' });
      updateEngineUI();
      showToast('Gemini API key cleared');
    });
    $('#saveConfigBtn').addEventListener('click', () => {
      Agents.saveConfig({
        mode: $('#cfgMode').value,
        apiKey: $('#cfgApiKey').value.trim(),
        proxyUrl: $('#cfgProxyUrl').value.trim() || 'http://localhost:3000',
        model: $('#cfgModel').value,
        useSearchGrounding: $('#cfgGrounding').checked,
      });
      updateEngineUI();
      $('#configModal').classList.add('hidden');
      showToast(`Agents synced: ${Agents.getActiveEngineLabel().label}`);
      playBlip(780, 0.08);
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeDetailModal();
        $('#configModal').classList.add('hidden');
        $('#watchlistDrawer').classList.add('hidden');
        document.body.classList.remove('wall-focus');
        $('#exitWallFocusBtn').classList.add('hidden');
      }
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === '1') setMode('movie');
        if (e.key === '2') setMode('anime');
        if (e.key === '3') setMode('series');
        if (e.key === '4') setMode('chat');
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
