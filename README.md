# pick one // Cyberpunk Mood Discovery AI

[![License: MIT](https://img.shields.io/badge/License-MIT-00f0ff.svg)](LICENSE)
[![Powered by Gemini](https://img.shields.io/badge/AI-Google%20Gemini-ff2a85.svg)](https://ai.google.dev/)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-00ff9d.svg)](CONTRIBUTING.md)
[![Deploy: GitHub Pages](https://img.shields.io/badge/Deploy-GitHub%20Pages-9d4edd.svg)](.github/workflows/pages.yml)

**Don't scroll for an hour. Just pick one.**

An open-source, cyberpunk-themed web app that recommends **Movies**, **Anime**, and **Series** based on your current mood and language — powered by a **4-agent AI ensemble** (`MOOD-SENSE`, `LORE-HUNTER`, `CRITIC-CORE`, `STREAM-SCOUT`) with **Google Gemini Interactions API** support, real HD poster art, drifting poster worlds, and regional streaming platform availability.

---

## Features

- **Menu Bar:** `Movie`, `Anime`, `Series`, and `AI Chat`
- **Category-Shifting Poster Worlds:** Clicking `Movie`, `Anime`, or `Series` transforms the interface theme and fills the background with **3 continuously moving, clickable poster lanes** (cinema spotlight for Movies, digital sakura & katakana watermark for Anime, episodic radar sweep for Series).
- **3 Cyberpunk Themes:**
  - **Neon** *(default)* — Obsidian, electric cyan & hot magenta
  - **Amber** — Smoked carbon, solar amber & crimson
  - **Ghost** — Abyssal emerald, phosphor green & ice cyan
- **Mood → Language → Multi-Agent Pick → Streaming Platforms:**
  1. Choose from 12 moods (plus an optional free-text vibe box).
  2. Choose a language (`English`, `Japanese`, `Korean`, `Hindi`, `Telugu`, `Tamil`, `Spanish`, `French`, `Mandarin`, `German`, or `Any Language`).
  3. Watch 4 collaborating AI agents analyze, curate, rank, and map streaming platforms.
  4. Get a **#1 pick one** hero card + 3 runner-ups with regional streaming links (`India`, `US`, `UK`, `Japan`, `Global`).
- **Real Poster Art & Live Fetching:**
  - Ships with 6 bespoke local cyberpunk poster images in `assets/posters/` for instant load & offline fallback.
  - Automatically fetches official HD posters via zero-key public APIs (**AniList**, **Jikan/MAL**, **TVMaze**, **iTunes Search**, and **Wikipedia**) and caches them in `localStorage`.
- **AI Chat:** Multi-turn chat with switchable agent personas (`All Agents`, `MOOD-SENSE`, `LORE-HUNTER`, `CRITIC-CORE`, `STREAM-SCOUT`) and clickable inline title cards.
- **Watchlist Drawer & Cyber SFX:** Local browser watchlist persistence and optional muted-by-default Web Audio synth blips.

---

## Quick Start

### Option 1: Zero-Install (Static Website)
Just open [`index.html`](index.html) in Chrome, Edge, or any modern browser — no build step required.
- Works offline immediately using the built-in 39-title curated catalog and local 4-agent engine.
- Click **LOCAL AGENTS** in the top-right bar anytime to enter a Google Gemini API key (stored only in your browser's `localStorage`) for live Gemini recommendations and Google Search platform grounding.

### Option 2: Run With the Node.js Proxy Backend (Recommended for Public Hosting)
Keep your `GEMINI_API_KEY` safely on the server instead of the browser:

```bash
npm install
cp .env.example .env   # Windows: copy .env.example .env
# Edit .env and set GEMINI_API_KEY=your_key_here
npm start
```

Open `http://localhost:3000`, click **AI Config**, and select **Local Node.js Proxy (server.js)**.

---

## Deploy Your Own Open-Source Site

### GitHub Pages (Static Frontend — Free)
This repo includes [`.github/workflows/pages.yml`](.github/workflows/pages.yml).
1. Push this repository to GitHub (`main` branch).
2. In your GitHub repo, open **Settings → Pages → Source** and pick **GitHub Actions**.
3. Every push to `main` deploys `https://<your-username>.github.io/<repo-name>/` automatically!

### Render / Railway / Fly.io (With `server.js` Gemini Proxy)
Set your build command to `npm install`, start command to `npm start`, and add `GEMINI_API_KEY` as a secret environment variable.

---

## Architecture

```text
pick-one/
├── index.html              # App shell, navigation, views & modals
├── styles.css              # 3 cyberpunk themes, category FX & drifting poster lanes
├── js/
│   ├── data.js             # Curated catalog (Movies, Anime, Series), moods, languages & platforms
│   ├── images.js           # Live official HD poster fetcher + localStorage cache
│   ├── posters.js          # Procedural cyberpunk SVG poster generator (offline fallback)
│   ├── agents.js           # 4-agent AI orchestration (Local + Gemini Interactions API)
│   └── app.js              # UI state, poster walls, chat, watchlist & modals
├── assets/posters/         # Bundled local cyberpunk poster artwork
├── server.js               # Optional Node.js + @google/genai backend proxy
├── package.json            # Dependencies for optional server.js
└── .github/                # Issue/PR templates & GitHub Pages workflow
```

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md), follow our [Code of Conduct](CODE_OF_CONDUCT.md), and report security issues per [SECURITY.md](SECURITY.md).

You can also suggest new movies, anime, or series via the **Add a title** issue template!

## License

Licensed under the [MIT License](LICENSE).
