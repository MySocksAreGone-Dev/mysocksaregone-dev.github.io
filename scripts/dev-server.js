'use strict';
/**
 * Local preview: builds the site, serves dist/ and rebuilds when files change.
 *   npm run dev            -> http://localhost:8080
 * It behaves like GitHub Pages: /slope -> /slope/ and unknown paths show 404.html.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { ROOT } = require('./common');
const { build } = require('./generate-pages');

const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT) || 8080;

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.woff': 'font/woff'
};

function send(res, status, file, method) {
  const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const body = fs.readFileSync(file);
  res.writeHead(status, { 'Content-Type': type, 'Content-Length': body.length, 'Cache-Control': 'no-store' });
  res.end(method === 'HEAD' ? undefined : body);
}

function handler(req, res) {
  const method = req.method === 'HEAD' ? 'HEAD' : 'GET';
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  } catch {
    return send(res, 404, path.join(DIST, '404.html'), method);
  }
  let target = path.normalize(path.join(DIST, pathname));
  if (target !== DIST && !target.startsWith(DIST + path.sep)) {
    return send(res, 404, path.join(DIST, '404.html'), method);
  }
  if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
    if (!pathname.endsWith('/')) {
      res.writeHead(301, { Location: pathname + '/' + (new URL(req.url, 'http://x').search || '') });
      return res.end();
    }
    target = path.join(target, 'index.html');
  }
  if (fs.existsSync(target) && fs.statSync(target).isFile()) return send(res, 200, target, method);
  send(res, 404, path.join(DIST, '404.html'), method);
}

let timer = null;
function rebuild() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    build().then(() => console.log('Rebuilt.')).catch((e) => console.error(e.message));
  }, 250);
}

build()
  .then(() => {
    http.createServer(handler).listen(PORT, () => {
      console.log(`\nStormGames running at http://localhost:${PORT}\nPress Ctrl+C to stop.`);
    });
    for (const p of ['games.json', 'site.config.json', 'index.html', '404.html', 'assets', 'templates', 'games']) {
      const full = path.join(ROOT, p);
      if (!fs.existsSync(full)) continue;
      try {
        fs.watch(full, { recursive: true }, rebuild);
      } catch {
        /* recursive watching is not available everywhere; restart the server to rebuild */
      }
    }
  })
  .catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
