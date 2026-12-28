/* ==========================================================================
   PICK ONE — Procedural Cyberpunk Poster Artwork Engine
   Renders crisp, evocative SVG poster cards for every movie, anime & series
   (works 100% offline with zero broken images + generates art for live AI picks)
   ========================================================================== */
(function (global) {
  'use strict';

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function wrapTitle(title, maxChars) {
    const words = String(title || 'Untitled').split(/\s+/);
    const lines = [];
    let current = '';
    for (const w of words) {
      if ((current + ' ' + w).trim().length <= maxChars) {
        current = (current + ' ' + w).trim();
      } else {
        if (current) lines.push(current);
        current = w;
      }
    }
    if (current) lines.push(current);
    return lines.slice(0, 3);
  }

  function buildMotif(motif, c1, c2, c3, uid) {
    switch (motif) {
      case 'skyline':
        return `
          <circle cx="150" cy="108" r="56" fill="url(#glow-${uid})" opacity="0.9"/>
          <path d="M0 240 L0 165 L28 165 L28 140 L52 140 L52 175 L76 175 L76 112 L106 112 L106 168 L128 168 L128 92 L152 92 L152 150 L176 150 L176 122 L200 122 L200 240 Z" fill="${c2}" opacity="0.92"/>
          <rect x="84" y="122" width="4" height="5" fill="${c1}"/>
          <rect x="94" y="136" width="4" height="5" fill="${c3}"/>
          <rect x="135" y="104" width="5" height="6" fill="${c1}"/>
          <rect x="142" y="122" width="3" height="10" fill="${c3}"/>
          <rect x="34" y="150" width="3" height="4" fill="${c1}"/>
          <line x1="0" y1="196" x2="200" y2="196" stroke="${c3}" stroke-width="1.2" opacity="0.5"/>
          <line x1="18" y1="0" x2="18" y2="196" stroke="${c1}" stroke-width="0.6" opacity="0.35" stroke-dasharray="4 6"/>
          <line x1="168" y1="0" x2="168" y2="196" stroke="${c3}" stroke-width="0.6" opacity="0.3" stroke-dasharray="3 7"/>
        `;
      case 'comet':
        return `
          <circle cx="145" cy="80" r="64" fill="url(#glow-${uid})" opacity="0.75"/>
          <path d="M-10 38 L160 112 L146 120 Z" fill="${c1}" opacity="0.88"/>
          <path d="M12 28 L170 105" stroke="#ffffff" stroke-width="2" opacity="0.9"/>
          <circle cx="160" cy="112" r="5" fill="#ffffff"/>
          <circle cx="160" cy="112" r="14" fill="${c3}" opacity="0.35"/>
          <path d="M0 198 Q75 156 130 180 T200 165 L200 280 L0 280 Z" fill="${c2}" opacity="0.95"/>
          <circle cx="42" cy="70" r="1.4" fill="#fff"/>
          <circle cx="88" cy="42" r="1.8" fill="${c3}"/>
          <circle cx="176" cy="52" r="1.3" fill="#fff"/>
          <circle cx="62" cy="118" r="1.1" fill="${c1}"/>
        `;
      case 'portal':
        return `
          <circle cx="100" cy="120" r="76" fill="none" stroke="${c1}" stroke-width="2" opacity="0.5" stroke-dasharray="10 6"/>
          <circle cx="100" cy="120" r="58" fill="none" stroke="${c3}" stroke-width="3" opacity="0.8"/>
          <circle cx="100" cy="120" r="40" fill="url(#glow-${uid})" opacity="0.95"/>
          <polygon points="100,40 166,158 34,158" fill="none" stroke="#ffffff" stroke-width="1.2" opacity="0.45"/>
          <line x1="0" y1="120" x2="200" y2="120" stroke="${c3}" stroke-width="0.7" opacity="0.35"/>
          <line x1="100" y1="10" x2="100" y2="230" stroke="${c1}" stroke-width="0.7" opacity="0.35"/>
        `;
      case 'clock':
        return `
          <circle cx="100" cy="118" r="68" fill="none" stroke="${c1}" stroke-width="2.5" opacity="0.75"/>
          <circle cx="100" cy="118" r="56" fill="none" stroke="${c3}" stroke-width="1" stroke-dasharray="3 5" opacity="0.8"/>
          <circle cx="100" cy="118" r="46" fill="url(#glow-${uid})" opacity="0.55"/>
          <line x1="100" y1="118" x2="100" y2="66" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>
          <line x1="100" y1="118" x2="138" y2="132" stroke="${c1}" stroke-width="2" stroke-linecap="round"/>
          <circle cx="100" cy="118" r="5" fill="${c3}"/>
          <path d="M22 184 Q100 160 178 184" fill="none" stroke="${c3}" stroke-width="1.4" opacity="0.5"/>
        `;
      case 'corridor':
        return `
          <polygon points="0,0 200,0 132,96 68,96" fill="${c2}" opacity="0.65"/>
          <polygon points="0,240 200,240 132,148 68,148" fill="${c1}" opacity="0.18"/>
          <rect x="68" y="96" width="64" height="52" fill="url(#glow-${uid})" opacity="0.9"/>
          <line x1="0" y1="0" x2="68" y2="96" stroke="${c3}" stroke-width="1" opacity="0.6"/>
          <line x1="200" y1="0" x2="132" y2="96" stroke="${c3}" stroke-width="1" opacity="0.6"/>
          <line x1="0" y1="240" x2="68" y2="148" stroke="${c1}" stroke-width="1" opacity="0.6"/>
          <line x1="200" y1="240" x2="132" y2="148" stroke="${c1}" stroke-width="1" opacity="0.6"/>
          <rect x="92" y="108" width="16" height="40" fill="${c2}" opacity="0.9"/>
        `;
      case 'glitch':
        return `
          <rect x="24" y="54" width="152" height="122" fill="none" stroke="${c1}" stroke-width="3" opacity="0.9"/>
          <rect x="34" y="62" width="144" height="114" fill="url(#glow-${uid})" opacity="0.55"/>
          <rect x="12" y="88" width="120" height="8" fill="${c3}" opacity="0.85"/>
          <rect x="66" y="114" width="126" height="6" fill="${c1}" opacity="0.85"/>
          <rect x="20" y="142" width="90" height="10" fill="#ffffff" opacity="0.22"/>
          <path d="M52 174 L100 72 L148 174 Z" fill="none" stroke="#fff" stroke-width="1.5" opacity="0.5"/>
        `;
      case 'rain':
        return `
          <circle cx="100" cy="96" r="54" fill="url(#glow-${uid})" opacity="0.85"/>
          <line x1="30" y1="0" x2="12" y2="210" stroke="${c3}" stroke-width="1" opacity="0.35"/>
          <line x1="68" y1="10" x2="50" y2="230" stroke="#ffffff" stroke-width="0.8" opacity="0.28"/>
          <line x1="118" y1="0" x2="96" y2="220" stroke="${c1}" stroke-width="1" opacity="0.4"/>
          <line x1="158" y1="0" x2="140" y2="220" stroke="${c3}" stroke-width="0.8" opacity="0.35"/>
          <line x1="184" y1="12" x2="164" y2="210" stroke="#ffffff" stroke-width="0.7" opacity="0.25"/>
          <rect x="74" y="128" width="52" height="58" rx="4" fill="${c2}" opacity="0.88"/>
          <rect x="86" y="138" width="28" height="22" fill="${c1}" opacity="0.45"/>
        `;
      case 'maze':
        return `
          <rect x="34" y="52" width="132" height="132" fill="none" stroke="${c1}" stroke-width="2" opacity="0.65"/>
          <rect x="52" y="70" width="96" height="96" fill="none" stroke="${c3}" stroke-width="2" opacity="0.8"/>
          <rect x="70" y="88" width="60" height="60" fill="url(#glow-${uid})" opacity="0.9"/>
          <rect x="88" y="106" width="24" height="24" fill="${c2}"/>
          <line x1="100" y1="52" x2="100" y2="88" stroke="#fff" stroke-width="1.5" opacity="0.6"/>
          <line x1="148" y1="118" x2="166" y2="118" stroke="#fff" stroke-width="1.5" opacity="0.6"/>
        `;
      case 'stairs':
        return `
          <circle cx="100" cy="86" r="56" fill="url(#glow-${uid})" opacity="0.8"/>
          <path d="M22 206 L22 178 L52 178 L52 152 L84 152 L84 126 L116 126 L116 100 L148 100 L148 74 L180 74 L180 206 Z" fill="${c2}" opacity="0.94"/>
          <path d="M22 178 L52 178 M52 152 L84 152 M84 126 L116 126 M116 100 L148 100 M148 74 L180 74" stroke="${c1}" stroke-width="2.5"/>
        `;
      case 'moon':
        return `
          <circle cx="108" cy="96" r="50" fill="url(#glow-${uid})" opacity="0.95"/>
          <circle cx="128" cy="84" r="44" fill="${c2}" opacity="0.95"/>
          <path d="M0 176 Q60 150 110 172 T200 158 L200 280 L0 280 Z" fill="${c2}" opacity="0.9"/>
          <circle cx="48" cy="60" r="1.8" fill="${c3}"/>
          <circle cx="164" cy="48" r="1.5" fill="#fff"/>
          <circle cx="64" cy="128" r="1.2" fill="${c1}"/>
        `;
      case 'mountain':
        return `
          <circle cx="100" cy="92" r="52" fill="url(#glow-${uid})" opacity="0.8"/>
          <polygon points="0,192 78,86 146,192" fill="${c2}" opacity="0.92"/>
          <polygon points="74,192 138,108 200,192" fill="${c2}" opacity="0.86"/>
          <polygon points="78,86 94,110 62,110" fill="${c3}" opacity="0.78"/>
          <line x1="0" y1="192" x2="200" y2="192" stroke="${c1}" stroke-width="1.5" opacity="0.7"/>
        `;
      case 'temple':
        return `
          <circle cx="100" cy="112" r="64" fill="url(#glow-${uid})" opacity="0.75"/>
          <polygon points="100,44 150,104 50,104" fill="${c2}" stroke="${c1}" stroke-width="1.5"/>
          <rect x="64" y="104" width="72" height="74" fill="${c2}"/>
          <rect x="88" y="128" width="24" height="50" fill="${c1}" opacity="0.85"/>
          <line x1="34" y1="178" x2="166" y2="178" stroke="${c3}" stroke-width="2"/>
        `;
      case 'flame':
      case 'spark':
        return `
          <circle cx="100" cy="116" r="68" fill="url(#glow-${uid})" opacity="0.85"/>
          <path d="M100 38 C140 88 158 134 100 182 C42 134 60 88 100 38 Z" fill="${c1}" opacity="0.85"/>
          <path d="M100 76 C122 108 130 138 100 164 C70 138 78 108 100 76 Z" fill="${c3}" opacity="0.9"/>
          <circle cx="100" cy="134" r="10" fill="#fff" opacity="0.9"/>
        `;
      case 'prism':
        return `
          <circle cx="100" cy="116" r="64" fill="url(#glow-${uid})" opacity="0.65"/>
          <polygon points="100,42 162,162 38,162" fill="none" stroke="${c1}" stroke-width="2.5"/>
          <line x1="0" y1="118" x2="72" y2="108" stroke="#ffffff" stroke-width="2.5" opacity="0.9"/>
          <line x1="128" y1="106" x2="200" y2="86" stroke="${c1}" stroke-width="3"/>
          <line x1="128" y1="114" x2="200" y2="116" stroke="${c3}" stroke-width="3"/>
          <line x1="128" y1="122" x2="200" y2="146" stroke="#ffffff" stroke-width="2" opacity="0.7"/>
        `;
      case 'highway':
        return `
          <circle cx="100" cy="96" r="56" fill="url(#glow-${uid})" opacity="0.88"/>
          <line x1="0" y1="120" x2="200" y2="120" stroke="${c3}" stroke-width="1.4" opacity="0.7"/>
          <polygon points="100,120 18,220 182,220" fill="${c2}" opacity="0.9"/>
          <line x1="100" y1="120" x2="100" y2="220" stroke="${c1}" stroke-width="2" stroke-dasharray="10 8"/>
          <line x1="100" y1="120" x2="18" y2="220" stroke="${c1}" stroke-width="1.8"/>
          <line x1="100" y1="120" x2="182" y2="220" stroke="${c3}" stroke-width="1.8"/>
        `;
      case 'radar':
        return `
          <circle cx="100" cy="118" r="68" fill="none" stroke="${c1}" stroke-width="1.4" opacity="0.55"/>
          <circle cx="100" cy="118" r="46" fill="none" stroke="${c1}" stroke-width="1.2" opacity="0.7"/>
          <circle cx="100" cy="118" r="24" fill="url(#glow-${uid})" opacity="0.9"/>
          <line x1="100" y1="42" x2="100" y2="194" stroke="${c3}" stroke-width="0.9" opacity="0.5"/>
          <line x1="24" y1="118" x2="176" y2="118" stroke="${c3}" stroke-width="0.9" opacity="0.5"/>
          <path d="M100 118 L152 72" stroke="#fff" stroke-width="2"/>
          <circle cx="136" cy="96" r="4" fill="${c3}"/>
        `;
      case 'orbit':
        return `
          <circle cx="100" cy="116" r="36" fill="url(#glow-${uid})" opacity="0.95"/>
          <ellipse cx="100" cy="116" rx="74" ry="22" fill="none" stroke="${c1}" stroke-width="2" transform="rotate(-18 100 116)"/>
          <ellipse cx="100" cy="116" rx="58" ry="14" fill="none" stroke="${c3}" stroke-width="1.2" transform="rotate(24 100 116)" opacity="0.8"/>
          <circle cx="164" cy="98" r="5" fill="#fff"/>
        `;
      case 'keys':
        return `
          <circle cx="100" cy="108" r="64" fill="url(#glow-${uid})" opacity="0.7"/>
          <rect x="30" y="138" width="16" height="58" fill="#ffffff" opacity="0.9"/>
          <rect x="50" y="138" width="16" height="58" fill="#ffffff" opacity="0.9"/>
          <rect x="70" y="138" width="16" height="58" fill="#ffffff" opacity="0.9"/>
          <rect x="90" y="138" width="16" height="58" fill="#ffffff" opacity="0.9"/>
          <rect x="110" y="138" width="16" height="58" fill="#ffffff" opacity="0.9"/>
          <rect x="130" y="138" width="16" height="58" fill="#ffffff" opacity="0.9"/>
          <rect x="150" y="138" width="16" height="58" fill="#ffffff" opacity="0.9"/>
          <rect x="42" y="138" width="11" height="34" fill="${c2}"/>
          <rect x="62" y="138" width="11" height="34" fill="${c2}"/>
          <rect x="102" y="138" width="11" height="34" fill="${c2}"/>
          <rect x="122" y="138" width="11" height="34" fill="${c2}"/>
          <rect x="142" y="138" width="11" height="34" fill="${c2}"/>
          <line x1="28" y1="138" x2="170" y2="138" stroke="${c1}" stroke-width="2.5"/>
        `;
      case 'wall':
        return `
          <circle cx="100" cy="84" r="56" fill="url(#glow-${uid})" opacity="0.82"/>
          <rect x="0" y="128" width="200" height="84" fill="${c2}"/>
          <line x1="0" y1="148" x2="200" y2="148" stroke="${c1}" stroke-width="1" opacity="0.5"/>
          <line x1="0" y1="170" x2="200" y2="170" stroke="${c1}" stroke-width="1" opacity="0.4"/>
          <line x1="40" y1="128" x2="40" y2="196" stroke="${c3}" stroke-width="1" opacity="0.35"/>
          <line x1="100" y1="128" x2="100" y2="196" stroke="${c3}" stroke-width="1" opacity="0.35"/>
          <line x1="160" y1="128" x2="160" y2="196" stroke="${c3}" stroke-width="1" opacity="0.35"/>
        `;
      case 'star':
      default:
        return `
          <circle cx="100" cy="112" r="64" fill="url(#glow-${uid})" opacity="0.78"/>
          <polygon points="100,48 114,96 164,96 123,125 138,172 100,142 62,172 77,125 36,96 86,96" fill="none" stroke="${c1}" stroke-width="2"/>
          <polygon points="100,72 110,104 142,104 116,122 126,154 100,134 74,154 84,122 58,104 90,104" fill="${c3}" opacity="0.65"/>
        `;
    }
  }

  const MOTIFS = ['skyline', 'comet', 'portal', 'clock', 'corridor', 'glitch', 'rain', 'maze', 'stairs', 'moon', 'mountain', 'temple', 'prism', 'highway', 'radar', 'orbit', 'star'];
  const FALLBACK_PALETTES = [
    ['#00f0ff', '#09071a', '#ff2a85'],
    ['#ff9e00', '#120804', '#ff3b30'],
    ['#00ff9d', '#04120c', '#00b4d8'],
    ['#a855f7', '#0e061d', '#f472b6'],
    ['#38bdf8', '#081224', '#fbbf24'],
    ['#f43f5e', '#17060d', '#fb923c'],
  ];

  let posterSeq = 0;

  /**
   * Build an inline SVG poster string for any title item (catalog or live AI pick)
   */
  function renderPosterSVG(item, extraClass) {
    const seed = hashStr(item.id || item.title || 'pick');
    const pal = Array.isArray(item.palette) && item.palette.length === 3
      ? item.palette
      : FALLBACK_PALETTES[seed % FALLBACK_PALETTES.length];
    const [c1, c2, c3] = pal;
    const motif = item.motif || MOTIFS[seed % MOTIFS.length];
    const uid = `p${seed}_${++posterSeq}`;
    const lines = wrapTitle(item.title, 14);
    const catLabel = (item.category || 'movie').toUpperCase();
    const langShort = (item.language || 'INTL').slice(0, 3).toUpperCase();
    const yearStr = item.year || '2026';
    const ratingStr = item.rating ? `★ ${Number(item.rating).toFixed(1)}` : 'AI PICK';

    const titleSvg = lines
      .map((line, i) => {
        const y = 212 + i * 19 - (lines.length - 1) * 9;
        return `<text x="16" y="${y}" fill="#ffffff" font-family="Rajdhani, Space Grotesk, sans-serif" font-weight="700" font-size="18" letter-spacing="0.4">${esc(line)}</text>`;
      })
      .join('');

    return `
      <svg class="poster-svg ${extraClass || ''}" viewBox="0 0 200 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(item.title)} poster">
        <defs>
          <linearGradient id="bg-${uid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${c2}"/>
            <stop offset="55%" stop-color="#05050a"/>
            <stop offset="100%" stop-color="${c1}" stop-opacity="0.32"/>
          </linearGradient>
          <radialGradient id="glow-${uid}" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stop-color="${c1}" stop-opacity="0.95"/>
            <stop offset="55%" stop-color="${c3}" stop-opacity="0.4"/>
            <stop offset="100%" stop-color="${c2}" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="fade-${uid}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#05050a" stop-opacity="0"/>
            <stop offset="55%" stop-color="#05050a" stop-opacity="0.5"/>
            <stop offset="100%" stop-color="#05050a" stop-opacity="0.96"/>
          </linearGradient>
        </defs>
        <rect width="200" height="280" rx="10" fill="url(#bg-${uid})"/>
        ${buildMotif(motif, c1, c2, c3, uid)}
        <rect x="0" y="128" width="200" height="152" rx="10" fill="url(#fade-${uid})"/>
        <!-- subtle scanlines -->
        <rect x="0" y="0" width="200" height="280" rx="10" fill="none" stroke="${c1}" stroke-opacity="0.38" stroke-width="1.5"/>
        <!-- Top badges -->
        <rect x="12" y="12" width="54" height="18" rx="4" fill="#05050a" fill-opacity="0.78" stroke="${c1}" stroke-opacity="0.6" stroke-width="0.8"/>
        <text x="39" y="24.5" text-anchor="middle" fill="${c1}" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="600" letter-spacing="1">${esc(catLabel)}</text>
        <rect x="138" y="12" width="50" height="18" rx="4" fill="#05050a" fill-opacity="0.78" stroke="${c3}" stroke-opacity="0.6" stroke-width="0.8"/>
        <text x="163" y="24.5" text-anchor="middle" fill="${c3}" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="600">${esc(ratingStr)}</text>
        <!-- Title block -->
        ${titleSvg}
        <line x1="16" y1="244" x2="184" y2="244" stroke="${c1}" stroke-opacity="0.45" stroke-width="0.9"/>
        <text x="16" y="261" fill="#cbd5e1" font-family="JetBrains Mono, monospace" font-size="9.5" letter-spacing="1">${esc(yearStr)} · ${esc(langShort)}</text>
        <text x="184" y="261" text-anchor="end" fill="${c3}" font-family="JetBrains Mono, monospace" font-size="8.5" letter-spacing="0.8">${esc((item.genres && item.genres[0]) || 'PICK')}</text>
      </svg>
    `;
  }

  global.PickOnePosters = {
    renderPosterSVG,
  };
})(window);
