# Contributing to pick one

Thank you for helping make **pick one** better! Contributions of every size are welcome — new movies/anime/series, better regional streaming availability, new cyberpunk themes, AI agent improvements, accessibility fixes, and documentation.

## Ways to Contribute

### 1. Add a Movie, Anime, or Series
Open `js/data.js` and add a new entry to the `CATALOG` array:
```js
{
  id: 'mv-your-title', // Prefix: mv-, an-, or sr-
  category: 'movie',   // 'movie' | 'anime' | 'series'
  title: 'Your Title',
  year: 2024,
  language: 'English', // Match an entry in LANGUAGES
  runtime: '2h 00m',
  rating: 8.2,
  creator: 'Director or Studio',
  genres: ['Sci-Fi', 'Thriller'],
  moods: ['mind-bending', 'scifi'], // Match IDs in MOODS
  hook: 'One concise spoiler-free sentence.',
  vibeNote: 'Short atmosphere note.',
  palette: ['#00f0ff', '#0b0b1b', '#ff2a85'],
  motif: 'skyline',
  platforms: {
    IN: [{ id: 'netflix', type: 'Subscription' }],
    US: [{ id: 'netflix', type: 'Subscription' }],
    GLOBAL: [{ id: 'netflix', type: 'Subscription' }],
  },
}
```
> Don't have a custom poster? No problem — `js/images.js` automatically fetches official HD posters via AniList / TVMaze / iTunes Search / Wikipedia and falls back cleanly.

### 2. Add a New Cyberpunk Theme
1. Add a `[data-theme="your-theme"]` CSS variable block in `styles.css`.
2. Add a button inside `.theme-switcher` in `index.html`.
3. Add the theme id to the allow-list inside `applyTheme()` in `js/app.js`.

### 3. Improve the AI Agents
- Client-side orchestration lives in `js/agents.js` (zero-build offline + direct Gemini Interactions API).
- Optional Node.js server proxy lives in `server.js` (uses `@google/genai`).
- Keep any API keys strictly out of commits — use `.env` (gitignored) or the browser's `AI Config` modal.

## Pull Request Checklist
- [ ] Tested locally in Chrome or Edge (`index.html` or `npm start`).
- [ ] No API keys, `.env` files, or secrets included.
- [ ] No broken console errors or missing asset paths.
- [ ] Follows the existing code style and keeps dependencies minimal.

## Local Development
- **Static preview (no build needed):** Open `index.html` directly or serve with any static HTTP server.
- **Full Node.js + Gemini proxy:**
  ```bash
  npm install
  cp .env.example .env
  # set GEMINI_API_KEY in .env
  npm start
  ```

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
