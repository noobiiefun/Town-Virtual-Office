// Nonton bersama: panel YouTube muncul saat berada di area bioskop
import * as THREE from 'three';

const $ = id => document.getElementById(id);
const W = 640, H = 360;

// CSS matrix3d yang menempelkan kotak W x H ke empat titik layar (kiri atas, searah jarum jam)
function quad([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den;
  return `matrix3d(${(x1 - x0 + g * x1) / W},${(y1 - y0 + g * y1) / W},0,${g / W},${(x3 - x0 + h * x3) / H},${(y3 - y0 + h * y3) / H},0,${h / H},0,0,1,0,${x0},${y0},0,1)`;
}

export function createTv(map, send, scene) {
  // Lubang tembus pandang di layar 3D; video berada di belakang kanvas
  const item = map.furniture.find(f => f.type === 'screen');
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(6.22, 3.5), new THREE.MeshBasicMaterial({ color: 0, opacity: 0, blending: THREE.NoBlending, fog: false }));
  hole.position.set(item.x, 3, item.z + .22);
  hole.visible = false;
  scene.add(hole);
  const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => new THREE.Vector3(item.x + a * 3.11, 3 + b * 1.75, item.z + .22));
  const point = new THREE.Vector3();
  const zone = map.areas.find(a => a.id === 'cinema');
  let player, ready = false, state = null, got = 0, inside = false, timer = 0, userMuted = false;
  // Suara hanya terdengar di dalam area bioskop
  const volume = () => { if (ready) player[inside && !userMuted ? 'unMute' : 'mute'](); };
  const finish = () => send({ t: 'video', action: 'ended', id: state.id });

  const expected = () => state.pos + (state.playing ? (Date.now() - got) / 1000 : 0);
  function sync(force) {
    if (!ready) return;
    if (!state?.id) return player.stopVideo();
    if (player.getVideoData().video_id !== state.id) {
      player[state.playing ? 'loadVideoById' : 'cueVideoById'](state.id, expected());
      return;
    }
    const length = player.getDuration();
    if (length > 0 && expected() >= length - 1) return finish();
    if (player.getPlayerState() === 0 && !force) return finish();
    if (force || Math.abs(player.getCurrentTime() - expected()) > 2.5) player.seekTo(expected(), true);
    if (state.playing) { if (player.getPlayerState() !== 1) player.playVideo(); } else player.pauseVideo();
  }
  function init() {
    if (player) return;
    player = {};
    window.onYouTubeIframeAPIReady = () => {
      player = new YT.Player('yt', {
        width: '100%', height: '100%', playerVars: { playsinline: 1 },
        events: { onReady: () => { ready = true; volume(); sync(true); },
          onStateChange: e => { if (e.data === 0 && state?.id) finish(); }, onError: () => $('tvinfo').textContent = 'Video ini tidak bisa diputar di sini.' }
      });
    };
    document.head.append(Object.assign(document.createElement('script'), { src: 'https://www.youtube.com/iframe_api', onerror: () => $('tvinfo').textContent = 'YouTube tidak bisa dimuat. Cek internet.' }));
  }

  $('tvform').addEventListener('submit', e => {
    e.preventDefault();
    const id = $('url').value.match(/(?:youtu\.be\/|v=|shorts\/|live\/|embed\/)([\w-]{11})/)?.[1];
    if (!id) return $('tvinfo').textContent = 'Tempel link video YouTube.';
    send({ t: 'video', action: 'load', id });
    $('url').value = '';
    $('url').blur();
  });
  for (const b of $('tv').querySelectorAll('[data-a]'))
    b.addEventListener('click', () => {
      if (b.dataset.a === 'play' && ready) player.playVideo();
      send({ t: 'video', action: b.dataset.a });
      b.blur();
    });
  $('mute').addEventListener('click', () => {
    if (!ready) return;
    userMuted = !userMuted;
    volume();
    $('mute').textContent = userMuted ? 'Nyalakan suara' : 'Bisukan';
    $('mute').blur();
  });

  return {
    receive(m) { state = m; got = Date.now(); $('tvinfo').textContent = m.id ? '' : 'Belum ada video.'; sync(true); },
    watching: () => inside,
    place(camera) {
      let seen = !!player && camera.position.z > item.z + .3;
      const points = corners.map(c => {
        point.copy(c).applyMatrix4(camera.matrixWorldInverse);
        if (point.z > -.2) seen = false;
        point.applyMatrix4(camera.projectionMatrix);
        return [(point.x + 1) / 2 * innerWidth, (1 - point.y) / 2 * innerHeight];
      });
      hole.visible = seen && !!state?.id;
      $('screen').style.visibility = hole.visible ? 'visible' : 'hidden';
      if (seen) $('screen').style.transform = quad(points);
    },
    update(pos, dt) {
      const now = !!pos && Math.abs(pos.x - zone.x) < zone.w / 2 && Math.abs(pos.z - zone.z) < zone.d / 2;
      if (now !== inside) {
        inside = now;
        $('tv').hidden = !now;
        if (now) { init(); sync(true); }
        volume();
      }
      timer += dt;
      if (timer > 3) { timer = 0; if (state?.playing) sync(false); }
    }
  };
}
