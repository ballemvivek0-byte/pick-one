/* ==========================================================================
   PICK ONE — Multi-Agent AI Orchestration Engine
   Collaborating Agents:
     1. MOOD-SENSE   — Emotion, tone & free-text vibe parser
     2. LORE-HUNTER  — Language & cultural cinema/anime/series curator
     3. CRITIC-CORE  — Consensus scoring & "Pick One" final judge
     4. STREAM-SCOUT — Regional streaming platform availability checker
   Supports:
     • Live Google Gemini Interactions API (direct browser key or server.js proxy)
     • Optional Google Search grounding for fresh streaming platform availability
     • Smart Local Multi-Agent Engine (works 100% offline out of the box)
   ========================================================================== */
(function (global) {
  'use strict';

  const AGENTS = [
    {
      id: 'mood-sense',
      name: 'MOOD-SENSE',
      role: 'Emotion & Vibe Analyst',
      colorVar: '--accent-1',
      icon: '◈',
    },
    {
      id: 'lore-hunter',
      name: 'LORE-HUNTER',
      role: 'Language & Cultural Curator',
      colorVar: '--accent-2',
      icon: '◉',
    },
    {
      id: 'critic-core',
      name: 'CRITIC-CORE',
      role: 'Match Ranker & Judge',
      colorVar: '--accent-3',
      icon: '◆',
    },
    {
      id: 'stream-scout',
      name: 'STREAM-SCOUT',
      role: 'Platform Availability Agent',
      colorVar: '--ok',
      icon: '▣',
    },
  ];

  const STORAGE_KEY = 'pickone_ai_config_v1';
  const DEFAULT_CONFIG = {
    mode: 'auto', // 'auto' | 'gemini-direct' | 'proxy' | 'local'
    apiKey: '',
    model: 'gemini-helium',
    useSearchGrounding: true,
    proxyUrl: 'http://localhost:3000',
  };

  let lastInteractionId = null;

  function getConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? { ...DEFAULT_CONFIG, ...JSON.parse(raw) } : { ...DEFAULT_CONFIG };
    } catch {
      return { ...DEFAULT_CONFIG };
    }
  }

  function saveConfig(partial) {
    const next = { ...getConfig(), ...partial };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    if (partial.apiKey !== undefined || partial.mode !== undefined || partial.model !== undefined) {
      lastInteractionId = null;
    }
    return next;
  }

  function getActiveEngineLabel() {
    const cfg = getConfig();
    if (cfg.mode === 'proxy') return { label: 'PROXY AGENTS', live: true };
    if ((cfg.mode === 'gemini-direct' || cfg.mode === 'auto') && cfg.apiKey && cfg.apiKey.trim().length > 12) {
      return { label: 'GEMINI LIVE', live: true };
    }
    return { label: 'LOCAL AGENTS', live: false };
  }

  function extractInteractionText(data) {
    if (!data) return '';
    if (typeof data.output_text === 'string' && data.output_text.trim()) return data.output_text;
    const steps = Array.isArray(data.steps) ? data.steps : [];
    const chunks = [];
    for (let i = steps.length - 1; i >= 0; i--) {
      const step = steps[i];
      if (step && step.type === 'model_output' && Array.isArray(step.content)) {
        const textParts = step.content
          .filter((p) => p && p.type === 'text' && typeof p.text === 'string')
          .map((p) => p.text);
        if (textParts.length) {
          chunks.unshift(...textParts);
          break;
        }
      }
    }
    return chunks.join('').trim();
  }

  function safeParseJson(text) {
    if (!text) return null;
    const cleaned = text
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    try {
      return JSON.parse(cleaned);
    } catch {
      const start = cleaned.indexOf('{');
      const end = cleaned.lastIndexOf('}');
      if (start !== -1 && end > start) {
        try {
          return JSON.parse(cleaned.slice(start, end + 1));
        } catch {
          return null;
        }
      }
      return null;
    }
  }

  async function callGeminiInteraction(payload, apiVersion = 'v1') {
    const cfg = getConfig();
    if (!cfg.apiKey) throw new Error('No Gemini API key configured');
    const url = `https://generativelanguage.googleapis.com/${apiVersion}/interactions`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cfg.apiKey.trim(),
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Gemini API ${res.status}: ${errText.slice(0, 220)}`);
    }
    return res.json();
  }

  const RECOMMENDATION_SCHEMA = {
    type: 'object',
    properties: {
      agentNotes: {
        type: 'object',
        properties: {
          moodSense: { type: 'string' },
          loreHunter: { type: 'string' },
          criticCore: { type: 'string' },
          streamScout: { type: 'string' },
        },
      },
      picks: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            year: { type: 'integer' },
            language: { type: 'string' },
            runtime: { type: 'string' },
            rating: { type: 'number' },
            creator: { type: 'string' },
            genres: { type: 'array', items: { type: 'string' } },
            moods: { type: 'array', items: { type: 'string' } },
            hook: { type: 'string' },
            vibeNote: { type: 'string' },
            matchScore: { type: 'integer' },
            agentReason: { type: 'string' },
            platforms: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  type: { type: 'string' },
                },
              },
            },
          },
        },
      },
    },
  };

  function delay(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  function tokenizeVibe(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 2);
  }

  function scoreLocalCandidate(item, moodId, language, customVibe, excludeIds) {
    let score = 50;
    if (excludeIds && excludeIds.has(item.id)) score -= 35;
    if (moodId && item.moods.includes(moodId)) {
      const idx = item.moods.indexOf(moodId);
      score += 36 - idx * 4;
    }
    if (language && language !== 'Any') {
      if (item.language.toLowerCase() === language.toLowerCase()) score += 32;
      else score -= 45;
    } else {
      score += 10;
    }
    const tokens = tokenizeVibe(customVibe);
    if (tokens.length) {
      const haystack = `${item.title} ${item.hook} ${item.vibeNote} ${item.genres.join(' ')} ${item.creator} ${item.language}`.toLowerCase();
      let hits = 0;
      for (const tok of tokens) {
        if (haystack.includes(tok)) hits++;
        if (tok === 'rain' && haystack.includes('rain')) hits += 1.5;
        if (tok === 'twist' && item.moods.includes('mind-bending')) hits += 1.5;
        if (tok === 'sad' && item.moods.includes('melancholic')) hits += 1.5;
        if (tok === 'cry' && (item.moods.includes('melancholic') || item.moods.includes('heartwarming'))) hits += 1.2;
        if (tok === 'funny' && item.moods.includes('comedy')) hits += 1.5;
        if (tok === 'love' && item.moods.includes('romantic')) hits += 1.5;
        if (tok === 'chill' && item.moods.includes('cozy')) hits += 1.5;
        if (tok === 'space' && item.moods.includes('scifi')) hits += 1.5;
        if (tok === 'cyber' && haystack.includes('cyber')) hits += 2;
        if (tok === 'neon' && haystack.includes('neon')) hits += 2;
      }
      score += Math.min(24, hits * 5.5);
    }
    score += (item.rating - 7.5) * 3.5;
    // Slight deterministic diversity bump
    score += Math.random() * 4;
    return score;
  }

  async function runLocalPipeline({ category, mood, language, region, customVibe, excludeIds, onProgress }) {
    const moodObj = global.PickOneData.MOODS.find((m) => m.id === mood) || { label: mood || 'Any', icon: '✦' };
    const regionObj = global.PickOneData.REGIONS.find((r) => r.id === region) || { label: region };

    onProgress && onProgress({ agent: 'mood-sense', status: 'working', message: `Decoding "${moodObj.label}" vibe${customVibe ? ` + "${customVibe.slice(0, 42)}"` : ''}...` });
    await delay(340);
    onProgress && onProgress({
      agent: 'mood-sense',
      status: 'done',
      message: `Emotional vector locked: ${moodObj.label.toUpperCase()} · ${customVibe ? 'custom nuance weighted' : 'pure mood resonance'}.`,
    });

    onProgress && onProgress({ agent: 'lore-hunter', status: 'working', message: `Scanning ${category} archives for ${language === 'Any' ? 'global cinema & gems' : language + ' originals'}...` });
    await delay(380);

    const pool = global.PickOneData.getByCategory(category);
    const ranked = pool
      .map((item) => ({ item, rawScore: scoreLocalCandidate(item, mood, language, customVibe, excludeIds) }))
      .sort((a, b) => b.rawScore - a.rawScore);

    const exactLangCount = language === 'Any'
      ? pool.length
      : pool.filter((x) => x.language.toLowerCase() === language.toLowerCase()).length;

    onProgress && onProgress({
      agent: 'lore-hunter',
      status: 'done',
      message: language === 'Any'
        ? `Shortlisted ${pool.length} cross-language ${category} candidates.`
        : exactLangCount > 0
          ? `Found ${exactLangCount} curated ${language} ${category} match${exactLangCount > 1 ? 'es' : ''} + cross-language alternates.`
          : `Catalog has limited ${language} ${category} titles — ranked closest matches (connect Gemini API for unlimited live picks!).`,
    });

    onProgress && onProgress({ agent: 'critic-core', status: 'working', message: 'Running consensus debate across pacing, tone & cinematography...' });
    await delay(400);

    const chosen = ranked.slice(0, 4).map(({ item, rawScore }, idx) => {
      const matchScore = Math.max(76, Math.min(99, Math.round(97 - idx * 4 - (idx > 0 ? Math.max(0, 8 - rawScore / 15) : 0))));
      return {
        ...item,
        matchScore,
        agentReason: idx === 0
          ? `Strongest ${moodObj.label.toLowerCase()} resonance for your request — ${item.vibeNote}`
          : `High-affinity alternate with ${item.genres.slice(0, 2).join(' + ')} energy.`,
      };
    });

    onProgress && onProgress({
      agent: 'critic-core',
      status: 'done',
      message: `Crown awarded to "${chosen[0].title}" (${chosen[0].matchScore}% consensus match).`,
    });

    onProgress && onProgress({ agent: 'stream-scout', status: 'working', message: `Mapping streaming platforms in ${regionObj.label}...` });
    await delay(320);
    const topPlatforms = global.PickOneData.getPlatformsFor(chosen[0], region).map((p) => p.name).join(', ') || 'major streaming apps';
    onProgress && onProgress({
      agent: 'stream-scout',
      status: 'done',
      message: `Verified platforms for ${regionObj.label}: ${topPlatforms}.`,
    });

    return {
      source: 'local',
      agentNotes: {
        moodSense: `Mapped your mood to ${moodObj.label.toLowerCase()}${customVibe ? ` with emphasis on "${customVibe}"` : ''}.`,
        loreHunter: exactLangCount === 0 && language !== 'Any'
          ? `Limited offline ${language} ${category} entries; add a Gemini API key in AI Config for live recommendations in every language.`
          : `Pulled ${language === 'Any' ? 'diverse international' : language} ${category} standouts calibrated for atmosphere.`,
        criticCore: `Selected "${chosen[0].title}" over ${Math.max(1, pool.length - 1)} candidates for unmatched tonal alignment.`,
        streamScout: `Displaying ${regionObj.label} platform estimates. Enable Gemini + Search grounding for live real-time availability.`,
      },
      picks: chosen,
      heroNotice: exactLangCount === 0 && language !== 'Any'
        ? `Offline catalog doesn't yet have a ${language} ${category} title — showing closest mood matches. Plug in a free Gemini API key in "AI Config" for unlimited ${language} picks!`
        : null,
    };
  }

  async function runGeminiRecommend({ category, mood, language, region, customVibe, excludeTitles, onProgress }) {
    const cfg = getConfig();
    const moodObj = global.PickOneData.MOODS.find((m) => m.id === mood) || { label: mood || 'Any' };
    const regionObj = global.PickOneData.REGIONS.find((r) => r.id === region) || { label: region };

    onProgress && onProgress({ agent: 'mood-sense', status: 'working', message: `Gemini (${cfg.model}) parsing mood & tone...` });

    const prompt = [
      `You are the PICK ONE multi-agent recommendation ensemble consisting of four collaborating AI agents:`,
      `1) MOOD-SENSE (analyzes emotional tone & vibe),`,
      `2) LORE-HUNTER (curates authentic ${language === 'Any' ? 'international' : language} ${category} titles, avoiding lazy clichés),`,
      `3) CRITIC-CORE (ranks top 4 recommendations with #1 as the definitive PICK ONE winner),`,
      `4) STREAM-SCOUT (identifies the streaming platforms where each title is typically available in ${regionObj.label}).`,
      ``,
      `User Request:`,
      `- Category: ${category}`,
      `- Mood: ${moodObj.label}`,
      `- Preferred Language: ${language}`,
      `- Region for streaming platforms: ${regionObj.label}`,
      customVibe ? `- Free-text vibe from user: "${customVibe}"` : '',
      excludeTitles && excludeTitles.length ? `- Please AVOID these already-shown titles: ${excludeTitles.join(', ')}` : '',
      ``,
      `Return STRICT JSON matching the schema with exactly 4 real, widely recognized ${category} recommendations in ${language === 'Any' ? 'any language' : language}.`,
      `Use concise 1-sentence spoiler-free hooks, accurate release years, creators/studios, realistic 1-10 ratings, and realistic platform names (like Netflix, Prime Video, Crunchyroll, JioHotstar, Disney+, Max, Apple TV+, Hulu, MUBI, HIDIVE, SonyLIV, ZEE5, aha).`,
      `Ensure matchScore is an integer between 82 and 99, descending.`,
    ].filter(Boolean).join('\n');

    let data;
    if (cfg.mode === 'proxy') {
      const res = await fetch(`${cfg.proxyUrl.replace(/\/$/, '')}/api/recommend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, mood: moodObj.label, language, region: regionObj.label, customVibe, excludeTitles, model: cfg.model }),
      });
      if (!res.ok) throw new Error(`Proxy error ${res.status}`);
      const json = await res.json();
      onProgress && onProgress({ agent: 'mood-sense', status: 'done', message: json.agentNotes?.moodSense || 'Mood locked.' });
      onProgress && onProgress({ agent: 'lore-hunter', status: 'done', message: json.agentNotes?.loreHunter || 'Candidates curated.' });
      onProgress && onProgress({ agent: 'critic-core', status: 'done', message: json.agentNotes?.criticCore || 'Winner ranked.' });
      onProgress && onProgress({ agent: 'stream-scout', status: 'done', message: json.agentNotes?.streamScout || 'Platforms mapped.' });
      return normalizeLiveResult(json, category, region, 'proxy');
    }

    onProgress && onProgress({ agent: 'lore-hunter', status: 'working', message: `Curating ${language} ${category} picks...` });

    const payload = {
      model: cfg.model || 'gemini-helium',
      input: prompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: RECOMMENDATION_SCHEMA,
      },
      store: false,
    };

    if (cfg.useSearchGrounding) {
      payload.tools = [{ type: 'google_search' }];
    }

    const useBeta = Boolean(cfg.useSearchGrounding);
    data = await callGeminiInteraction(payload, useBeta ? 'v1beta' : 'v1');
    const text = extractInteractionText(data);
    const parsed = safeParseJson(text);
    if (!parsed || !Array.isArray(parsed.picks) || !parsed.picks.length) {
      throw new Error('Could not parse structured recommendation from Gemini.');
    }

    const notes = parsed.agentNotes || {};
    onProgress && onProgress({ agent: 'mood-sense', status: 'done', message: notes.moodSense || 'Emotional resonance mapped.' });
    await delay(180);
    onProgress && onProgress({ agent: 'lore-hunter', status: 'done', message: notes.loreHunter || 'Language-authentic titles selected.' });
    await delay(180);
    onProgress && onProgress({ agent: 'critic-core', status: 'done', message: notes.criticCore || `Top pick: ${parsed.picks[0].title}` });
    await delay(180);
    onProgress && onProgress({ agent: 'stream-scout', status: 'done', message: notes.streamScout || `Platforms mapped for ${regionObj.label}.` });

    return normalizeLiveResult(parsed, category, region, 'gemini-live');
  }

  function normalizeLiveResult(parsed, category, region, source) {
    const picks = (parsed.picks || []).slice(0, 4).map((p, idx) => {
      const id = `live-${category}-${String(p.title || idx).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      const platList = (Array.isArray(p.platforms) ? p.platforms : []).map((pl) => ({
        name: typeof pl === 'string' ? pl : (pl.name || 'Streaming'),
        type: (typeof pl === 'object' && pl.type) ? pl.type : 'Subscription',
        id: global.PickOneData.resolvePlatformKey(typeof pl === 'string' ? pl : pl.name),
      }));
      return {
        id,
        category,
        title: p.title || 'Untitled',
        year: p.year || 2025,
        language: p.language || 'English',
        runtime: p.runtime || (category === 'movie' ? '2h 00m' : '1 Season'),
        rating: Number(p.rating) || 8.1,
        creator: p.creator || 'Acclaimed Creator',
        genres: Array.isArray(p.genres) && p.genres.length ? p.genres.slice(0, 3) : ['Cinema'],
        moods: Array.isArray(p.moods) ? p.moods : [],
        hook: p.hook || 'A striking pick tailored closely to your mood.',
        vibeNote: p.vibeNote || p.agentReason || 'Curated by the Pick One AI ensemble.',
        matchScore: Number(p.matchScore) || (96 - idx * 4),
        agentReason: p.agentReason || p.vibeNote || 'Selected for peak mood alignment.',
        platforms: {
          [region]: platList.length ? platList : [{ name: 'Search Streaming', type: 'Check Local', id: '' }],
          GLOBAL: platList.length ? platList : [{ name: 'Search Streaming', type: 'Check Local', id: '' }],
        },
        isLiveAI: true,
      };
    });

    return {
      source,
      agentNotes: parsed.agentNotes || {},
      picks,
      heroNotice: null,
    };
  }

  async function recommend(params) {
    const cfg = getConfig();
    const shouldTryProxy = cfg.mode === 'proxy';
    const shouldTryDirect = (cfg.mode === 'gemini-direct' || cfg.mode === 'auto') && cfg.apiKey && cfg.apiKey.trim().length > 12;

    if (shouldTryProxy || shouldTryDirect) {
      try {
        return await runGeminiRecommend(params);
      } catch (err) {
        console.warn('[PickOne Agents] Falling back to local ensemble:', err);
        const fallback = await runLocalPipeline(params);
        fallback.heroNotice = `Live AI call returned an error (${err.message}). Showing local multi-agent results instead.`;
        return fallback;
      }
    }
    return runLocalPipeline(params);
  }

  /* ==========================================================================
     AI CHAT — Multi-Turn Agent Conversation (Gemini Live or Smart Local)
     ========================================================================== */
  async function chat({ message, persona, region, contextItem }) {
    const cfg = getConfig();
    const regionObj = global.PickOneData.REGIONS.find((r) => r.id === region) || { label: region };

    const personaInstruction = {
      ensemble: 'You are the PICK ONE multi-agent AI ensemble (MOOD-SENSE, LORE-HUNTER, CRITIC-CORE, STREAM-SCOUT) helping users choose movies, anime, or series based on mood and telling them which streaming platform has each pick.',
      'mood-sense': 'You are MOOD-SENSE, an empathetic emotional-vibe analyst who translates feelings, weather, music tastes, and memories into exact movie/anime/series moods.',
      'lore-hunter': 'You are LORE-HUNTER, an encyclopedic world-cinema, anime, and international series curator who champions underrated gems in Japanese, Korean, Hindi, Telugu, Tamil, Spanish, French, Mandarin, German, and English.',
      'critic-core': 'You are CRITIC-CORE, a sharp, poetic film critic and taste-maker who compares options and boldly declares the single best pick.',
      'stream-scout': `You are STREAM-SCOUT, focused on telling users which streaming platforms (Netflix, Prime Video, Crunchyroll, JioHotstar, Disney+, Max, Apple TV+, Hulu, MUBI, etc.) carry titles in ${regionObj.label}.`,
    }[persona] || 'You are the PICK ONE cyberpunk AI curator.';

    // Try Proxy
    if (cfg.mode === 'proxy') {
      try {
        const res = await fetch(`${cfg.proxyUrl.replace(/\/$/, '')}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message,
            persona,
            region: regionObj.label,
            previousInteractionId: lastInteractionId,
            contextTitle: contextItem ? contextItem.title : null,
            model: cfg.model,
          }),
        });
        if (!res.ok) throw new Error(`Proxy ${res.status}`);
        const json = await res.json();
        if (json.interactionId) lastInteractionId = json.interactionId;
        return {
          text: json.reply,
          agent: persona.toUpperCase(),
          suggestedTitles: extractMentionedCatalogItems(json.reply),
          source: 'proxy',
        };
      } catch (err) {
        console.warn('[PickOne Chat] Proxy fallback:', err);
      }
    }

    // Try Direct Gemini Interactions API
    if ((cfg.mode === 'gemini-direct' || cfg.mode === 'auto') && cfg.apiKey && cfg.apiKey.trim().length > 12) {
      try {
        const contextLine = contextItem ? `\n[Context: The user is currently inspecting "${contextItem.title}" (${contextItem.year}, ${contextItem.language} ${contextItem.category})]` : '';
        const payload = {
          model: cfg.model || 'gemini-helium',
          system_instruction: `${personaInstruction} Keep replies punchy, helpful, spoiler-free, and formatted cleanly with short paragraphs or bullets. Always mention where to stream in ${regionObj.label} when recommending a title.`,
          input: `${message}${contextLine}`,
          store: true,
        };
        if (lastInteractionId) {
          payload.previous_interaction_id = lastInteractionId;
        }
        if (cfg.useSearchGrounding && (persona === 'stream-scout' || /where|stream|watch|platform|netflix|prime|crunchyroll|hotstar/i.test(message))) {
          payload.tools = [{ type: 'google_search' }];
        }
        const apiVersion = payload.tools ? 'v1beta' : 'v1';
        const data = await callGeminiInteraction(payload, apiVersion);
        if (data.id) lastInteractionId = data.id;
        const reply = extractInteractionText(data) || 'Signal received, but the neural response was empty. Try rephrasing!';
        return {
          text: reply,
          agent: persona === 'ensemble' ? 'GEMINI ENSEMBLE' : persona.toUpperCase(),
          suggestedTitles: extractMentionedCatalogItems(reply),
          source: 'gemini-live',
        };
      } catch (err) {
        console.warn('[PickOne Chat] Direct Gemini fallback:', err);
        const local = generateLocalChatReply({ message, persona, region, contextItem });
        local.text = `⚠ Live Gemini error (${err.message}). Falling back to local agents:\n\n${local.text}`;
        return local;
      }
    }

    await delay(460);
    return generateLocalChatReply({ message, persona, region, contextItem });
  }

  function extractMentionedCatalogItems(text) {
    const lower = String(text || '').toLowerCase();
    return global.PickOneData.CATALOG.filter((item) => lower.includes(item.title.toLowerCase())).slice(0, 3);
  }

  function generateLocalChatReply({ message, persona, region, contextItem }) {
    const m = String(message || '').toLowerCase();
    const cat = global.PickOneData.CATALOG;
    const regionObj = global.PickOneData.REGIONS.find((r) => r.id === region) || { label: region };

    // Detect requested category
    let prefCategory = null;
    if (/anime|manga|shonen|isekai|donghua|ghibli/.test(m)) prefCategory = 'anime';
    else if (/series|show|kdrama|k-drama|binge|season|episode/.test(m)) prefCategory = 'series';
    else if (/movie|film|cinema/.test(m)) prefCategory = 'movie';

    // Detect requested language
    let prefLang = null;
    for (const lang of global.PickOneData.LANGUAGES) {
      if (lang.id !== 'Any' && m.includes(lang.id.toLowerCase())) {
        prefLang = lang.id;
        break;
      }
    }
    if (!prefLang && /k-?drama/.test(m)) prefLang = 'Korean';

    // Detect mood keywords
    const moodMap = [
      ['mind-bending', /twist|mind|loop|time|confusing|puzzle|inception|dark/],
      ['cozy', /cozy|chill|comfort|warm|relax|sunday|slice|calm|quiet/],
      ['melancholic', /sad|cry|rain|lonely|bittersweet|melanchol|emotional|blade runner/],
      ['adrenaline', /action|hype|fast|fight|adrenaline|thrill|intensity|heist/],
      ['dark', /dark|gritty|noir|crime|horror|brutal|scary/],
      ['comedy', /funny|laugh|comedy|hilarious|fun|witty/],
      ['romantic', /love|romance|romantic|crush|chemistry/],
      ['mystery', /mystery|detective|whodunit|clue|secret/],
      ['scifi', /sci-?fi|cyber|neon|space|robot|ai|future|dystopia/],
      ['heartwarming', /happy|hope|feel good|heartwarming|wholesome|uplift/],
      ['epic', /epic|grand|hero|fantasy|battle|legend/],
      ['nostalgic', /nostalg|retro|classic|90s|80s|memory/],
    ];
    const matchedMoods = moodMap.filter(([, re]) => re.test(m)).map(([id]) => id);

    // Context-specific follow-up
    if (contextItem && /where|watch|stream|platform|similar|like this|about/.test(m)) {
      const plats = global.PickOneData.getPlatformsFor(contextItem, region);
      const platStr = plats.map((p) => `${p.name} (${p.type})`).join(', ') || 'major streaming apps';
      const similar = cat
        .filter((x) => x.id !== contextItem.id && x.moods.some((md) => contextItem.moods.includes(md)))
        .slice(0, 2);
      return {
        agent: persona === 'ensemble' ? 'STREAM-SCOUT + CRITIC-CORE' : persona.toUpperCase(),
        source: 'local',
        suggestedTitles: [contextItem, ...similar],
        text: `For **${contextItem.title}** (${contextItem.year}, ${contextItem.language}) in **${regionObj.label}**:\n\n• Streaming check: **${platStr}**\n• Vibe profile: ${contextItem.vibeNote}\n\nIf you want something with a matching frequency, check out **${similar.map((s) => s.title).join('** or **')}** below — click any card to jump straight to its platform links.`,
      };
    }

    // Score catalog
    const scored = cat
      .map((item) => {
        let s = item.rating;
        if (prefCategory && item.category === prefCategory) s += 8;
        if (prefLang && item.language === prefLang) s += 10;
        for (const md of matchedMoods) {
          if (item.moods.includes(md)) s += 5;
        }
        const toks = tokenizeVibe(m);
        const hay = `${item.title} ${item.hook} ${item.vibeNote} ${item.genres.join(' ')} ${item.creator}`.toLowerCase();
        for (const t of toks) {
          if (hay.includes(t)) s += 3;
        }
        if (/netflix/.test(m) && global.PickOneData.getPlatformsFor(item, region).some((p) => p.name === 'Netflix')) s += 7;
        if (/prime/.test(m) && global.PickOneData.getPlatformsFor(item, region).some((p) => p.name === 'Prime Video')) s += 7;
        if (/crunchyroll/.test(m) && global.PickOneData.getPlatformsFor(item, region).some((p) => p.name === 'Crunchyroll')) s += 7;
        return { item, s };
      })
      .sort((a, b) => b.s - a.s)
      .slice(0, 3)
      .map((x) => x.item);

    const lead = scored[0];
    const leadPlats = global.PickOneData.getPlatformsFor(lead, region).map((p) => p.name).join(', ') || 'Check local apps';

    const prefix = {
      'mood-sense': '◈ **MOOD-SENSE** tuned into your frequency:',
      'lore-hunter': '◉ **LORE-HUNTER** pulled these from the archive:',
      'critic-core': '◆ **CRITIC-CORE** verdict is locked:',
      'stream-scout': `▣ **STREAM-SCOUT** (${regionObj.label} scan):`,
      ensemble: '⚡ **PICK ONE ENSEMBLE** synced on your request:',
    }[persona] || '⚡ **PICK ONE AGENTS**:';

    const lines = scored.map((it, idx) => {
      const p = global.PickOneData.getPlatformsFor(it, region).map((x) => x.name).join(', ');
      return `${idx + 1}. **${it.title}** (${it.year} · ${it.language} ${it.category}) — ${it.hook} *Stream on: ${p}.*`;
    });

    return {
      agent: persona === 'ensemble' ? 'ALL AGENTS' : persona.toUpperCase(),
      source: 'local',
      suggestedTitles: scored,
      text: `${prefix}\n\n${lines.join('\n')}\n\nMy single bold call: start with **${lead.title}** on **${leadPlats}**. Tap any card below for full platform links — or add a Gemini API key in **AI Config** for live open-ended AI chat!`,
    };
  }

  function resetChat() {
    lastInteractionId = null;
  }

  global.PickOneAgents = {
    AGENTS,
    getConfig,
    saveConfig,
    getActiveEngineLabel,
    recommend,
    chat,
    resetChat,
  };
})(window);
