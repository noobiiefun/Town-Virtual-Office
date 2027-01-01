import * as THREE from 'three';
import { box } from './world.js';

export function createPlayer(shirt = 0x2d6cdf) {
  const body = new THREE.Group();
  const legs = [-.22, .22].map(x => {
    const pivot = new THREE.Group();
    pivot.position.set(x, .8, 0);
    box(pivot, .32, .8, .36, 0x33405c, 0, -.8, 0);
    body.add(pivot);
    return pivot;
  });
  box(body, .9, .9, .5, shirt, 0, .8);
  box(body, .7, .7, .7, 0xf1c27d, 0, 1.72);
  box(body, .74, .2, .74, 0x3a2a1c, 0, 2.3);
  box(body, .1, .1, .05, 0x222222, -.16, 2.05, .36);
  box(body, .1, .1, .05, 0x222222, .16, 2.05, .36);
  return { body, legs };
}
