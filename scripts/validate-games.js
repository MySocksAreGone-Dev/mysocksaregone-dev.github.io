'use strict';
/**
 * Validates games.json.
 * Run with:  npm run validate
 * Exits with code 1 if anything is wrong, so the deploy workflow stops.
 */
const fs = require('fs');
const path = require('path');
const { ROOT, slugify } = require('./common');

// Folder names that would collide with files/folders in the built site.
const RESERVED_IDS = new Set(['assets', 'games', 'scripts', 'templates', 'dist', 'node_modules', 'github']);
const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const KNOWN_KEYS = new Set([
  'id', 'name', 'description', 'instructions', 'category', 'thumbnail', 'source',
  'gamePath', 'embedUrl', 'enabled', 'trending', 'popularity', 'new', 'aspectRatio'
]);

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isText = (v) => typeof v === 'string' && v.trim().length > 0;

function isHttpsUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && !!u.hostname;
  } catch {
    return false;
  }
}

function localFileExists(urlPath) {
  const gamesDir = path.join(ROOT, 'games');
  const target = path.join(ROOT, urlPath.replace(/^\/+/, ''));
  if (!target.startsWith(gamesDir + path.sep)) return false;
  try {
    return fs.statSync(target).isFile();
  } catch {
    return false;
  }
}

function validate() {
  const errors = [];
  const warnings = [];
  const error = (m) => errors.push(m);
  const warn = (m) => warnings.push(m);

  let data;
  try {
    data = JSON.parse(fs.readFileSync(path.join(ROOT, 'games.json'), 'utf8'));
  } catch (e) {
    error(`games.json could not be read: ${e.message}`);
    return { errors, warnings, data: null };
  }

  if (!isObject(data)) {
    error('games.json must be an object like { "categories": [...], "games": [...] }.');
    return { errors, warnings, data: null };
  }

  // Categories
  const categories = data.categories;
  const categorySet = new Set();
  const categorySlugs = new Set();
  if (!Array.isArray(categories) || categories.length === 0) {
    error('"categories" must be a non-empty array of category names.');
  } else {
    categories.forEach((c, i) => {
      if (!isText(c)) return error(`categories[${i}] must be a non-empty string.`);
      if (categorySet.has(c)) error(`Category "${c}" is listed twice.`);
      if (categorySlugs.has(slugify(c))) error(`Category "${c}" has the same URL name as another category.`);
      categorySet.add(c);
      categorySlugs.add(slugify(c));
    });
  }

  if (!Array.isArray(data.games)) {
    error('"games" must be an array (it can be empty).');
    return { errors, warnings, data };
  }

  const seen = new Map();

  data.games.forEach((g, i) => {
    const label = `games[${i}]${isObject(g) && g.id ? ` (${g.id})` : ''}`;
    if (!isObject(g)) return error(`${label}: each game must be an object.`);

    // enabled first, because some checks only matter for enabled games.
    if (typeof g.enabled !== 'boolean') error(`${label}: "enabled" must be true or false.`);
    const enabled = g.enabled === true;
    // Problems with disabled games are reported as warnings: they never reach the site.
    const problem = enabled ? error : warn;

    // id
    if (!isText(g.id)) {
      error(`${label}: "id" is required.`);
    } else if (!ID_PATTERN.test(g.id)) {
      error(`${label}: "id" may only use lowercase letters, numbers and single hyphens (e.g. "retro-bowl").`);
    } else if (RESERVED_IDS.has(g.id)) {
      error(`${label}: "${g.id}" is a reserved name. Choose a different id.`);
    } else if (seen.has(g.id)) {
      error(`${label}: duplicate id "${g.id}" (also used by games[${seen.get(g.id)}]).`);
    } else {
      seen.set(g.id, i);
    }

    // Required text fields
    if (!isText(g.name)) error(`${label}: "name" is required.`);
    else if (g.name.length > 60) warn(`${label}: "name" is long (${g.name.length} characters) and will be cut off on the card.`);
    if (!isText(g.description)) error(`${label}: "description" is required.`);
    if (!isText(g.instructions)) error(`${label}: "instructions" is required.`);

    // Category
    if (!isText(g.category)) error(`${label}: "category" is required.`);
    else if (!categorySet.has(g.category)) {
      error(`${label}: category "${g.category}" is not in the "categories" list (${[...categorySet].join(', ')}).`);
    }

    // Flags and numbers
    if (typeof g.trending !== 'boolean') error(`${label}: "trending" must be true or false.`);
    if (g.new !== undefined && typeof g.new !== 'boolean') error(`${label}: "new" must be true or false.`);
    if (typeof g.popularity !== 'number' || !Number.isFinite(g.popularity)) {
      error(`${label}: "popularity" must be a number between 0 and 100.`);
    } else if (g.popularity < 0 || g.popularity > 100) {
      error(`${label}: "popularity" must be between 0 and 100 (got ${g.popularity}).`);
    }
    if (g.aspectRatio !== undefined) {
      if (typeof g.aspectRatio !== 'string' || !/^\d+(\.\d+)?\s*[:/]\s*\d+(\.\d+)?$/.test(g.aspectRatio)) {
        error(`${label}: "aspectRatio" must look like "16:9" or "4:3".`);
      }
    }

    // Thumbnail (optional: a placeholder is used when it is missing)
    if (g.thumbnail !== undefined && g.thumbnail !== '') {
      if (typeof g.thumbnail !== 'string') {
        error(`${label}: "thumbnail" must be a string.`);
      } else if (g.thumbnail.startsWith('/')) {
        if (g.thumbnail.includes('..')) error(`${label}: "thumbnail" must not contain "..".`);
        else if (!fs.existsSync(path.join(ROOT, g.thumbnail.replace(/^\/+/, '')))) {
          warn(`${label}: thumbnail file "${g.thumbnail}" not found. The StormGames placeholder will be shown.`);
        }
      } else if (/^https?:\/\//i.test(g.thumbnail)) {
        if (!isHttpsUrl(g.thumbnail)) error(`${label}: external thumbnail URLs must use https.`);
      } else {
        error(`${label}: "thumbnail" must start with "/" (e.g. "/assets/images/game.webp") or be an https URL.`);
      }
    }

    // Source
    if (g.source !== 'local' && g.source !== 'external') {
      error(`${label}: "source" must be "local" or "external".`);
    } else if (g.source === 'local') {
      if (!isText(g.gamePath)) {
        error(`${label}: local games need a "gamePath" such as "/games/${g.id || 'my-game'}/index.html".`);
      } else if (
        !g.gamePath.startsWith('/games/') || g.gamePath.includes('..') ||
        g.gamePath.includes('\\') || /[?#]/.test(g.gamePath) || !/\.html?$/i.test(g.gamePath)
      ) {
        error(`${label}: "gamePath" must start with "/games/", end in .html and contain no "..", "?" or "#".`);
      } else if (!localFileExists(g.gamePath)) {
        problem(`${label}: game file "${g.gamePath}" does not exist.`);
      }
      if (g.embedUrl) warn(`${label}: "embedUrl" is ignored for local games.`);
    } else {
      if (!isText(g.embedUrl)) error(`${label}: external games need an "embedUrl".`);
      else if (!isHttpsUrl(g.embedUrl)) error(`${label}: "embedUrl" must be a valid https:// URL.`);
      if (g.gamePath) warn(`${label}: "gamePath" is ignored for external games.`);
    }

    for (const key of Object.keys(g)) {
      if (!KNOWN_KEYS.has(key)) warn(`${label}: unknown field "${key}" (ignored).`);
    }
  });

  return { errors, warnings, data };
}

function report({ errors, warnings, data }) {
  for (const w of warnings) console.warn(`  warning: ${w}`);
  for (const e of errors) console.error(`  error:   ${e}`);
  if (errors.length) {
    console.error(`\ngames.json has ${errors.length} error${errors.length === 1 ? '' : 's'}. Fix them and run again.`);
  } else {
    const total = data.games.length;
    const enabled = data.games.filter((g) => g.enabled).length;
    console.log(`games.json is valid: ${total} game${total === 1 ? '' : 's'} (${enabled} enabled).`);
  }
}

module.exports = { validate, report, RESERVED_IDS };

if (require.main === module) {
  const result = validate();
  report(result);
  process.exit(result.errors.length ? 1 : 0);
}
