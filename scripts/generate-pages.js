'use strict';
/**
 * Builds the final static website into dist/.
 *   npm run build               normal build
 *   npm run build:ci            also checks external games for iframe blocking (needs internet)
 *
 * What it does:
 *  1. Validates games.json (stops on errors)
 *  2. Copies assets and the folders of ENABLED local games
 *  3. Writes a public games.json that only contains enabled games
 *  4. Writes index.html, 404.html and one /<game-id>/index.html per enabled game
 *  5. Writes CNAME, .nojekyll, robots.txt and sitemap.xml
 */
const fs = require('fs');
const path = require('path');
const { ROOT, slugify, escapeHtml, readJson } = require('./common');
const { validate, report } = require('./validate-games');
const { checkEmbed } = require('./check-embeds');

const DIST = path.join(ROOT, 'dist');

const DEFAULT_CONFIG = {
  name: 'StormGames',
  domain: 'stormgames.net',
  tagline: 'Free online browser games',
  description: 'Play free HTML5 games instantly in your browser.',
  themeColor: '#0c0f16',
  ads: { enabled: false, preview: false },
  analytics: { cloudflareToken: '' },
  csp: {}
};

function loadConfig() {
  const file = path.join(ROOT, 'site.config.json');
  const user = fs.existsSync(file) ? readJson(file) : {};
  const config = {
    ...DEFAULT_CONFIG,
    ...user,
    ads: { ...DEFAULT_CONFIG.ads, ...(user.ads || {}) },
    analytics: { ...DEFAULT_CONFIG.analytics, ...(user.analytics || {}) }
  };
  const token = String(config.analytics.cloudflareToken || '').trim();
  if (token && !/^[a-f0-9]{32}$/i.test(token)) {
    throw new Error('site.config.json: analytics.cloudflareToken should be the 32-character token from Cloudflare Web Analytics (or empty to turn analytics off).');
  }
  config.analytics.cloudflareToken = token;
  return config;
}

// Placeholders: {{name}} is HTML-escaped, {{{name}}} is inserted as-is.
// One pass only, so inserted text is never scanned for placeholders again.
function render(template, vars, label) {
  return template.replace(/\{\{\{\s*(\w+)\s*\}\}\}|\{\{\s*(\w+)\s*\}\}/g, (m, raw, esc) => {
    const key = raw || esc;
    if (!(key in vars)) throw new Error(`${label}: placeholder ${m} has no value.`);
    return raw ? String(vars[key]) : escapeHtml(vars[key]);
  });
}

function buildCsp(config) {
  const x = { ...(config.csp || {}) };
  if (config.analytics.cloudflareToken) {
    // Cloudflare Web Analytics: the beacon script and the endpoint it reports to.
    x.extraScriptSrc = [...(x.extraScriptSrc || []), 'https://static.cloudflareinsights.com'];
    x.extraConnectSrc = [...(x.extraConnectSrc || []), 'https://cloudflareinsights.com'];
  }
  const join = (base, extra) => [...base, ...(Array.isArray(extra) ? extra : [])].join(' ');
  return [
    "default-src 'self'",
    `script-src ${join(["'self'"], x.extraScriptSrc)}`,
    `style-src ${join(["'self'", "'unsafe-inline'"], x.extraStyleSrc)}`,
    `img-src ${join(["'self'", 'data:', 'https:'], x.extraImgSrc)}`,
    "font-src 'self'",
    `connect-src ${join(["'self'"], x.extraConnectSrc)}`,
    `frame-src ${join(["'self'", 'https:'], x.extraFrameSrc)}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'"
  ].join('; ');
}

function analyticsSnippet(config) {
  const token = config.analytics.cloudflareToken;
  if (!token) return '';
  return `<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${token}"}'></script>`;
}

function adSlot(config, which, className) {
  const ads = config.ads || {};
  const slot = ads[which];
  if (!ads.enabled || !slot || slot.enabled === false) return '';
  const html = String(slot.html || '').trim();
  if (!html && !ads.preview) return ''; // nothing to show: emit nothing, so no empty gap
  const width = Number(slot.width) > 0 ? ` style="width:${Math.round(Number(slot.width))}px"` : '';
  const placeholder = html ? '' : ' ad-slot--placeholder';
  return `<aside class="ad ${className}${placeholder}"${width} aria-label="Advertisement">${html || '<span>Advertisement</span>'}</aside>`;
}

function jsonForScript(obj) {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function parseRatio(value) {
  const m = /^(\d+(?:\.\d+)?)\s*[:/]\s*(\d+(?:\.\d+)?)$/.exec(value || '');
  if (!m || Number(m[2]) === 0) return 16 / 9;
  return Number(m[1]) / Number(m[2]);
}

function copyDir(from, to) {
  fs.cpSync(from, to, { recursive: true, dereference: false });
}

function localGameSource(gamePath) {
  // "/games/foo/index.html" -> folder "games/foo"; "/games/foo.html" -> that single file
  const parts = gamePath.replace(/^\/+/, '').split('/');
  return parts.length >= 3 ? { dir: parts.slice(0, 2).join('/') } : { file: parts.join('/') };
}

async function build({ checkEmbeds = false } = {}) {
  const result = validate();
  report(result);
  if (result.errors.length) throw new Error('Build stopped: fix games.json first.');

  const config = loadConfig();
  const data = result.data;

  for (const f of ['index.html', '404.html', 'templates/game-page.html', 'assets/js/app.js', 'assets/css/main.css']) {
    if (!fs.existsSync(path.join(ROOT, f))) throw new Error(`Missing required file: ${f}`);
  }

  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  copyDir(path.join(ROOT, 'assets'), path.join(DIST, 'assets'));

  const enabled = data.games.filter((g) => g.enabled);

  // Local game files (enabled games only; disabled games stay out of the site)
  const copied = new Set();
  for (const g of enabled.filter((x) => x.source === 'local')) {
    const src = localGameSource(g.gamePath);
    const rel = src.dir || src.file;
    if (copied.has(rel)) continue;
    copied.add(rel);
    const target = path.join(DIST, rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (src.dir) copyDir(path.join(ROOT, rel), target);
    else fs.copyFileSync(path.join(ROOT, rel), target);
  }

  // External embed check (optional, needs network)
  const blocked = new Set();
  if (checkEmbeds) {
    const externals = enabled.filter((g) => g.source === 'external');
    console.log(`Checking ${externals.length} external game${externals.length === 1 ? '' : 's'} for iframe blocking...`);
    await Promise.all(externals.map(async (g) => {
      const r = await checkEmbed(g.embedUrl, config.domain);
      if (r.blocked) {
        blocked.add(g.id);
        console.warn(`  warning: ${g.id} does not allow embedding (${r.reason}). Visitors will see an "open in new tab" message.`);
      } else if (r.note) {
        console.warn(`  warning: ${g.id} ${r.note}.`);
      }
    }));
  }

  // Public data: enabled games only, no "enabled" flag
  const publicGames = enabled.map((g) => {
    const out = {
      id: g.id,
      name: g.name,
      description: g.description,
      instructions: g.instructions,
      category: g.category,
      thumbnail: g.thumbnail || '',
      source: g.source,
      trending: g.trending,
      popularity: g.popularity
    };
    if (g.source === 'local') out.gamePath = g.gamePath;
    else out.embedUrl = g.embedUrl;
    if (g.new) out.new = true;
    if (g.aspectRatio) out.aspectRatio = g.aspectRatio;
    if (blocked.has(g.id)) out.embedBlocked = true;
    return out;
  });
  fs.writeFileSync(
    path.join(DIST, 'games.json'),
    JSON.stringify({ categories: data.categories, games: publicGames })
  );

  const common = {
    csp: buildCsp(config),
    siteName: config.name,
    domain: config.domain,
    tagline: config.tagline,
    description: config.description,
    themeColor: config.themeColor,
    analytics: analyticsSnippet(config),
    privacyNote: config.analytics.cloudflareToken
      ? 'no sign-up and no cookies. Visits are counted anonymously with Cloudflare Web Analytics.'
      : 'no sign-up and no tracking.',
    year: String(new Date().getFullYear())
  };

  const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
  fs.writeFileSync(path.join(DIST, 'index.html'), render(read('index.html'), common, 'index.html'));
  fs.writeFileSync(path.join(DIST, '404.html'), render(read('404.html'), common, '404.html'));

  // One real page per enabled game
  const template = read('templates/game-page.html');
  const adLeft = adSlot(config, 'left', 'ad-side ad-left');
  const adRight = adSlot(config, 'right', 'ad-side ad-right');
  const adBelow = adSlot(config, 'below', 'ad-below');

  for (const g of publicGames) {
    const external = g.source === 'external';
    const openLink = external
      ? `<a class="open-link" href="${escapeHtml(g.embedUrl)}" target="_blank" rel="noopener noreferrer">Open in new tab</a>`
      : '';
    const vars = {
      ...common,
      id: g.id,
      name: g.name,
      category: g.category,
      categorySlug: slugify(g.category),
      description: g.description,
      instructions: g.instructions,
      metaDescription: (g.description.replace(/\s+/g, ' ').trim()).slice(0, 155),
      ratio: parseRatio(g.aspectRatio).toFixed(4),
      gameJson: jsonForScript(g),
      adLeft,
      adRight,
      adBelow,
      barLink: external ? openLink.replace('open-link', 'open-link bar-link') : '',
      errorLink: openLink
    };
    const dir = path.join(DIST, g.id);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), render(template, vars, `game page "${g.id}"`));
  }

  // CNAME: keep the one from the repo, or create it from the config
  const cnameSrc = path.join(ROOT, 'CNAME');
  if (fs.existsSync(cnameSrc)) {
    fs.copyFileSync(cnameSrc, path.join(DIST, 'CNAME'));
    const value = fs.readFileSync(cnameSrc, 'utf8').trim();
    if (value !== config.domain) {
      console.warn(`  warning: CNAME says "${value}" but site.config.json says "${config.domain}". Make them match.`);
    }
  } else {
    fs.writeFileSync(path.join(DIST, 'CNAME'), config.domain + '\n');
  }
  fs.writeFileSync(path.join(DIST, '.nojekyll'), '');
  fs.writeFileSync(
    path.join(DIST, 'robots.txt'),
    `User-agent: *\nAllow: /\n\nSitemap: https://${config.domain}/sitemap.xml\n`
  );
  const urls = ['/', ...publicGames.map((g) => `/${g.id}/`)];
  fs.writeFileSync(
    path.join(DIST, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      urls.map((u) => `  <url><loc>https://${config.domain}${u}</loc></url>`).join('\n') +
      `\n</urlset>\n`
  );

  console.log(`Built ${publicGames.length} game page${publicGames.length === 1 ? '' : 's'} into dist/`);
  return { games: publicGames.length };
}

module.exports = { build };

if (require.main === module) {
  build({ checkEmbeds: process.argv.includes('--check-embeds') }).catch((e) => {
    console.error(`\n${e.message}`);
    process.exit(1);
  });
}
