# Security Policy

## API Key Safety
- **Never commit** your `GEMINI_API_KEY` or `.env` file to GitHub.
- When using **pick one** locally in the browser (`AI Config` modal), your key is stored only in your browser's `localStorage` and sent directly to `https://generativelanguage.googleapis.com`.
- When deploying publicly for multiple users, **always run `server.js`** (or an equivalent backend proxy) with `GEMINI_API_KEY` set as a server environment variable so your key is never exposed in client-side code.

## Reporting a Vulnerability
If you find a security vulnerability (such as XSS, secret leakage, or server proxy issues), please do **not** open a public issue with exploit details. Contact the maintainer directly via GitHub security advisories (`Security` tab → `Report a vulnerability`).

We aim to acknowledge reports within 72 hours and ship a fix as quickly as possible.
