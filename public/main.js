import * as THREE from 'three';
import { buildWorld } from './world.js';
import { createPlayer } from './player.js';
import { createControls } from './controls.js';

const map = await (await fetch('/maps/office.json')).json();
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xaedcf0);
scene.fog = new THREE.Fog(0xaedcf0, 50, 130);
const camera = new THREE.PerspectiveCamera(60, 1, .1, 300);

scene.add(new THREE.HemisphereLight(0xffffff, 0x55704a, 2));
const sun = new THREE.DirectionalLight(0xfff0d0, 1.5);
sun.position.set(20, 40, 25);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40 });
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);

const colliders = buildWorld(scene, map);
const player = createPlayer();
player.body.position.set(map.spawn[0], 0, map.spawn[1]);
scene.add(player.body);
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

const clock = new THREE.Clock();
let step = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), .05);
  const input = controls.move(), yaw = controls.yaw, p = player.body.position;
  const dx = (input.x * Math.cos(yaw) + input.y * Math.sin(yaw)) * 7 * dt;
  const dz = (-input.x * Math.sin(yaw) + input.y * Math.cos(yaw)) * 7 * dt;
  if (!blocked(p.x + dx, p.z)) p.x += dx;
  if (!blocked(p.x, p.z + dz)) p.z += dz;

  const walking = dx || dz;
  if (walking) { player.body.rotation.y = Math.atan2(dx, dz); step += dt * 10; }
  const swing = walking ? Math.sin(step) * .6 : 0;
  player.legs[0].rotation.x = swing;
  player.legs[1].rotation.x = -swing;

  camera.position.set(p.x + Math.sin(yaw) * 12, 9, p.z + Math.cos(yaw) * 12);
  camera.lookAt(p.x, 1.5, p.z);
  renderer.render(scene, camera);
});
