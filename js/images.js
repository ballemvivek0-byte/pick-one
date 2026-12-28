/* ==========================================================================
   PICK ONE — Real Poster & Backdrop Image Engine
   Automatically fetches authentic HD posters for Movies, Anime, and Series
   using zero-key CORS-friendly public APIs:
     • Anime  → AniList GraphQL (cover + banner) → Jikan (MAL) fallback
     • Series → TVMaze HD original poster → iTunes Search fallback
     • Movies → iTunes Search (600x900bb) → Wikipedia summary fallback
   Plus immediate local generated cyberpunk poster art fallbacks and
   persistent localStorage caching so posters load instantaneously!
   ========================================================================== */
(function (global) {
  'use strict';

  const CACHE_KEY = 'pickone_poster_cache_v1';
  const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

  // Immediate local generated artwork (used while live fetch completes or offline)
  const LOCAL_ART_BY_ID = {
    'mv-blade-runner-2049': 'assets/posters/movie-cyber-noir.jpg',
    'mv-inception': 'assets/posters/movie-dream-city.jpg',
    'an-edgerunners': 'assets/posters/anime-neotokyo.jpg',
    'an-akira': 'assets/posters/anime-neotokyo.jpg',
    'an-your-name': 'assets/posters/anime-comet-sky.jpg',
    'sr-severance': 'assets/posters/series-corridor.jpg',
    'sr-arcane': 'assets/posters/series-undercity.jpg',
  };

  const LOCAL_FALLBACK_BY_CAT = {
    movie: ['assets/posters/movie-cyber-noir.jpg', 'assets/posters/movie-dream-city.jpg'],
    anime: ['assets/posters/anime-neotokyo.jpg', 'assets/posters/anime-comet-sky.jpg'],
    series: ['assets/posters/series-corridor.jpg', 'assets/posters/series-undercity.jpg'],
  };

  let cache = loadCache();
  const inflight = new Map();
  const queue = [];
  let activeRequests = 0;
  const MAX_CONCURRENT = 3;

  function loadCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  let saveTimer = null;
  function persistCache() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
      } catch {
        // storage full or unavailable
      }
    }, 400);
  }

  function cacheKey(item) {
    return `${item.category || 'movie'}::${String(item.title || '').toLowerCase().trim()}::${item.year || ''}`;
  }

  function hashIdx(str, mod) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
    return Math.abs(h) % mod;
  }

  function getLocalFallback(item) {
    if (item && item.id && LOCAL_ART_BY_ID[item.id]) return LOCAL_ART_BY_ID[item.id];
    const pool = LOCAL_FALLBACK_BY_CAT[item?.category] || LOCAL_FALLBACK_BY_CAT.movie;
    return pool[hashIdx(item?.title || item?.id || 'pick', pool.length)];
  }

  function getCached(item) {
    const key = cacheKey(item);
    const hit = cache[key];
    if (!hit) return null;
    if (Date.now() - (hit.ts || 0) > CACHE_TTL_MS) {
      delete cache[key];
      return null;
    }
    return hit;
  }

  function getImmediatePosterUrl(item) {
    const hit = getCached(item);
    if (hit && hit.poster) return { url: hit.poster, isLocal: false, banner: hit.banner || hit.poster };
    if (item && item.posterUrl) return { url: item.posterUrl, isLocal: false, banner: item.bannerUrl || item.posterUrl };
    return { url: getLocalFallback(item), isLocal: true, banner: getLocalFallback(item) };
  }

  function cleanQueryTitle(title) {
    return String(title || '')
      .replace(/\s*\([^)]*\)\s*/g, ' ')
      .replace(/[’']/g, "'")
      .trim();
  }

  function fetchWithTimeout(url, options, timeoutMs = 6500) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    return fetch(url, { ...(options || {}), signal: ctrl.signal }).finally(() => clearTimeout(timer));
  }

  // ---- ANIME: AniList GraphQL (official HD coverImage + bannerImage) ----
  async function fetchAniList(item) {
    const query = `
      query ($search: String) {
        Media(search: $search, type: ANIME, sort: SEARCH_MATCH) {
          title { romaji english }
          coverImage { extraLarge large }
          bannerImage
        }
      }`;
    const res = await fetchWithTimeout('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query, variables: { search: cleanQueryTitle(item.title) } }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const media = json?.data?.Media;
    const poster = media?.coverImage?.extraLarge || media?.coverImage?.large;
    if (!poster) return null;
    return { poster, banner: media?.bannerImage || poster, source: 'anilist' };
  }

  // ---- ANIME BACKUP: Jikan / MyAnimeList ----
  async function fetchJikan(item) {
    const url = `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(cleanQueryTitle(item.title))}&limit=1`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return null;
    const json = await res.json();
    const row = json?.data?.[0];
    const poster = row?.images?.jpg?.large_image_url || row?.images?.jpg?.image_url;
    if (!poster) return null;
    return { poster, banner: poster, source: 'jikan' };
  }

  // ---- SERIES: TVMaze HD original poster ----
  async function fetchTVMaze(item) {
    const url = `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(cleanQueryTitle(item.title))}`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return null;
    const list = await res.json();
    if (!Array.isArray(list) || !list.length) return null;
    const targetLower = cleanQueryTitle(item.title).toLowerCase();
    const best = list.find((r) => r.show?.name?.toLowerCase() === targetLower && r.show?.image?.original)
      || list.find((r) => r.show?.image?.original || r.show?.image?.medium);
    const poster = best?.show?.image?.original || best?.show?.image?.medium;
    if (!poster) return null;
    return { poster, banner: poster, source: 'tvmaze' };
  }

  // ---- MOVIES / SERIES: iTunes Search API (official high-res poster art) ----
  async function fetchITunes(item) {
    const mediaType = item.category === 'series' ? 'tvShow' : 'movie';
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(cleanQueryTitle(item.title))}&media=${mediaType}&limit=6`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return null;
    const json = await res.json();
    const rows = Array.isArray(json?.results) ? json.results : [];
    if (!rows.length) return null;
    const targetLower = cleanQueryTitle(item.title).toLowerCase();
    const best =
      rows.find((r) => (r.trackName || r.collectionName || '').toLowerCase() === targetLower && (!item.year || String(r.releaseDate || '').startsWith(String(item.year))))
      || rows.find((r) => (r.trackName || r.collectionName || '').toLowerCase().includes(targetLower))
      || rows[0];
    const art = best?.artworkUrl100 || best?.artworkUrl60;
    if (!art) return null;
    const hiRes = art.replace(/\/\d+x\d+bb\./, '/600x900bb.');
    return { poster: hiRes, banner: hiRes, source: 'itunes' };
  }

  // ---- BACKUP: Wikipedia REST summary image ----
  async function fetchWikipedia(item) {
    const suffix = item.category === 'anime' ? ' (anime)' : item.category === 'series' ? ' (TV series)' : ' (film)';
    const candidates = [
      cleanQueryTitle(item.title) + suffix,
      cleanQueryTitle(item.title),
    ];
    for (const c of candidates) {
      const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(c.replace(/\s+/g, '_'))}`;
      const res = await fetchWithTimeout(url);
      if (!res.ok) continue;
      const json = await res.json();
      const img = json?.originalimage?.source || json?.thumbnail?.source;
      if (img && !img.toLowerCase().endsWith('.svg')) {
        return { poster: img, banner: img, source: 'wikipedia' };
      }
    }
    return null;
  }

  async function resolveLivePoster(item) {
    const key = cacheKey(item);
    const cached = getCached(item);
    if (cached && cached.poster) return cached;

    try {
      let found = null;
      if (item.category === 'anime') {
        found = await fetchAniList(item).catch(() => null);
        if (!found) found = await fetchJikan(item).catch(() => null);
        if (!found) found = await fetchITunes(item).catch(() => null);
      } else if (item.category === 'series') {
        found = await fetchTVMaze(item).catch(() => null);
        if (!found) found = await fetchITunes(item).catch(() => null);
        if (!found) found = await fetchWikipedia(item).catch(() => null);
      } else {
        found = await fetchITunes(item).catch(() => null);
        if (!found) found = await fetchWikipedia(item).catch(() => null);
      }

      if (found && found.poster) {
        const entry = { ...found, ts: Date.now() };
        cache[key] = entry;
        persistCache();
        return entry;
      }
    } catch {
      // ignore network error; local fallback remains visible
    }
    return null;
  }

  function enqueueFetch(item) {
    const key = cacheKey(item);
    if (inflight.has(key)) return inflight.get(key);

    const promise = new Promise((resolve) => {
      queue.push({ item, resolve });
      pumpQueue();
    }).finally(() => {
      inflight.delete(key);
    });

    inflight.set(key, promise);
    return promise;
  }

  function pumpQueue() {
    while (activeRequests < MAX_CONCURRENT && queue.length) {
      const task = queue.shift();
      activeRequests++;
      resolveLivePoster(task.item)
        .then(task.resolve)
        .catch(() => task.resolve(null))
        .finally(() => {
          activeRequests--;
          pumpQueue();
        });
    }
  }

  /**
   * Build rich poster card markup (real <img> with local cyberpunk art fallback
   * + crisp bottom gradient scrim & title/rating/category overlays).
   * Once live official artwork resolves, all matching elements upgrade smoothly!
   */
  function renderPosterCard(item, opts = {}) {
    const showOverlay = opts.showOverlay !== false;
    const immediate = getImmediatePosterUrl(item);
    const key = cacheKey(item);
    const fallback = getLocalFallback(item);
    const catLabel = (item.category || 'movie').toUpperCase();
    const ratingStr = item.rating ? `★ ${Number(item.rating).toFixed(1)}` : 'AI PICK';
    const langShort = (item.language || 'INTL').slice(0, 3).toUpperCase();

    return `
      <div class="real-poster ${opts.compact ? 'compact' : ''}" data-art-key="${escAttr(key)}" data-art-fallback="${escAttr(fallback)}">
        <img
          class="real-poster-img loaded"
          src="${escAttr(immediate.url)}"
          alt="${escAttr(item.title)} poster"
          loading="lazy"
          decoding="async"
          referrerpolicy="no-referrer"
          onerror="if(this.dataset.fellback!=='1'){this.dataset.fellback='1';this.src='${escAttr(fallback)}';}"
        />
        ${showOverlay ? `
          <div class="real-poster-scrim"></div>
          <div class="real-poster-top">
            <span class="rp-badge rp-cat">${escHtml(catLabel)}</span>
            <span class="rp-badge rp-rate">${escHtml(ratingStr)}</span>
          </div>
          <div class="real-poster-bottom">
            <div class="rp-title">${escHtml(item.title)}</div>
            <div class="rp-meta">${escHtml(item.year || '2026')} · ${escHtml(langShort)}</div>
          </div>
        ` : ''}
      </div>
    `;
  }

  function escHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escAttr(s) {
    return escHtml(s).replace(/'/g, '&#39;');
  }

  /**
   * Automatically fetch & swap in real official HD posters for any items inside `container`
   */
  function hydrateItems(items, container = document) {
    if (!Array.isArray(items) || !items.length) return;
    const seen = new Set();
    items.forEach((item) => {
      if (!item || !item.title) return;
      const key = cacheKey(item);
      if (seen.has(key)) return;
      seen.add(key);

      const cached = getCached(item);
      if (cached && cached.poster) {
        applyPosterToDOM(key, cached.poster, container);
        return;
      }

      enqueueFetch(item).then((result) => {
        if (result && result.poster) {
          applyPosterToDOM(key, result.poster, document);
        }
      });
    });
  }

  function applyPosterToDOM(key, url, root) {
    if (!root || !url) return;
    const selector = `[data-art-key="${key.replace(/"/g, '\\"')}"]`;
    const nodes = root.querySelectorAll(selector);
    nodes.forEach((el) => {
      const img = el.querySelector('img.real-poster-img');
      if (!img || img.src === url) return;
      const preload = new Image();
      preload.referrerPolicy = 'no-referrer';
      preload.onload = () => {
        img.src = url;
        img.classList.add('loaded');
      };
      preload.src = url;
    });
    // Also update any matching backdrop banner element
    const banners = root.querySelectorAll(`[data-backdrop-key="${key.replace(/"/g, '\\"')}"]`);
    banners.forEach((b) => {
      b.style.backgroundImage = `url("${url.replace(/"/g, '\\"')}")`;
    });
  }

  global.PickOneImages = {
    getImmediatePosterUrl,
    getLocalFallback,
    resolveLivePoster,
    renderPosterCard,
    hydrateItems,
    cacheKey,
    clearCache() {
      cache = {};
      try { localStorage.removeItem(CACHE_KEY); } catch { /* ignore */ }
    },
  };
})(window);
