// Markup helpers shared by the home page and game pages.
import { PLACEHOLDER, slug } from './games.js';

export const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const PATHS = {
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  home: '<path d="M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z"/>',
  flame: '<path d="M12 3c.6 3.2-3.2 4.6-3.2 8.2a3.2 3.2 0 0 0 6.4 0c0-1-.4-1.8-.9-2.6 2.8.9 4.7 3.5 4.7 6.4a7 7 0 0 1-14 0c0-4.8 4-6.6 7-12z"/>',
  trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  heart: '<path d="M12 20.5s-8-4.9-8-10.8A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.7c0 5.9-8 10.8-8 10.8z"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  shrink: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
  restart: '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/>'
};

export function icon(name, cls = '') {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${PATHS[name]}</svg>`;
}

export const BOLT_PATH = 'M13.5 1.5 4 13.5h6l-1.5 9 9.5-12.5h-6z';
const bolt = (cls) =>
  `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${BOLT_PATH}" fill="url(#sg-g)"/></svg>`;

export const logoHTML = () =>
  `<a class="logo" href="/" aria-label="StormGames home">${bolt('logo-bolt')}<span class="logo-word">Storm<b>Games</b></span></a>`;

const NAV = [
  { key: 'home', href: '/', label: 'Home', icon: 'home' },
  { key: 'trending', href: '/?view=trending', label: 'Trending', icon: 'flame' },
  { key: 'popular', href: '/?view=popular', label: 'Popular', icon: 'trend' },
  { key: 'recent', href: '/?view=recent', label: 'Recently Played', icon: 'clock' },
  { key: 'favorites', href: '/?view=favorites', label: 'Favorites', icon: 'heart' },
  { key: 'all', href: '/?view=all', label: 'All Games', icon: 'grid' }
];

export function shellHTML(page) {
  const links = NAV.map(
    (n) =>
      `<a class="sb-link" href="${n.href}" data-route data-nav="${n.key}" title="${n.label}">${icon(n.icon)}<span class="sb-label">${n.label}</span></a>`
  ).join('');
  return `
<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs><linearGradient id="sg-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4da3ff"/><stop offset="1" stop-color="#9b6bff"/></linearGradient></defs></svg>
<header class="header" id="header">
  <button class="icon-btn menu-btn" id="menu-btn" type="button" aria-controls="sidebar" aria-expanded="false" aria-label="Open menu">${icon('menu')}</button>
  ${logoHTML()}
  <form class="search" id="search-form" role="search" action="/" method="get">
    ${icon('search', 'search-ic')}
    <input id="search" name="q" type="search" placeholder="Search games" autocomplete="off" aria-label="Search games" enterkeyhint="search" maxlength="80">
    <button class="icon-btn search-close" id="search-close" type="button" aria-label="Close search">${icon('close')}</button>
  </form>
  <div class="hdr-actions">
    <button class="icon-btn search-toggle" id="search-toggle" type="button" aria-label="Search games">${icon('search')}</button>
    <a class="icon-btn fav-link" href="/?view=favorites" data-route aria-label="Favorites">${icon('heart')}<span class="count-dot" id="fav-count" hidden></span></a>
  </div>
</header>
${page === 'home' ? '<nav class="catbar" id="catbar" aria-label="Categories"></nav>' : ''}
<aside class="sidebar" id="sidebar" aria-label="Site menu">
  <div class="sb-head">${logoHTML()}<button class="icon-btn" id="sb-close" type="button" aria-label="Close menu">${icon('close')}</button></div>
  <nav class="sb-nav" aria-label="Browse">${links}</nav>
  <div class="sb-foot"><button class="sb-link" id="settings-btn" type="button" title="Settings">${icon('sliders')}<span class="sb-label">Settings</span></button></div>
</aside>
<div class="sb-backdrop" id="sb-backdrop"></div>
<dialog class="dialog" id="settings" aria-labelledby="settings-title">
  <div class="dialog-head"><h2 id="settings-title">Settings</h2><button class="icon-btn" id="settings-close" type="button" aria-label="Close settings">${icon('close')}</button></div>
  <label class="setting"><input type="checkbox" id="opt-reduce"><span><b>Reduced animations</b><small>Turns off hover zoom, transitions and the loading spinner.</small></span></label>
</dialog>`;
}

export function catbarHTML(categories) {
  const all = `<a class="cat" href="/" data-route data-slug="">All</a>`;
  return `<div class="catbar-in">${all}${categories
    .map((c) => `<a class="cat" href="/?category=${slug(c)}" data-route data-slug="${slug(c)}">${esc(c)}</a>`)
    .join('')}</div>`;
}

export function cardHTML(g, favs, { eager = false } = {}) {
  const fav = favs.has(g.id);
  const badge = g.new
    ? '<span class="badge badge-new">New</span>'
    : g.trending
      ? '<span class="badge badge-trend">Trending</span>'
      : '';
  return `<article class="card"><a class="card-link" href="${g.url}"><span class="thumb"><img src="${esc(g.thumbnail || PLACEHOLDER)}" alt="" width="400" height="300" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">${badge}</span><span class="card-title">${esc(g.name)}</span></a><button class="fav-btn" type="button" data-fav="${esc(g.id)}" data-name="${esc(g.name)}" aria-pressed="${fav}" aria-label="${fav ? 'Remove' : 'Add'} ${esc(g.name)} ${fav ? 'from' : 'to'} favorites">${icon('heart')}</button></article>`;
}

export function emptyHTML({ title, text, actions = '' }) {
  return `<div class="empty">${bolt('empty-bolt')}<h2>${esc(title)}</h2><p>${esc(text)}</p>${actions}</div>`;
}
