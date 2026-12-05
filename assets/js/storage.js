// Everything stored in the visitor's browser lives here. No accounts, nothing is sent anywhere.
const KEYS = {
  favorites: 'sg:favorites',
  recent: 'sg:recent',
  settings: 'sg:settings',
  sidebar: 'sg:sidebar'
};
const RECENT_LIMIT = 5;

// If localStorage is blocked (some private modes), fall back to memory for this visit.
const memory = new Map();

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return memory.has(key) ? memory.get(key) : fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    memory.set(key, value);
  }
}

const idList = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);

export function getFavorites() {
  return idList(read(KEYS.favorites, []));
}

export function isFavorite(id) {
  return getFavorites().includes(id);
}

export function toggleFavorite(id) {
  const list = getFavorites();
  const i = list.indexOf(id);
  if (i === -1) list.unshift(id);
  else list.splice(i, 1);
  write(KEYS.favorites, list);
  return i === -1;
}

export function getRecent() {
  return idList(read(KEYS.recent, [])).slice(0, RECENT_LIMIT);
}

export function addRecent(id) {
  const list = getRecent().filter((x) => x !== id);
  list.unshift(id);
  write(KEYS.recent, list.slice(0, RECENT_LIMIT));
}

export function getSettings() {
  const s = read(KEYS.settings, {});
  return { reduceMotion: !!(s && s.reduceMotion) };
}

export function setSetting(name, value) {
  write(KEYS.settings, { ...getSettings(), [name]: value });
  applySettings();
}

export function applySettings() {
  document.documentElement.classList.toggle('reduce-motion', getSettings().reduceMotion);
}

export function getSidebarCollapsed() {
  return read(KEYS.sidebar, false) === true;
}

export function setSidebarCollapsed(value) {
  write(KEYS.sidebar, !!value);
}

// Lets one tab react when another tab changes favorites or recents.
export function onStorageChange(callback) {
  window.addEventListener('storage', (e) => {
    if (e.key === KEYS.favorites || e.key === KEYS.recent || e.key === KEYS.settings) callback();
  });
}
