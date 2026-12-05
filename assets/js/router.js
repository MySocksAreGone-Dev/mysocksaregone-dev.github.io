// Tiny router for the home page. State lives in the query string so every view has a real,
// shareable URL (for example /?category=puzzle) and back/forward work.
export const VIEWS = ['trending', 'popular', 'recent', 'favorites', 'all'];

export function parseRoute(search = location.search) {
  const p = new URLSearchParams(search);
  const view = VIEWS.includes(p.get('view')) ? p.get('view') : '';
  const category = (p.get('category') || '').toLowerCase().slice(0, 40);
  const q = (p.get('q') || '').slice(0, 80);
  const sort = ['popular', 'az'].includes(p.get('sort')) ? p.get('sort') : '';
  return { view, category, q, sort };
}

export function buildUrl({ view = '', category = '', q = '', sort = '' } = {}) {
  const p = new URLSearchParams();
  if (view) p.set('view', view);
  if (category) p.set('category', category);
  if (q) p.set('q', q);
  if (sort) p.set('sort', sort);
  const s = p.toString();
  return s ? `/?${s}` : '/';
}

let onChange = () => {};

export function go(route, { replace = false } = {}) {
  const url = buildUrl(route);
  if (url !== location.pathname + location.search) {
    history[replace ? 'replaceState' : 'pushState']({}, '', url);
    if (!replace) window.scrollTo(0, 0);
  }
  onChange();
}

export function initRouter(callback) {
  onChange = callback;
  window.addEventListener('popstate', () => onChange());
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[data-route]');
    if (!a) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.pathname !== '/') return;
    e.preventDefault();
    go(parseRoute(url.search));
  });
}
