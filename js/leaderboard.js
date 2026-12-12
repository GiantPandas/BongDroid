// Leaderboard client: local (localStorage) always works - even on static
// GitHub Pages - and an optional shared online board via a configurable
// endpoint (see LEADERBOARD in js/config.js). Falls back gracefully.

import { LEADERBOARD } from './config.js';

const LOCAL_KEY = 'bongdroid.leaderboard.v1';
const NAME_KEY = 'bongdroid.name';

export function sanitizeName(raw) {
  const clean = String(raw ?? '')
    // eslint-disable-next-line no-control-regex
    .replace(/[^\w \-.']/g, '')
    .trim()
    .slice(0, 16);
  return clean || 'ANON';
}

export function getLocalName() {
  try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; }
}

export function saveLocalName(name) {
  try { localStorage.setItem(NAME_KEY, name); } catch { /* private mode */ }
}

export function getLocalBoard() {
  try {
    const list = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]');
    if (!Array.isArray(list)) return [];
    return list
      .filter((e) => e && typeof e.score === 'number' && typeof e.name === 'string')
      .sort((a, b) => b.score - a.score)
      .slice(0, 50);
  } catch {
    return [];
  }
}

function addToLocal(name, score, ts) {
  const list = getLocalBoard();
  const entry = { name, score, ts: ts ?? Date.now() };
  list.push(entry);
  list.sort((a, b) => b.score - a.score);
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(list.slice(0, 50))); } catch { /* ignore */ }
  return entry;
}

async function fetchWithTimeout(url, opts, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...opts, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * @returns {Promise<{source: 'online'|'local', entries: Array<{name,score,ts?}>}>}
 */
export async function fetchBoard() {
  if (LEADERBOARD.endpoint) {
    try {
      const res = await fetchWithTimeout(`${LEADERBOARD.endpoint}/leaderboard`, {}, 4000);
      if (res.ok) {
        const data = await res.json();
        const raw = Array.isArray(data) ? data : data.scores;
        if (Array.isArray(raw)) {
          const entries = raw
            .map((e) => ({ name: sanitizeName(e.name), score: Math.floor(Number(e.score) || 0), ts: e.ts }))
            .sort((a, b) => b.score - a.score)
            .slice(0, LEADERBOARD.topCount);
          return { source: 'online', entries };
        }
      }
    } catch { /* offline or misconfigured -> local */ }
  }
  return { source: 'local', entries: getLocalBoard().slice(0, LEADERBOARD.topCount) };
}

/**
 * Submit a score. Always stored locally; also sent to the online board when
 * an endpoint is configured. @returns {Promise<{entry, source}>}
 */
export async function submitScore(rawName, score) {
  const name = sanitizeName(rawName);
  const ts = Date.now();
  saveLocalName(name);
  const entry = addToLocal(name, score, ts);
  let source = 'local';
  if (LEADERBOARD.endpoint) {
    try {
      const res = await fetchWithTimeout(`${LEADERBOARD.endpoint}/leaderboard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, score, ts }),
      }, 5000);
      if (res.ok) source = 'online';
    } catch { /* keep the local copy */ }
  }
  return { entry, source };
}
