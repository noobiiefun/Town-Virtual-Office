import * as THREE from 'three';
import { createPlayer } from './player.js';

const $ = id => document.getElementById(id);

export function createNet(scene, camera, onVideo, extra) {
  const players = new Map();
  const head = new THREE.Vector3();
  const calls = new Map();
  let myId = null, ws, since = 0, sent = '';
  const send = msg => ws?.readyState === 1 && ws.send(JSON.stringify(msg));

  function add(data) {
    remove(data.id);
    const p = { ...createPlayer(data.avatar), data, step: 0, target: new THREE.Vector3(data.x, 0, data.z), r: data.r };
    p.body.position.copy(p.target);
    p.sitting = data.s === 1;
    p.fishing = data.s === 2;
    p.last = p.target.clone();
    p.tag = Object.assign(document.createElement('div'), { className: 'tag' });
    p.bubble = Object.assign(document.createElement('p'), { hidden: true });
    p.status = document.createElement('div');
    p.tag.append(p.bubble, data.name, p.status);
    document.body.append(p.tag);
    scene.add(p.body);
    players.set(data.id, p);
  }
  function remove(id) {
    const p = players.get(id);
    if (!p) return;
    scene.remove(p.body);
    p.body.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    p.tag.remove();
    players.delete(id);
  }
  function reset(text) {
    [...players.keys()].forEach(remove);
    calls.clear();
    $('quota').hidden = true;
    myId = null;
    $('login').hidden = false;
    $('chat').hidden = $('avatar').hidden = true;
    if (text) $('error').textContent = text;
  }

  const handlers = {
    video: onVideo,
    ...extra,
    error: m => $('error').textContent = m.text,
    welcome: m => {
      myId = m.id;
      m.players.forEach(add);
      $('login').hidden = true;
      $('chat').hidden = $('avatar').hidden = false;
      $('pass').value = $('error').textContent = '';
      document.activeElement?.blur();
      for (const input of $('avatar').querySelectorAll('input')) {
        const value = players.get(myId).data.avatar[input.name];
        if (input.type === 'checkbox') input.checked = value; else input.value = value;
      }
    },
    join: m => m.player.id !== myId && add(m.player),
    leave: m => remove(m.id),
    state: m => {
      for (const [id, x, z, r, s] of m.list) {
        const p = players.get(id);
        if (p && id !== myId) { p.target.set(x, 0, z); p.r = r; p.sitting = s === 1; p.fishing = s === 2; }
      }
    },
    chat: m => {
      const line = document.createElement('div');
      line.textContent = `${m.name}: ${m.text}`;
      $('log').append(line);
      while ($('log').children.length > 50) $('log').firstChild.remove();
      $('log').scrollTop = $('log').scrollHeight;
      const p = players.get(m.id);
      if (!p) return;
      p.bubble.textContent = m.text.length > 120 ? m.text.slice(0, 120) + '…' : m.text;
      p.bubble.hidden = false;
      clearTimeout(p.timer);
      p.timer = setTimeout(() => p.bubble.hidden = true, 5000);
    },
    quota: m => {
      const left = Math.max(0, m.daily - m.used);
      $('quota').hidden = false;
      $('meter').max = m.daily;
      $('meter').value = left;
      $('left').textContent = `Kuota bersama: ${left.toLocaleString('id')} token`;
    },
    status: m => { const p = players.get(m.id); if (p) p.status.textContent = m.text; },
    call: m => m.on ? calls.set(`${m.a}|${m.b}`, [m.a, m.b]) : calls.delete(`${m.a}|${m.b}`),
    avatar: m => {
      const p = players.get(m.id);
      if (!p) return;
      const { x, z } = p.body.position;
      add({ ...p.data, avatar: m.avatar, x, z, r: p.body.rotation.y });
    }
  };

  $('login').addEventListener('submit', e => {
    e.preventDefault();
    const msg = { t: 'login', name: $('name').value, pass: $('pass').value, code: $('code').value.trim(), register: e.submitter?.value === 'daftar' };
    $('error').textContent = '';
    if (ws?.readyState === 1) return send(msg);
    if (ws?.readyState === 0) return;
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
    ws.onopen = () => send(msg);
    ws.onmessage = ev => { const m = JSON.parse(ev.data); handlers[m.t]?.(m); };
    ws.onclose = () => reset($('error').textContent || 'Koneksi terputus. Silakan masuk lagi.');
  });
  $('say').addEventListener('submit', e => {
    e.preventDefault();
    send({ t: 'chat', text: $('text').value });
    $('text').value = '';
    $('text').blur();
  });
  addEventListener('keydown', e => {
    if (e.key === 'Enter' && myId && e.target === document.body) { e.preventDefault(); $('text').focus(); }
  });
  $('avatar').addEventListener('change', () => {
    const avatar = {};
    for (const i of $('avatar').querySelectorAll('input')) avatar[i.name] = i.type === 'checkbox' ? i.checked : i.value;
    send({ t: 'avatar', avatar });
  });

  return {
    send,
    sitting: () => [...players].filter(([id, p]) => id !== myId && p.sitting).map(([, p]) => p.target),
    me: () => players.get(myId),
    update(dt) {
      // Telepon hanya muncul bila kedua pihak berjauhan
      const phoning = new Set();
      for (const pair of calls.values()) {
        const [a, b] = pair.map(id => players.get(id));
        if (a && b && a.body.position.distanceTo(b.body.position) > 6) phoning.add(a).add(b);
      }
      for (const [id, p] of players) {
        const pos = p.body.position;
        if (id !== myId) {
          pos.lerp(p.target, Math.min(1, dt * 12));
          p.body.rotation.y = p.r;
        }
        const walking = !p.sitting && pos.distanceTo(p.last) > .01;
        p.last.copy(pos);
        p.step += dt * 10;
        const swing = walking ? Math.sin(p.step) * .6 : 0;
        p.legs[0].rotation.x = p.sitting ? -1.5 : swing;
        p.legs[1].rotation.x = p.sitting ? -1.5 : -swing;
        const onPhone = phoning.has(p);
        p.phone.visible = onPhone;
        p.rod.visible = !!p.fishing;
        p.arms[0].rotation.x = onPhone ? -2.5 : p.fishing ? -1.2 : -swing;
        p.arms[1].rotation.x = swing;
        p.tag.classList.toggle('phone', onPhone);
        head.set(pos.x, 2.9, pos.z).project(camera);
        p.tag.hidden = head.z > 1;
        p.tag.style.left = `${(head.x + 1) / 2 * innerWidth}px`;
        p.tag.style.top = `${(1 - head.y) / 2 * innerHeight}px`;
      }
      const me = players.get(myId);
      since += dt;
      if (me && since > .1) {
        since = 0;
        const msg = { t: 'move', x: +me.body.position.x.toFixed(2), z: +me.body.position.z.toFixed(2), r: +me.body.rotation.y.toFixed(2), s: me.sitting ? 1 : me.fishing ? 2 : 0 };
        const key = JSON.stringify(msg);
        if (key !== sent) { sent = key; send(msg); }
      }
    }
  };
}
