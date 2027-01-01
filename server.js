import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { join, normalize, extname, sep } from 'node:path';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { scrypt, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

import { createFishing } from './fishing.js';
import { createAgents } from './agents.js';

const { WebSocketServer } = createRequire(import.meta.url)('./vendor/ws');
const root = fileURLToPath(new URL('.', import.meta.url));
const PORT = process.env.PORT || 3000;
const hash = promisify(scrypt);

mkdirSync(join(root, 'data'), { recursive: true });
const load = (name, fallback) => {
  try { return JSON.parse(readFileSync(join(root, 'data', name), 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return fallback; throw e; }
};
const save = (name, value) => {
  const file = join(root, 'data', name);
  writeFileSync(file + '.tmp', JSON.stringify(value, null, 2));
  renameSync(file + '.tmp', file);
};
const users = load('users.json', {});
const config = load('config.json', { officeCode: randomBytes(3).toString('hex') });
save('config.json', config);

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json' };
const server = http.createServer(async (req, res) => {
  try {
    let url = decodeURIComponent(req.url.split('?')[0]);
    if (url === '/') url = '/index.html';
    const base = join(root, 'public');
    const file = normalize(join(base, url));
    if (!file.startsWith(base + sep)) throw new Error('forbidden');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(body);
  } catch {
    res.writeHead(404).end('Tidak ditemukan');
  }
});

const DEFAULT = { shirt: '#2d6cdf', pants: '#33405c', hair: '#3a2a1c', skin: '#f1c27d', cap: false };
const cleanAvatar = a => Object.fromEntries(Object.entries(DEFAULT).map(([k, d]) =>
  [k, k === 'cap' ? !!a?.cap : /^#[0-9a-f]{6}$/i.test(a?.[k]) ? a[k] : d]));

const wss = new WebSocketServer({ server, maxPayload: 2048 });
const online = new Map(); // ws -> pemain
const send = (ws, msg) => ws.readyState === 1 && ws.send(JSON.stringify(msg));
const broadcast = msg => { for (const ws of online.keys()) send(ws, msg); };
const readJson = f => JSON.parse(readFileSync(join(root, 'public', f), 'utf8'));
const map = readJson('maps/office.json');
const cinema = map.areas.find(a => a.id === 'cinema');
let video = { id: null, pos: 0, at: 0, playing: false }, lastVideo = 0;
const videoPos = () => video.pos + (video.playing ? (Date.now() - video.at) / 1000 : 0);
const videoMsg = () => ({ t: 'video', id: video.id, pos: videoPos(), playing: video.playing });
function control(me, m) {
  if (m.action === 'ended') {
    if (video.id && m.id === video.id && videoPos() > 3) { video = { id: null, pos: 0, at: 0, playing: false }; broadcast(videoMsg()); }
    return;
  }
  const inside = Math.abs(me.x - cinema.x) < cinema.w / 2 + 1 && Math.abs(me.z - cinema.z) < cinema.d / 2 + 1;
  if (!inside || Date.now() - lastVideo < 300) return;
  if (m.action === 'load' && /^[\w-]{11}$/.test(m.id)) video = { id: m.id, pos: 0, at: Date.now(), playing: true };
  else if (video.id && ['play', 'pause', 'back', 'forward'].includes(m.action)) {
    const pos = Math.max(0, videoPos() + ({ back: -10, forward: 10 }[m.action] || 0));
    video = { ...video, pos, at: Date.now(), playing: m.action === 'play' ? true : m.action === 'pause' ? false : video.playing };
  } else return;
  lastVideo = Date.now();
  broadcast(videoMsg());
}
const agents = createAgents({ load, save, broadcast });
const fishing = createFishing({ load, save, send, broadcast, pond: map.pond, fishes: readJson('fish.json') });
const fails = new Map(); // IP -> jumlah gagal
setInterval(() => fails.clear(), 10 * 60 * 1000);
let nextId = 1;

async function login(ws, m, ip) {
  const name = String(m.name || '').trim();
  const pass = String(m.pass || '');
  const fail = text => { fails.set(ip, (fails.get(ip) || 0) + 1); send(ws, { t: 'error', text }); };
  if ((fails.get(ip) || 0) >= 10) return send(ws, { t: 'error', text: 'Terlalu banyak percobaan. Tunggu 10 menit.' });
  if (agents.entities().some(a => a.name.toLowerCase() === name.toLowerCase())) return fail('Nama dipakai agent.');
  if (!/^[\p{L}\p{N} _-]{2,16}$/u.test(name)) return fail('Nama harus 2–16 huruf atau angka.');
  if (pass.length < 6 || pass.length > 64) return fail('Kata sandi minimal 6 karakter.');
  const key = name.toLowerCase();
  let user = Object.hasOwn(users, key) ? users[key] : null;
  if (m.register) {
    if (m.code !== config.officeCode) return fail('Kode kantor salah.');
    const salt = randomBytes(16).toString('hex');
    const pw = (await hash(pass, salt, 32)).toString('hex');
    if (Object.hasOwn(users, key)) return fail('Nama sudah dipakai.');
    user = users[key] = { name, salt, pw, avatar: DEFAULT };
    save('users.json', users);
  } else {
    if (!user || !timingSafeEqual(await hash(pass, user.salt, 32), Buffer.from(user.pw, 'hex'))) return fail('Nama atau kata sandi salah.');
  }
  for (const [other, p] of online) if (p.key === key) { send(other, { t: 'error', text: 'Akun ini masuk di perangkat lain.' }); other.close(); online.delete(other); broadcast({ t: 'leave', id: p.id }); }
  if (online.size >= 40) return send(ws, { t: 'error', text: 'Kantor penuh (40 orang).' });
  if (ws.readyState !== 1) return;
  const me = { id: nextId++, key, name: user.name, avatar: user.avatar, x: (Math.random() - .5) * 4, z: 14, r: Math.PI };
  online.set(ws, me);
  send(ws, { t: 'welcome', id: me.id, players: [...online.values(), ...agents.entities()] });
  send(ws, agents.quota());
  send(ws, videoMsg());
  send(ws, fishing.tankMsg());
  broadcast({ t: 'join', player: me });
}

wss.on('connection', (ws, req) => {
  let busy = false, lastChat = 0;
  ws.on('error', () => {});
  ws.on('message', async raw => {
    try {
      const m = JSON.parse(raw);
      const me = online.get(ws);
      if (!me) {
        if (m.t !== 'login' || busy) return;
        busy = true;
        try { await login(ws, m, req.socket.remoteAddress); } finally { busy = false; }
      } else if (m.t === 'move' && [m.x, m.z, m.r].every(Number.isFinite)) {
        me.x = Math.max(-79, Math.min(79, m.x));
        me.z = Math.max(-79, Math.min(79, m.z));
        me.r = m.r;
        me.s = [1, 2].includes(m.s) ? m.s : 0;
      } else if (m.t === 'chat' && Date.now() - lastChat > 500) {
        const text = String(m.text || '').trim().slice(0, 500);
        if (text) { lastChat = Date.now(); broadcast({ t: 'chat', id: me.id, name: me.name, text });
          if (!agents.command(me, text)) {
            const low = text.toLowerCase() + ' ';
            for (const p of online.values()) if (p !== me && low.includes('@' + p.key + ' ')) {
              broadcast({ t: 'call', a: me.id, b: p.id, on: true });
              setTimeout(() => broadcast({ t: 'call', a: me.id, b: p.id, on: false }), 6000);
            }
          }
        }
      } else if (m.t === 'fish') {
        fishing.handle(ws, me, m);
      } else if (m.t === 'video') {
        control(me, m);
      } else if (m.t === 'avatar') {
        me.avatar = users[me.key].avatar = cleanAvatar(m.avatar);
        save('users.json', users);
        broadcast({ t: 'avatar', id: me.id, avatar: me.avatar });
      }
    } catch (e) { console.error('Pesan ditolak:', e.message); }
  });
  ws.on('close', () => {
    const me = online.get(ws);
    if (me) fishing.stop(me);
    if (me && online.delete(ws)) broadcast({ t: 'leave', id: me.id });
  });
});

setInterval(() => broadcast({ t: 'state', list: [...online.values()].map(p => [p.id, p.x, p.z, p.r, p.s || 0]) }), 100);

for (const f of ['index.html', 'main.js', 'net.js', 'player.js', 'world.js', 'controls.js', 'tv.js', 'seats.js', 'pond.js', 'fish.json', 'sky.js', 'maps/office.json', 'vendor/three.module.js'])
  await readFile(join(root, 'public', f)).catch(() => console.error(`FILE HILANG: public/${f} (ekstrak ulang zip)`));

server.listen(PORT, '0.0.0.0', () => {
  console.log('Versi 0.6.0');
  console.log(`Town Virtual Office: http://localhost:${PORT}`);
  for (const n of Object.values(networkInterfaces()).flat())
    if (n.family === 'IPv4' && !n.internal) console.log(`Di jaringan kantor: http://${n.address}:${PORT}`);
  console.log(`Kode kantor untuk daftar akun: ${config.officeCode}`);
});
