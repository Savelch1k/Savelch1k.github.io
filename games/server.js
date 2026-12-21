'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data');
const ACCOUNTS_FILE = path.join(DATA_DIR, 'accounts.json');
const PORT = process.env.PORT || 8000;

const STATIC_FILES = {
  '/':                  { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/index.html':        { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/styles.css':        { file: 'styles.css', type: 'text/css; charset=utf-8' },
  '/app.js':            { file: 'app.js',     type: 'application/javascript; charset=utf-8' },
  '/menu.js':           { file: 'menu.js',    type: 'application/javascript; charset=utf-8' },
  '/registry.js':       { file: 'registry.js',type: 'application/javascript; charset=utf-8' },
  '/snake.js':          { file: 'snake.js',   type: 'application/javascript; charset=utf-8' },
  '/chess.js':          { file: 'chess.js',   type: 'application/javascript; charset=utf-8' },
  '/chess-ui.js':       { file: 'chess-ui.js',type: 'application/javascript; charset=utf-8' },
  '/chess-bot.js':      { file: 'chess-bot.js',type: 'application/javascript; charset=utf-8' },
  '/survivors-logic.js': { file: 'survivors-logic.js', type: 'application/javascript; charset=utf-8' },
  '/survivors-ui.js':    { file: 'survivors-ui.js',    type: 'application/javascript; charset=utf-8' },
  '/flappy.js': { file: 'flappy.js', type: 'application/javascript; charset=utf-8' },
};

const sessions = new Map();
const SESSION_TTL = 7 * 24 * 60 * 60 * 1000;

let accounts = {};
try { accounts = JSON.parse(fs.readFileSync(ACCOUNTS_FILE, 'utf8')); } catch { accounts = {}; }

function saveAccounts() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = ACCOUNTS_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(accounts, null, 2));
  fs.renameSync(tmp, ACCOUNTS_FILE);
}

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}
function normalizeUsername(name) { return String(name || '').trim().toLowerCase(); }
function validateUsername(name) {
  return typeof name === 'string' && name.length >= 3 && name.length <= 32 && /^\S+$/.test(name);
}
function validatePassword(pwd) {
  return typeof pwd === 'string' && pwd.length >= 4 && pwd.length <= 128;
}
function makeToken() { return crypto.randomBytes(32).toString('hex'); }

function json(res, status, data, extraHeaders = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...extraHeaders });
  res.end(JSON.stringify(data));
}
function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    out[part.slice(0, eq).trim()] = decodeURIComponent(part.slice(eq + 1).trim());
  }
  return out;
}
function readBody(req, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) { reject(new Error('payload too large')); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}
function currentUser(req) {
  const cookies = parseCookies(req.headers.cookie);
  const sess = cookies.session && sessions.get(cookies.session);
  if (!sess) return null;
  if (Date.now() > sess.expiresAt) { sessions.delete(cookies.session); return null; }
  return sess.username;
}
function startSession(res, key, status) {
  const token = makeToken();
  sessions.set(token, { username: key, expiresAt: Date.now() + SESSION_TTL });
  const acc = accounts[key];
  json(res, status, { username: acc.username, progress: acc.progress }, {
    'Set-Cookie': `session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_TTL / 1000}`
  });
}

async function handleRegister(req, res) {
  const body = JSON.parse(await readBody(req) || '{}');
  const username = String(body.username || '').trim();
  const password = String(body.password || '');
  if (!validateUsername(username)) return json(res, 400, { error: 'Логин: 3–32 символа без пробелов' });
  if (!validatePassword(password)) return json(res, 400, { error: 'Пароль: 4–128 символов' });
  const key = normalizeUsername(username);
  if (accounts[key]) return json(res, 409, { error: 'Логин уже занят' });
  const salt = crypto.randomBytes(16).toString('hex');
  accounts[key] = {
    username, salt,
    hash: hashPassword(password, salt),
    progress: {},
    createdAt: Date.now()
  };
  saveAccounts();
  return startSession(res, key, 201);
}

async function handleLogin(req, res) {
  const body = JSON.parse(await readBody(req) || '{}');
  const username = String(body.username || '').trim();
  const password = String(body.password || '');
  const key = normalizeUsername(username);
  const acc = accounts[key];
  if (!acc) return json(res, 401, { error: 'Неверный логин или пароль' });
  const a = Buffer.from(hashPassword(password, acc.salt), 'hex');
  const b = Buffer.from(acc.hash, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return json(res, 401, { error: 'Неверный логин или пароль' });
  }
  return startSession(res, key, 200);
}

function handleLogout(req, res) {
  const cookies = parseCookies(req.headers.cookie);
  if (cookies.session) sessions.delete(cookies.session);
  json(res, 200, { ok: true }, {
    'Set-Cookie': 'session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0'
  });
}

function handleMe(req, res) {
  const username = currentUser(req);
  if (!username) return json(res, 401, { error: 'Не авторизован' });
  const acc = accounts[username];
  json(res, 200, { username: acc.username, progress: acc.progress });
}

async function handleProgress(req, res) {
  const username = currentUser(req);
  if (!username) return json(res, 401, { error: 'Не авторизован' });
  const body = JSON.parse(await readBody(req) || '{}');
  const gameId = String(body.gameId || '').trim();
  if (!/^[a-z0-9_-]{1,32}$/i.test(gameId)) return json(res, 400, { error: 'Некорректная игра' });
  const score  = Math.max(0, Number(body.score)  || 0);
  const food   = Math.max(0, Number(body.food)   || 0);
  const length = Math.max(0, Number(body.length) || 0);

  const acc = accounts[username];
  const p = acc.progress[gameId] || { best: 0, games: 0, totalFood: 0, lastScore: 0, maxLength: 0 };
  p.best = Math.max(p.best, score);
  p.games += 1;
  p.totalFood += food;
  p.lastScore = score;
  p.maxLength = Math.max(p.maxLength, length);
  p.updatedAt = Date.now();
  acc.progress[gameId] = p;
  saveAccounts();
  json(res, 200, { progress: p });
}

function serveStatic(req, res) {
  const url = new URL(req.url, 'http://x');
  const entry = STATIC_FILES[url.pathname];
  if (!entry) return json(res, 404, { error: 'Not found' });
  fs.readFile(path.join(ROOT, entry.file), (err, data) => {
    if (err) return json(res, 500, { error: 'Server error' });
    res.writeHead(200, { 'Content-Type': entry.type });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname === '/api/register' && req.method === 'POST') return await handleRegister(req, res);
    if (url.pathname === '/api/login'    && req.method === 'POST') return await handleLogin(req, res);
    if (url.pathname === '/api/logout'   && req.method === 'POST') return handleLogout(req, res);
    if (url.pathname === '/api/me'       && req.method === 'GET')  return handleMe(req, res);
    if (url.pathname === '/api/progress' && req.method === 'POST') return await handleProgress(req, res);
    if (req.method === 'GET') return serveStatic(req, res);
    json(res, 404, { error: 'Not found' });
  } catch (e) {
    console.error('Server error:', e);
    json(res, 500, { error: 'Ошибка сервера' });
  }
});

if (require.main === module) {
  server.listen(PORT, () => console.log(`Сервер: http://127.0.0.1:${PORT}`));
}

module.exports = { server, sessions, getAccounts: () => accounts };