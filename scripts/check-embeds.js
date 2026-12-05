'use strict';
/**
 * Build-time check for external games: does the host forbid being shown in an iframe?
 * A browser cannot tell us this reliably at runtime, so we look at the response headers
 * (X-Frame-Options and CSP frame-ancestors) while building, from the GitHub Actions runner.
 */

function hostMatches(source, domain) {
  const s = source.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').replace(/:\d+$/, '').toLowerCase();
  const d = domain.toLowerCase();
  if (s === d) return true;
  if (s.startsWith('*.')) return d.endsWith(s.slice(1));
  return false;
}

function frameAncestorsAllows(csp, domain) {
  // A header can hold several policies separated by commas; every one has to allow us.
  for (const policy of csp.split(',')) {
    const directive = policy.split(';').map((d) => d.trim()).find((d) => /^frame-ancestors(\s|$)/i.test(d));
    if (!directive) continue;
    const sources = directive.split(/\s+/).slice(1).map((s) => s.replace(/^'|'$/g, '').toLowerCase());
    if (sources.length === 0 || sources.includes('none')) return false;
    const ok = sources.some((s) => s === '*' || s === 'https:' || hostMatches(s, domain));
    if (!ok) return false;
  }
  return true;
}

async function checkEmbed(url, domain, { timeoutMs = 8000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'user-agent': 'StormGamesBuild/1.0 (embed check)', accept: 'text/html,*/*' }
    });
    try { await res.body?.cancel(); } catch { /* ignore */ }

    if (res.status >= 400) return { blocked: false, note: `responded with HTTP ${res.status}` };

    const xfo = (res.headers.get('x-frame-options') || '').toLowerCase();
    if (xfo.includes('deny') || xfo.includes('sameorigin')) {
      return { blocked: true, reason: `X-Frame-Options: ${xfo.trim()}` };
    }
    const csp = res.headers.get('content-security-policy') || '';
    if (csp && !frameAncestorsAllows(csp, domain)) {
      return { blocked: true, reason: 'Content-Security-Policy frame-ancestors does not allow this site' };
    }
    return { blocked: false };
  } catch (e) {
    return { blocked: false, note: `could not be checked (${e.name === 'AbortError' ? 'timed out' : e.message})` };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { checkEmbed, frameAncestorsAllows };
