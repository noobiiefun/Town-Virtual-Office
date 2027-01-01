import * as THREE from 'three';
import { createPlayer } from './player.js';

const $ = id => document.getElementById(id);

export function createNet(scene, camera) {
  const players = new Map();
  const head = new THREE.Vector3();
  let myId = null, ws, since = 0, sent = '';
  const send = msg => ws?.readyState === 1 && ws.send(JSON.stringify(msg));

  function add(data) {
    remove(data.id);
    const p = { ...createPlayer(data.avatar), data, step: 0, target: new THREE.Vector3(data.x, 0, data.z), r: data.r };
    p.body.position.copy(p.target);
    p.last = p.target.clone();
    p.tag = Object.assign(document.createElement('div'), { className: 'tag' });
    p.bubble = Object.assign(document.createElement('p'), { hidden: true });
    p.tag.append(p.bubble, data.name);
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
    myId = null;
    $('login').hidden = false;
    $('chat').hidden = $('avatar').hidden = true;
    if (text) $('error').textContent = text;
  }

  const handlers = {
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
      for (const [id, x, z, r] of m.list) {
        const p = players.get(id);
        if (p && id !== myId) { p.target.set(x, 0, z); p.r = r; }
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
      p.bubble.textContent = m.text;
      p.bubble.hidden = false;
      clearTimeout(p.timer);
      p.timer = setTimeout(() => p.bubble.hidden = true, 5000);
    },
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
    me: () => players.get(myId),
    update(dt) {
      for (const [id, p] of players) {
        const pos = p.body.position;
        if (id !== myId) {
          pos.lerp(p.target, Math.min(1, dt * 12));
          p.body.rotation.y = p.r;
        }
        const walking = pos.distanceTo(p.last) > .01;
        p.last.copy(pos);
        p.step += dt * 10;
        const swing = walking ? Math.sin(p.step) * .6 : 0;
        p.legs[0].rotation.x = swing;
        p.legs[1].rotation.x = -swing;
        head.set(pos.x, 2.9, pos.z).project(camera);
        p.tag.hidden = head.z > 1;
        p.tag.style.left = `${(head.x + 1) / 2 * innerWidth}px`;
        p.tag.style.top = `${(1 - head.y) / 2 * innerHeight}px`;
      }
      const me = players.get(myId);
      since += dt;
      if (me && since > .1) {
        since = 0;
        const msg = { t: 'move', x: +me.body.position.x.toFixed(2), z: +me.body.position.z.toFixed(2), r: +me.body.rotation.y.toFixed(2) };
        const key = JSON.stringify(msg);
        if (key !== sent) { sent = key; send(msg); }
      }
    }
  };
}
