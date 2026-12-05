// The game player: loads local or external games in an iframe, with loading and error states,
// restart and fullscreen.

// Only what games normally need. No top-level navigation, no popups, no downloads.
const SANDBOX = 'allow-scripts allow-same-origin allow-pointer-lock allow-forms';
const ALLOW = 'autoplay; fullscreen; gamepad; clipboard-write';
const LOAD_TIMEOUT_MS = 20000;

const MESSAGES = {
  missing: ['This game’s files weren’t found', 'Reload the page. If this keeps happening, the game may have been moved.'],
  network: ['Couldn’t reach the game', 'Check your connection, then try again.'],
  timeout: ['The game is taking too long to load', 'It may be offline, or its host may not allow it to be shown on other sites.'],
  blocked: ['This game can’t be shown here', 'Its host doesn’t allow other sites to embed it. You can open it in a new tab instead.']
};

export function createPlayer({ game, root, restartBtn, fullscreenBtn }) {
  const q = (sel) => root.querySelector(sel);
  const errorBox = q('[data-role="error"]');
  const errorTitle = q('[data-role="error-title"]');
  const errorText = q('[data-role="error-text"]');
  const forceBtn = q('[data-action="force"]');
  const exitBtn = q('[data-action="exit-fs"]');

  let frame = null;
  let timer = null;
  let run = 0;
  let forced = false; // visitor chose "Try anyway" for a game flagged as not embeddable

  const setState = (s) => root.setAttribute('data-state', s);
  const url = () => (game.source === 'local' ? game.gamePath : game.embedUrl);

  function destroyFrame() {
    clearTimeout(timer);
    if (frame) {
      frame.remove();
      frame = null;
    }
  }

  function fail(kind) {
    destroyFrame();
    const [title, text] = MESSAGES[kind];
    errorTitle.textContent = title;
    errorText.textContent = text;
    forceBtn.hidden = kind !== 'blocked';
    setState('error');
  }

  async function start({ force = false } = {}) {
    const mine = ++run;
    destroyFrame();
    setState('loading');

    if (force) forced = true;
    if (game.embedBlocked && !forced) return fail('blocked');

    if (game.source === 'local') {
      try {
        const res = await fetch(url(), { method: 'HEAD', cache: 'no-store' });
        if (mine !== run) return;
        if (!res.ok) return fail('missing');
      } catch {
        if (mine !== run) return;
        return fail('network');
      }
    }

    const f = document.createElement('iframe');
    f.title = game.name;
    f.setAttribute('sandbox', SANDBOX);
    f.setAttribute('allow', ALLOW);
    f.setAttribute('allowfullscreen', '');
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.addEventListener('load', () => {
      if (mine !== run) return;
      clearTimeout(timer);
      setState('ready');
      try { f.focus(); } catch { /* ignore */ }
    });
    f.src = url(); // set before inserting so it doesn't add a history entry
    frame = f;
    root.prepend(f);
    timer = setTimeout(() => { if (mine === run) fail('timeout'); }, LOAD_TIMEOUT_MS);
  }

  // Fullscreen: the native API on the player box only, so every other part of the site is hidden.
  const requestFs = root.requestFullscreen || root.webkitRequestFullscreen;
  const exitFs = document.exitFullscreen || document.webkitExitFullscreen;
  const nativeFs = () => document.fullscreenElement || document.webkitFullscreenElement;
  const isPseudo = () => root.classList.contains('is-pseudo-fs');
  const isFullscreen = () => nativeFs() === root || isPseudo();

  function setPseudo(on) {
    root.classList.toggle('is-pseudo-fs', on);
    document.documentElement.classList.toggle('no-scroll', on);
    syncFsButton();
  }

  function syncFsButton() {
    if (!fullscreenBtn) return;
    const on = isFullscreen();
    fullscreenBtn.setAttribute('aria-pressed', String(on));
    const label = fullscreenBtn.querySelector('[data-role="fs-label"]');
    if (label) label.textContent = on ? 'Exit fullscreen' : 'Fullscreen';
  }

  function enterFullscreen() {
    if (!requestFs) return setPseudo(true); // e.g. iPhone Safari: fall back to a full-window player
    try {
      const p = requestFs.call(root);
      if (p && p.catch) p.catch(() => setPseudo(true));
    } catch {
      setPseudo(true);
    }
  }

  function leaveFullscreen() {
    if (isPseudo()) setPseudo(false);
    if (nativeFs() && exitFs) {
      try { exitFs.call(document); } catch { /* ignore */ }
    }
  }

  function toggleFullscreen() {
    if (isFullscreen()) leaveFullscreen();
    else enterFullscreen();
  }

  function onFsChange() {
    syncFsButton();
    if (nativeFs() === root && frame) { try { frame.focus(); } catch { /* ignore */ } }
  }
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isPseudo()) setPseudo(false); });

  root.addEventListener('click', (e) => {
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (action === 'retry') start();
    else if (action === 'force') start({ force: true });
    else if (action === 'exit-fs') leaveFullscreen();
  });
  if (restartBtn) restartBtn.addEventListener('click', () => start());
  if (fullscreenBtn) fullscreenBtn.addEventListener('click', toggleFullscreen);
  if (exitBtn) exitBtn.hidden = false;
  syncFsButton();

  return { start, toggleFullscreen };
}
