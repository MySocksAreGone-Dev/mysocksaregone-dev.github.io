'use strict';
/**
 * Build tests. Copies the project to a temporary folder, adds test games there
 * (your real games.json is never touched) and checks the generated site.
 *   npm test
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const assert = require('assert');

const SRC = path.resolve(__dirname, '..');
let passed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log(`  ok  ${name}`); }
  catch (e) { console.error(`  FAIL ${name}\n       ${e.message}`); process.exitCode = 1; }
};

function makeCopy() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stormgames-test-'));
  fs.cpSync(SRC, dir, {
    recursive: true,
    filter: (p) => !/(^|[\\/])(dist|node_modules|\.git)([\\/]|$)/.test(path.relative(SRC, p))
  });
  return dir;
}

function run(root, script, args = []) {
  return spawnSync(process.execPath, [path.join(root, 'scripts', script), ...args], {
    env: { ...process.env, SG_ROOT: root }, encoding: 'utf8'
  });
}

const game = (over) => ({
  id: 'demo', name: 'Demo <Game>', description: 'A demo.\nSecond line.', instructions: 'Use WASD.',
  category: 'Arcade', thumbnail: '', source: 'local', gamePath: '/games/demo/index.html',
  enabled: true, trending: true, popularity: 80, ...over
});

// ---- Empty library ----
{
  const root = makeCopy();
  const r = run(root, 'generate-pages.js');
  test('empty library builds', () => assert.strictEqual(r.status, 0, r.stderr));
  test('empty library has home, 404, CNAME and public json', () => {
    for (const f of ['index.html', '404.html', 'CNAME', 'games.json', 'sitemap.xml']) {
      assert.ok(fs.existsSync(path.join(root, 'dist', f)), f);
    }
    assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(root, 'dist/games.json'), 'utf8')).games, []);
  });
  test('CNAME contains the domain', () =>
    assert.strictEqual(fs.readFileSync(path.join(root, 'dist/CNAME'), 'utf8').trim(), 'stormgames.net'));
}

// ---- With games ----
{
  const root = makeCopy();
  const lib = JSON.parse(fs.readFileSync(path.join(root, 'games.json'), 'utf8'));
  lib.games = [
    game(),
    game({ id: 'hidden-one', name: 'Hidden', enabled: false, gamePath: '/games/hidden-one/index.html' }),
    game({ id: 'ext-game', name: 'External', source: 'external', gamePath: undefined, embedUrl: 'https://example.com/play/', trending: false, aspectRatio: '4:3' })
  ];
  fs.writeFileSync(path.join(root, 'games.json'), JSON.stringify(lib, null, 2));
  for (const id of ['demo', 'hidden-one']) {
    fs.mkdirSync(path.join(root, 'games', id), { recursive: true });
    fs.writeFileSync(path.join(root, 'games', id, 'index.html'), '<h1>game</h1>');
  }
  const r = run(root, 'generate-pages.js');
  const dist = (...p) => path.join(root, 'dist', ...p);
  const read = (...p) => fs.readFileSync(dist(...p), 'utf8');

  test('build with games succeeds', () => assert.strictEqual(r.status, 0, r.stderr + r.stdout));
  test('a real index.html exists for each enabled game', () => {
    assert.ok(fs.existsSync(dist('demo/index.html')));
    assert.ok(fs.existsSync(dist('ext-game/index.html')));
  });
  test('disabled game gets no page, no files and no public data', () => {
    assert.ok(!fs.existsSync(dist('hidden-one')));
    assert.ok(!fs.existsSync(dist('games/hidden-one')));
    assert.ok(!read('games.json').includes('hidden-one'));
    assert.ok(!read('sitemap.xml').includes('hidden-one'));
  });
  test('enabled local game files are copied', () => assert.ok(fs.existsSync(dist('games/demo/index.html'))));
  test('game pages use root-relative asset paths', () => {
    const html = read('demo/index.html');
    assert.ok(html.includes('href="/assets/css/main.css"'));
    assert.ok(html.includes('src="/assets/js/app.js"'));
    assert.ok(!/(src|href)="(\.\.?\/|assets\/)/.test(html), 'found a relative path');
  });
  test('text is escaped in the page and in the embedded JSON', () => {
    const html = read('demo/index.html');
    assert.ok(html.includes('Demo &lt;Game&gt;'));
    assert.ok(!html.includes('Demo <Game>'));
    assert.ok(html.includes('Demo \\u003cGame>'));
  });
  test('aspect ratio is applied', () => assert.ok(read('ext-game/index.html').includes('--ar: 1.3333')));
  test('external game page offers an open-in-new-tab link', () => {
    const html = read('ext-game/index.html');
    assert.ok(html.includes('https://example.com/play/'));
    assert.ok(!read('demo/index.html').includes('open-link'));
  });
  test('ads are fully absent when disabled', () => assert.ok(!read('demo/index.html').includes('class="ad ')));
  test('no unreplaced placeholders remain', () => {
    for (const f of ['index.html', '404.html', 'demo/index.html']) assert.ok(!/\{\{/.test(read(f)), f);
  });
  test('CSP is present on every page', () => {
    for (const f of ['index.html', '404.html', 'demo/index.html']) assert.ok(read(f).includes('Content-Security-Policy'), f);
  });

  test('no analytics script by default', () => assert.ok(!read('demo/index.html').includes('cloudflareinsights')));
  const cfg0 = JSON.parse(fs.readFileSync(path.join(root, 'site.config.json'), 'utf8'));
  cfg0.analytics.cloudflareToken = '0123456789abcdef0123456789abcdef';
  fs.writeFileSync(path.join(root, 'site.config.json'), JSON.stringify(cfg0));
  run(root, 'generate-pages.js');
  test('analytics script and CSP are added to every page when a token is set', () => {
    for (const f of ['index.html', '404.html', 'demo/index.html']) {
      const html = read(f);
      assert.ok(html.includes('beacon.min.js') && html.includes('0123456789abcdef0123456789abcdef'), f);
      assert.ok(/script-src[^;]*static\.cloudflareinsights\.com/.test(html), f);
      assert.ok(/connect-src[^;]*https:\/\/cloudflareinsights\.com/.test(html), f);
    }
  });
  test('a malformed analytics token stops the build', () => {
    cfg0.analytics.cloudflareToken = 'nope';
    fs.writeFileSync(path.join(root, 'site.config.json'), JSON.stringify(cfg0));
    assert.notStrictEqual(run(root, 'generate-pages.js').status, 0);
    cfg0.analytics.cloudflareToken = '';
    fs.writeFileSync(path.join(root, 'site.config.json'), JSON.stringify(cfg0));
  });

  // Ads on
  const cfg = JSON.parse(fs.readFileSync(path.join(root, 'site.config.json'), 'utf8'));
  cfg.ads.enabled = true;
  cfg.ads.left.html = '<div id="left-ad">L</div>';
  cfg.ads.right.enabled = false;
  cfg.ads.below.html = '';
  fs.writeFileSync(path.join(root, 'site.config.json'), JSON.stringify(cfg));
  run(root, 'generate-pages.js');
  test('ads render only the configured, non-empty slots', () => {
    const html = read('demo/index.html');
    assert.ok(html.includes('left-ad'));
    assert.ok(!html.includes('ad-right'));
    assert.ok(!html.includes('ad-below'));
  });
}

// ---- Validation failures ----
{
  const root = makeCopy();
  const lib = JSON.parse(fs.readFileSync(path.join(root, 'games.json'), 'utf8'));
  lib.games = [
    game({ gamePath: '/games/missing/index.html' }),
    game({ name: 'Dupe id' }),
    game({ id: 'bad-cat', category: 'Nope', gamePath: '/games/missing/index.html' }),
    game({ id: 'bad-url', source: 'external', gamePath: undefined, embedUrl: 'http://insecure.example/' }),
    game({ id: 'bad-type', popularity: '50', gamePath: '/games/missing/index.html' }),
    game({ id: 'Bad ID', gamePath: '/games/missing/index.html' }),
    game({ id: 'assets', gamePath: '/games/missing/index.html' })
  ];
  fs.writeFileSync(path.join(root, 'games.json'), JSON.stringify(lib));
  const r = run(root, 'validate-games.js');
  const out = r.stderr;
  test('validator exits with an error', () => assert.strictEqual(r.status, 1));
  for (const [label, needle] of [
    ['duplicate ids', 'duplicate id'], ['missing local files', 'does not exist'], ['invalid categories', 'not in the "categories"'],
    ['non-https external URLs', 'https://'], ['wrong data types', '"popularity" must be a number'],
    ['invalid ids', 'lowercase letters'], ['reserved ids', 'reserved']
  ]) test(`validator catches ${label}`, () => assert.ok(out.includes(needle), out));
  test('build refuses to run with errors', () => assert.notStrictEqual(run(root, 'generate-pages.js').status, 0));
}

console.log(`\n${passed} checks passed${process.exitCode ? ', some failed' : ''}.`);
