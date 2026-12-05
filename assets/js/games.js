// Loads games.json and does the searching, filtering and sorting.
export const PLACEHOLDER = '/assets/images/placeholder.svg';

export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const fold = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

let libraryPromise = null;

export function loadLibrary() {
  if (!libraryPromise) {
    libraryPromise = fetch('/games.json', { cache: 'no-cache' })
      .then((res) => {
        if (!res.ok) throw new Error(`games.json: HTTP ${res.status}`);
        return res.json();
      })
      .then(normalize)
      .catch(() => ({ categories: [], games: [], byId: new Map(), failed: true }));
  }
  return libraryPromise;
}

function normalize(data) {
  const categories = Array.isArray(data.categories) ? data.categories : [];
  const games = (Array.isArray(data.games) ? data.games : []).map((g) => ({
    ...g,
    url: `/${g.id}/`,
    catSlug: slug(g.category),
    _name: fold(g.name),
    _cat: fold(g.category)
  }));
  return { categories, games, byId: new Map(games.map((g) => [g.id, g])), failed: false };
}

const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true });

export function sortGames(list, sort) {
  const out = list.slice();
  if (sort === 'az') return out.sort(byName);
  return out.sort((a, b) => b.popularity - a.popularity || byName(a, b));
}

// Every word typed must match the game's name or category.
export function searchGames(list, query) {
  const tokens = fold(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) return list;
  const scored = [];
  for (const g of list) {
    let score = 0;
    let ok = true;
    for (const t of tokens) {
      if (g._name.startsWith(t)) score += 3;
      else if (g._name.includes(' ' + t)) score += 2.5;
      else if (g._name.includes(t)) score += 2;
      else if (g._cat.includes(t)) score += 1;
      else { ok = false; break; }
    }
    if (ok) scored.push({ g, score });
  }
  scored.sort((a, b) => b.score - a.score || b.g.popularity - a.g.popularity || byName(a.g, b.g));
  return scored.map((s) => s.g);
}

// sort: 'popular' | 'az' | 'relevance' (search order) | 'keep' (leave the list as it is)
export function queryGames(base, { q = '', category = '', sort = 'popular' } = {}) {
  let list = base;
  if (category) list = list.filter((g) => g.catSlug === category);
  const hasQuery = q.trim().length > 0;
  if (hasQuery) {
    const ranked = searchGames(list, q);
    return sort === 'relevance' || sort === 'keep' ? ranked : sortGames(ranked, sort);
  }
  if (sort === 'keep') return list;
  return sortGames(list, sort === 'relevance' ? 'popular' : sort);
}

// Up to four other games from the same category. The library only holds enabled games.
export function relatedGames(game, all, limit = 4) {
  return sortGames(all.filter((g) => g.id !== game.id && g.category === game.category), 'popular').slice(0, limit);
}
