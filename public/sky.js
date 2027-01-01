import * as THREE from 'three';
import { box } from './world.js';

// [langit, cahaya sekitar, matahari]
const MOODS = { pagi: ['#ffd9b0', 1.6, 1.2], siang: ['#aedcf0', 2, 1.5], sore: ['#f29a6b', 1.3, .9], malam: ['#101a38', .5, .15] };

export function createSky(scene, hemi, sun, lamps) {
  const lights = lamps.map(([x, z]) => {
    box(scene, .18, 3, .18, '#33405c', x, 0, z);
    const bulb = box(scene, .5, .5, .5, '#fff1b8', x, 3, z);
    const light = new THREE.PointLight('#ffd27a', 0, 22, 1.2);
    light.position.set(x, 3.4, z);
    scene.add(light);
    return { bulb, light };
  });
  const select = document.getElementById('mood');
  const apply = () => {
    const h = new Date().getHours();
    const mood = select.value || (h >= 5 && h < 10 ? 'pagi' : h >= 10 && h < 16 ? 'siang' : h >= 16 && h < 18 ? 'sore' : 'malam');
    const [sky, ambient, direct] = MOODS[mood];
    scene.background.set(sky);
    scene.fog.color.set(sky);
    hemi.intensity = ambient;
    sun.intensity = direct;
    for (const { bulb, light } of lights) {
      const on = mood === 'malam' || mood === 'sore';
      light.intensity = on ? 12 : 0;
      bulb.material.emissive.set(on ? '#ffc857' : '#000000');
    }
  };
  select.addEventListener('change', () => { apply(); select.blur(); });
  setInterval(apply, 60000);
  apply();
}
