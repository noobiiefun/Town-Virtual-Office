import * as THREE from 'three';
import { buildWorld } from './world.js';
import { createPlayer } from './player.js';
import { createControls } from './controls.js';
import { createNet } from './net.js';
import { createTv } from './tv.js';
import { createPond } from './pond.js';
import { createSeats } from './seats.js';
import { createSky } from './sky.js';

const map = await (await fetch('/maps/office.json')).json();
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xaedcf0);
scene.fog = new THREE.Fog(0xaedcf0, 50, 130);
const camera = new THREE.PerspectiveCamera(60, 1, .1, 300);

const hemi = new THREE.HemisphereLight(0xffffff, 0x55704a, 2);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d0, 1.5);
sun.position.set(20, 40, 25);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40 });
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);

const colliders = buildWorld(scene, map);
const controls = createControls(renderer.domElement);

const resize = () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
};
addEventListener('resize', resize);
resize();

const limit = map.size / 2 - 1;
const blocked = (x, z) => Math.abs(x) > limit || Math.abs(z) > limit ||
  colliders.some(c => Math.abs(x - c.x) < c.w / 2 + .4 && Math.abs(z - c.z) < c.d / 2 + .4);

createSky(scene, hemi, sun, map.lamps || []);
let tv, net;
const lake = createPond(map, msg => net.send(msg), scene);
net = createNet(scene, camera, m => tv.receive(m), lake.handlers);
tv = createTv(map, net.send, scene);
const seats = createSeats(map);
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), .05);
  const yaw = controls.yaw, player = net.me();
  net.update(dt);
  tv.update(player?.body.position, dt);
  lake.update(player, dt);
  if (!player) {
    seats.update(null);
    camera.position.set(0, 18, 30);
    camera.lookAt(0, 0, -4);
    return renderer.render(scene, camera);
  }
  const p = player.body.position;
  const seat = seats.update(player, net.sitting());
  player.sitting = !!seat;
  const input = seat ? { x: 0, y: 0 } : controls.move();
  const dx = (input.x * Math.cos(yaw) + input.y * Math.sin(yaw)) * 7 * dt;
  const dz = (-input.x * Math.sin(yaw) + input.y * Math.cos(yaw)) * 7 * dt;
  if (!blocked(p.x + dx, p.z)) p.x += dx;
  if (!blocked(p.x, p.z + dz)) p.z += dz;

  if (dx || dz) player.body.rotation.y = Math.atan2(dx, dz);
  camera.position.set(p.x + Math.sin(yaw) * 12, 9, p.z + Math.cos(yaw) * 12);
  camera.lookAt(p.x, 1.5, p.z);
  // Duduk di bioskop: kamera menghadap layar
  const watching = seat && tv.watching();
  if (watching) {
    camera.position.set(21, 4, 1.5);
    camera.lookAt(21, 2.6, -9);
  }
  if (player) player.body.visible = !watching;
  document.body.classList.toggle('seated', !!seat);
  const fov = watching ? 42 : 60;
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
  tv.place(camera);
  renderer.render(scene, camera);
});
