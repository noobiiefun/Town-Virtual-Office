import * as THREE from 'three';
import { box } from './world.js';

export function createPlayer(a) {
  const body = new THREE.Group();
  const legs = [-.22, .22].map(x => {
    const pivot = new THREE.Group();
    pivot.position.set(x, .8, 0);
    box(pivot, .32, .8, .36, a.pants, 0, -.8, 0);
    body.add(pivot);
    return pivot;
  });
  box(body, .9, .9, .5, a.shirt, 0, .8);
  const arms = [-.59, .59].map(x => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 1.65, 0);
    box(pivot, .26, .65, .3, a.shirt, 0, -.65, 0);
    box(pivot, .24, .2, .28, a.skin, 0, -.85, 0);
    body.add(pivot);
    return pivot;
  });
  const phone = box(arms[0], .18, .42, .1, '#111111', 0, -1.1, .14);
  phone.visible = false;
  box(body, .7, .7, .7, a.skin, 0, 1.72);
  box(body, .74, .2, .74, a.hair, 0, 2.3);
  if (a.cap) { box(body, .78, .18, .78, a.shirt, 0, 2.5); box(body, .6, .06, .35, a.shirt, 0, 2.5, .5); }
  box(body, .1, .1, .05, '#222222', -.16, 2.05, .36);
  box(body, .1, .1, .05, '#222222', .16, 2.05, .36);
  const rod = new THREE.Group();
  box(rod, .07, .07, 2.4, '#8a5a36', -.59, 1.5, 1.4);
  box(rod, .02, 1.5, .02, '#ffffff', -.59, 0, 2.6);
  rod.visible = false;
  body.add(rod);
  return { body, legs, arms, phone, rod };
}
