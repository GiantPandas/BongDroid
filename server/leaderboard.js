// Bongdroid leaderboard server - zero dependencies (node:http only).
//
// Does two jobs:
//   1. Serves the static game (index.html, css/, js/) so you can play locally
//      at http://localhost:3000 - ES modules need http, not file://.
//   2. Exposes the shared leaderboard API:
//        GET  /api/leaderboard        -> { scores: [{name, score, ts}, ...] }
//        POST /api/leaderboard        -> body { name, score } JSON
//
// Scores live in server/data/scores.json (top 100 kept).
// Run:  node server/leaderboard.js          (port 3000, or set PORT)
//
// To share a board between friends on GitHub Pages, deploy this file to any
// Node host (Render / Fly.io / Railway free tiers work fine) and point
// LEADERBOARD.endpoint in js/config.js at its /api path.

import http from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');          // project root (game files)
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'scores.json');
const PORT = Number(process.env.PORT) || 3000;
const MAX_ENTRIES = 100;
const RATE_LIMIT = 12;          // POSTs
const RATE_WINDOW_MS = 60_000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.md': 'text/plain; charset=utf-8',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
};

// ---------- score store ----------

async function loadScores() {
  try {
    const raw = await readFile(DATA_FILE, 'utf8');
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

async function saveScores(list) {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(DATA_FILE, JSON.stringify(list, null, 2), 'utf8');
}

function sanitizeName(raw) {
  const clean = String(raw ?? '')
    // eslint-disable-next-line no-control-regex
    .replace(/[^\w \-.']/g, '')
    .trim()
    .slice(0, 16);
  return clean || 'ANON';
}

function sanitizeScore(raw) {
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.min(999_999, n));
}

// ---------- tiny rate limiter ----------

const hits = new Map(); // ip -> [timestamps]
function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (list.length >= RATE_LIMIT) {
    hits.set(ip, list);
    return true;
  }
  list.push(now);
  hits.set(ip, list);
  return false;
}
// periodically forget stale entries
setInterval(() => {
  const now = Date.now();
  for (const [ip, list] of hits) {
    const fresh = list.filter((t) => now - t < RATE_WINDOW_MS);
    if (fresh.length === 0) hits.delete(ip);
    else hits.set(ip, fresh);
  }
}, RATE_WINDOW_MS).unref();

// ---------- helpers ----------

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req, limit = 4096) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('body too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function serveStatic(req, res, urlPath) {
  let rel = decodeURIComponent(urlPath);
  if (rel === '/' || rel === '') rel = '/index.html';
  const filePath = path.normalize(path.join(ROOT, rel));
  // path traversal guard
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403); res.end('Forbidden'); return;
  }
  if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  try {
    const data = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] ?? 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Server error');
  }
}

// ---------- server ----------

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host ?? 'localhost'}`);
  const pathname = url.pathname;

  // CORS preflight for the API
  if (req.method === 'OPTIONS' && pathname.startsWith('/api/')) {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    });
    res.end();
    return;
  }

  if (pathname === '/api/leaderboard' && req.method === 'GET') {
    const scores = (await loadScores()).sort((a, b) => b.score - a.score).slice(0, MAX_ENTRIES);
    sendJson(res, 200, { scores });
    return;
  }

  if (pathname === '/api/leaderboard' && req.method === 'POST') {
    const ip = req.socket.remoteAddress ?? 'unknown';
    if (rateLimited(ip)) {
      sendJson(res, 429, { error: 'rate limited' });
      return;
    }
    let body;
    try {
      body = JSON.parse(await readBody(req));
    } catch {
      sendJson(res, 400, { error: 'invalid JSON' });
      return;
    }
    const name = sanitizeName(body.name);
    const score = sanitizeScore(body.score);
    if (score === null) {
      sendJson(res, 400, { error: 'score must be a number between 0 and 999999' });
      return;
    }
    const ts = Number.isFinite(Number(body.ts)) ? Number(body.ts) : Date.now();
    const list = await loadScores();
    list.push({ name, score, ts });
    list.sort((a, b) => b.score - a.score);
    const top = list.slice(0, MAX_ENTRIES);
    try {
      await saveScores(top);
    } catch (err) {
      sendJson(res, 500, { error: `could not save: ${err.message}` });
      return;
    }
    sendJson(res, 201, { ok: true, rank: top.findIndex((e) => e.name === name && e.score === score && e.ts === ts) + 1 });
    return;
  }

  if (pathname.startsWith('/api/')) {
    sendJson(res, 404, { error: 'unknown endpoint' });
    return;
  }

  await serveStatic(req, res, pathname);
});

server.listen(PORT, () => {
  console.log(`Bongdroid server running:`);
  console.log(`  game:    http://localhost:${PORT}/`);
  console.log(`  board:   http://localhost:${PORT}/api/leaderboard`);
  console.log(`  data:    ${DATA_FILE}`);
});
