'use strict';
const fs = require('fs');
const path = require('path');

// The project root. Tests point this at a temporary copy with SG_ROOT.
const ROOT = process.env.SG_ROOT ? path.resolve(process.env.SG_ROOT) : path.resolve(__dirname, '..');

const slugify = (s) =>
  String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const escapeHtml = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

function readJson(file) {
  const text = fs.readFileSync(file, 'utf8');
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error(`${path.relative(ROOT, file)} is not valid JSON: ${e.message}`);
  }
}

module.exports = { ROOT, slugify, escapeHtml, readJson };
