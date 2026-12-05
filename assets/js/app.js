import {
  applySettings, getSettings, setSetting, getFavorites, toggleFavorite, getRecent, addRecent,
  onStorageChange, getSidebarCollapsed, setSidebarCollapsed
} from './storage.js';
import { loadLibrary, queryGames, relatedGames, sortGames, PLACEHOLDER } from './games.js';
import { parseRoute, go, initRouter } from './router.js';
import { shellHTML, catbarHTML, cardHTML, emptyHTML, esc } from './ui.js';
import { createPlayer } from './player.js';

const page = document.documentElement.dataset.page; // "home" or "game"
const $ = (sel, el = document) => el.querySelector(sel);
const root = document.documentElement;

applySettings();
$('#shell').innerHTML = shellHTML(page);

// ---------- Shell: sidebar, drawer, search, settings ----------
const menuBtn = $('#menu-btn');
const sidebar = $('#sidebar');
const backdrop = $('#sb-backdrop');
const header = $('#header');
const searchInput = $('#search');
const narrow = window.matchMedia('(max-width: 899px)');

const sbMode = () => (narrow.matches || page === 'game' ? 'drawer' : getSidebarCollapsed() ? 'rail' : 'full');

function syncMenuButton() {
  const mode = root.dataset.sb;
  const open = mode === 'drawer' ? sidebar.classList.contains('is-open') : mode === 'full';
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.setAttribute('aria-label', mode === 'drawer' ? 'Open menu' : open ? 'Collapse sidebar' : 'Expand sidebar');
}

function closeDrawer({ restoreFocus = false } = {}) {
  const wasOpen = sidebar.classList.contains('is-open');
  sidebar.classList.remove('is-open');
  backdrop.classList.remove('is-open');
  syncMenuButton();
  if (wasOpen && restoreFocus) menuBtn.focus();
}

function openDrawer() {
  sidebar.classList.add('is-open');
  backdrop.classList.add('is-open');
  syncMenuButton();
  $('.sb-link', sidebar)?.focus();
}

function applySbMode() {
  root.dataset.sb = sbMode();
  closeDrawer();
  syncMenuButton();
}

menuBtn.addEventListener('click', () => {
  if (root.dataset.sb === 'drawer') {
    sidebar.classList.contains('is-open') ? closeDrawer({ restoreFocus: true }) : openDrawer();
  } else {
    setSidebarCollapsed(!getSidebarCollapsed());
    applySbMode();
  }
});
$('#sb-close').addEventListener('click', () => closeDrawer({ restoreFocus: true }));
backdrop.addEventListener('click', () => closeDrawer());
sidebar.addEventListener('click', (e) => { if (e.target.closest('a')) closeDrawer(); });
narrow.addEventListener('change', applySbMode);
applySbMode();

// Settings dialog
const dialog = $('#settings');
const reduceBox = $('#opt-reduce');
$('#settings-btn').addEventListener('click', () => {
  closeDrawer();
  reduceBox.checked = getSettings().reduceMotion;
  dialog.showModal();
});
$('#settings-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
reduceBox.addEventListener('change', () => setSetting('reduceMotion', reduceBox.checked));

// Search
$('#search-toggle').addEventListener('click', () => {
  header.classList.add('search-open');
  searchInput.focus();
});
$('#search-close').addEventListener('click', () => header.classList.remove('search-open'));

const isTyping = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
document.addEventListener('keydown', (e) => {
  if (e.key === '/' && !isTyping(e.target) && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    header.classList.add('search-open');
    searchInput.focus();
  }
  if (e.key === 'Escape' && sidebar.classList.contains('is-open')) closeDrawer({ restoreFocus: true });
});

// Missing or broken thumbnails get the StormGames placeholder.
document.addEventListener('error', (e) => {
  const img = e.target;
  if (img instanceof HTMLImageElement && !img.dataset.fallback) {
    img.dataset.fallback = '1';
    img.src = PLACEHOLDER;
  }
}, true);

// ---------- Favorites ----------
function syncFavorites() {
  const favs = new Set(getFavorites());
  document.querySelectorAll('[data-fav]').forEach((btn) => {
    const on = favs.has(btn.dataset.fav);
    btn.setAttribute('aria-pressed', String(on));
    const name = btn.dataset.name;
    if (name) btn.setAttribute('aria-label', `${on ? 'Remove' : 'Add'} ${name} ${on ? 'from' : 'to'} favorites`);
    const label = btn.querySelector('[data-role="fav-label"]');
    if (label) label.textContent = on ? 'Favorited' : 'Favorite';
  });
  const dot = $('#fav-count');
  dot.hidden = favs.size === 0;
  dot.textContent = favs.size > 99 ? '99+' : String(favs.size);
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-fav]');
  if (btn) {
    e.preventDefault();
    toggleFavorite(btn.dataset.fav);
    syncFavorites();
    if (page === 'home' && parseRoute().view === 'favorites') rerender();
    return;
  }
  const action = e.target.closest('[data-action]')?.dataset.action;
  if (action === 'reload') location.reload();
  if (action === 'clear') {
    const r = parseRoute();
    go({ view: r.view });
    searchInput.value = '';
  }
});

const library = loadLibrary();
let rerender = () => {}; // set by the home page

// ---------- Home page ----------
const SITE = 'StormGames';
const VIEW_TITLES = { trending: 'Trending', popular: 'Popular', recent: 'Recently played', favorites: 'Favorites', all: 'All games' };

async function initHome() {
  const lib = await library;
  const content = $('#content');
  $('#catbar').innerHTML = catbarHTML(lib.categories);

  const section = (title, href, games, favs, eager) =>
    `<section class="row"><div class="row-head"><h2>${title}</h2><a class="more" href="${href}" data-route>View all</a></div><div class="grid">${games
      .map((g, i) => cardHTML(g, favs, { eager: eager && i < 6 }))
      .join('')}</div></section>`;

  function updateNav(route) {
    const activeSlug = route.category;
    document.querySelectorAll('.cat').forEach((a) => {
      const on = a.dataset.slug === activeSlug;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    const key = route.category || route.q ? '' : route.view || 'home';
    document.querySelectorAll('.sb-link[data-nav]').forEach((a) => {
      const on = a.dataset.nav === key;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    if (document.activeElement !== searchInput) searchInput.value = route.q;
  }

  function renderHome() {
    const route = parseRoute();
    updateNav(route);

    if (lib.failed) {
      content.innerHTML = emptyHTML({
        title: 'Couldn’t load games',
        text: 'Check your connection and try again.',
        actions: '<button class="btn btn-primary" type="button" data-action="reload">Reload</button>'
      });
      document.title = `${SITE} – Free Online Browser Games`;
      return;
    }
    if (!lib.games.length) {
      content.innerHTML = emptyHTML({ title: 'No games yet', text: 'New games are on the way. Check back soon.' });
      document.title = `${SITE} – Free Online Browser Games`;
      return;
    }

    const favs = new Set(getFavorites());
    const listMode = route.view || route.category || route.q;

    if (!listMode) {
      const trending = sortGames(lib.games.filter((g) => g.trending), 'popular').slice(0, 12);
      const popular = sortGames(lib.games, 'popular').slice(0, 12);
      const all = sortGames(lib.games, 'az');
      let first = true;
      const parts = [];
      if (trending.length) { parts.push(section('Trending', '/?view=trending', trending, favs, first)); first = false; }
      parts.push(section('Popular', '/?view=popular', popular, favs, first));
      parts.push(section('All Games', '/?view=all', all, favs, false));
      content.innerHTML = parts.join('');
      document.title = `${SITE} – Free Online Browser Games`;
      return;
    }

    const lookup = (ids) => ids.map((id) => lib.byId.get(id)).filter(Boolean);
    const base =
      route.view === 'trending' ? lib.games.filter((g) => g.trending)
      : route.view === 'recent' ? lookup(getRecent())
      : route.view === 'favorites' ? lookup(getFavorites())
      : lib.games;

    const defaultSort = route.view === 'recent' ? 'keep' : route.view === 'all' ? 'az' : 'popular';
    const sort = route.sort || (route.q.trim() ? 'relevance' : defaultSort);
    const list = queryGames(base, { q: route.q, category: route.category, sort });

    const categoryName = lib.categories.find((c) => c.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') === route.category);
    const title = VIEW_TITLES[route.view] || (route.q.trim() ? 'Search results' : categoryName ? `${categoryName} games` : 'All games');
    const filtered = !!(route.q.trim() || route.category);

    const selected = route.sort || (route.q.trim() ? '' : defaultSort);
    const opt = (value, label) => `<option value="${value}"${value === selected ? ' selected' : ''}>${label}</option>`;
    const sortSelect = sort === 'keep' ? '' : `<label class="sort"><span class="sr-only">Sort by</span><select id="sort">${
      route.q.trim() ? opt('', 'Best match') : ''
    }${opt('popular', 'Most popular')}${opt('az', 'A–Z')}</select></label>`;

    const chips = [
      route.view && categoryName ? `<span class="chip">${esc(categoryName)}</span>` : '',
      route.q.trim() ? `<span class="chip">“${esc(route.q.trim())}”</span>` : ''
    ].join('');

    let body;
    if (list.length) {
      body = `<div class="grid">${list.map((g, i) => cardHTML(g, favs, { eager: i < 6 })).join('')}</div>`;
    } else if (route.view === 'favorites' && !filtered) {
      body = emptyHTML({ title: 'No favorites yet', text: 'Tap the heart on a game to save it here.' });
    } else if (route.view === 'recent' && !filtered) {
      body = emptyHTML({ title: 'Nothing played yet', text: 'Games you play will show up here.' });
    } else if (filtered) {
      const what = route.q.trim() ? `No games match “${route.q.trim()}”` : `No ${categoryName || 'matching'} games yet`;
      body = emptyHTML({
        title: what,
        text: 'Try a different name or category.',
        actions: '<button class="btn" type="button" data-action="clear">Clear filters</button>'
      });
    } else {
      body = emptyHTML({ title: 'No games here yet', text: 'Check back soon.' });
    }

    content.innerHTML = `<div class="list-head"><h1>${esc(title)}</h1>${chips}<span class="count">${list.length} ${list.length === 1 ? 'game' : 'games'}</span><div class="toolbar">${sortSelect}${filtered ? '<button class="btn" type="button" data-action="clear">Clear filters</button>' : ''}</div></div>${body}`;
    document.title = `${title} – ${SITE}`;
  }

  content.addEventListener('change', (e) => {
    if (e.target.id === 'sort') go({ ...parseRoute(), sort: e.target.value }, { replace: true });
  });

  let timer;
  searchInput.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const r = parseRoute();
      if (searchInput.value !== r.q) go({ ...r, q: searchInput.value }, { replace: r.q !== '' });
    }, 120);
  });
  $('#search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    searchInput.blur();
    header.classList.remove('search-open');
  });

  rerender = renderHome;
  initRouter(renderHome);
  onStorageChange(() => { syncFavorites(); renderHome(); });
  syncFavorites();
  renderHome();
}

// ---------- Game page ----------
async function initGame() {
  const game = JSON.parse($('#game-data').textContent);
  const player = createPlayer({
    game,
    root: $('#player'),
    restartBtn: $('[data-action="restart"]'),
    fullscreenBtn: $('[data-action="fullscreen"]')
  });

  addRecent(game.id);
  syncFavorites();
  player.start();

  document.addEventListener('keydown', (e) => {
    if ((e.key === 'f' || e.key === 'F') && !isTyping(e.target) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      player.toggleFullscreen();
    }
  });

  $('#search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const value = searchInput.value.trim();
    location.assign(value ? `/?q=${encodeURIComponent(value)}` : '/');
  });
  onStorageChange(syncFavorites);

  const lib = await library;
  const more = relatedGames(game, lib.games);
  if (more.length) {
    const favs = new Set(getFavorites());
    $('#related-grid').innerHTML = more.map((g) => cardHTML(g, favs)).join('');
    $('#related').hidden = false;
  }
}

if (page === 'home') initHome();
else if (page === 'game') initGame();
