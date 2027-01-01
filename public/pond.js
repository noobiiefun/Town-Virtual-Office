import * as THREE from 'three';
import { box } from './world.js';

const $ = id => document.getElementById(id);

export function createPond(map, send, scene) {
  const { pond, tank } = map;
  const water = new THREE.Mesh(new THREE.CircleGeometry(pond.r, 40), new THREE.MeshLambertMaterial({ color: '#3f9fd6' }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(pond.x, .06, pond.z);
  scene.add(water);

  box(scene, 5, 1, 1.6, '#5c3b23', tank.x, 0, tank.z);
  const glass = box(scene, 4.8, 2, 1.4, '#7fd4ff', tank.x, 1, tank.z);
  Object.assign(glass.material, { transparent: true, opacity: .15, depthWrite: false });
  glass.castShadow = false;
  const swimmers = new THREE.Group();
  scene.add(swimmers);

  let cast = null, bite = false, wanted = false, time = 0;
  const say = text => $('fishinfo').textContent = text;
  $('fish').addEventListener('click', () => { wanted = true; $('fish').blur(); });
  addEventListener('keydown', e => { if (e.code === 'KeyF' && !e.repeat && !e.target.closest?.('input,select')) wanted = true; });
  const end = text => { cast = null; bite = false; say(text); };

  return {
    handlers: {
      fish: m => {
        if (m.event === 'bite') { bite = true; say('Ikan menyambar! Tekan F sekarang!'); }
        else end(m.event === 'caught' ? 'Dapat ikan!' : 'Yah, ikannya lepas.');
      },
      tank: m => {
        swimmers.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
        swimmers.clear();
        m.tank.forEach((f, i) => {
          const fish = new THREE.Group(), s = .5 + f.cm / 180;
          box(fish, s, s * .45, s * .2, f.color);
          box(fish, s * .25, s * .45, s * .08, f.color, -s * .6);
          fish.userData = { phase: i * 1.7, y: 1.15 + (i % 5) * .32, z: (i % 3 - 1) * .35 };
          swimmers.add(fish);
        });
        const fill = (id, rows) => $(id).replaceChildren(...rows.map(text => Object.assign(document.createElement('li'), { textContent: text })));
        fill('ranking', m.board.map(r => `${r.name}: ${r.points} poin, ${r.count} ikan (terbesar ${r.best.fish} ${r.best.cm} cm)`));
        fill('inside', [...m.tank].reverse().map(f => `${f.fish} ${f.cm} cm, dipancing ${f.name}`));
      }
    },
    update(player, dt) {
      time += dt;
      for (const fish of swimmers.children) {
        const { phase, y, z } = fish.userData, a = time * .6 + phase;
        fish.position.set(tank.x + Math.sin(a) * 1.9, y, tank.z + z);
        fish.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI;
      }
      const p = player?.body.position;
      const near = !!p && Math.hypot(p.x - pond.x, p.z - pond.z) < pond.r + 3;
      $('board').hidden = !p || Math.hypot(p.x - tank.x, p.z - tank.z) > 6;
      if (cast && (!p || p.distanceTo(cast) > .3)) { send({ t: 'fish', action: 'stop' }); end(''); }
      if (wanted && cast) { send({ t: 'fish', action: 'pull' }); end(''); }
      else if (wanted && near) {
        cast = p.clone();
        player.body.rotation.y = Math.atan2(pond.x - p.x, pond.z - p.z);
        send({ t: 'fish', action: 'cast' });
        say('Menunggu ikan...');
      }
      wanted = false;
      $('fish').hidden = !near && !cast;
      $('fish').textContent = bite ? 'Tarik! (F)' : cast ? 'Angkat kail (F)' : 'Mancing (F)';
      if (!near && !cast) say('');
      if (player) player.fishing = !!cast;
    }
  };
}
