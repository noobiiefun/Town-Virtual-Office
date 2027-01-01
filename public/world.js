import * as THREE from 'three';

export function box(parent, w, h, d, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y + h / 2, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Tiap perabot: [lebar, tinggi, tebal, warna, x, y, z]
const FURNITURE = {
  sofa: [[3, .6, 1.2, 0xd9603b, 0, 0, 0], [3, 1, .3, 0xb84a2a, 0, .4, -.55], [.3, .5, 1.2, 0xb84a2a, -1.5, .5, 0], [.3, .5, 1.2, 0xb84a2a, 1.5, .5, 0]],
  table: [[1.6, .1, 1, 0x8a5a36, 0, .55, 0], [.3, .55, .3, 0x5c3b23, 0, 0, 0]],
  screen: [[8, 4, .3, '#222222', 0, 1, 0], [7.4, 3.5, .05, '#15151c', 0, 1.25, .18], [.3, 1, .3, '#222222', -3, 0, 0], [.3, 1, .3, '#222222', 3, 0, 0]],
  desk: [[2.4, .12, 1.2, 0xc99a62, 0, .9, 0], [.15, .9, 1, 0x5c3b23, -1, 0, 0], [.15, .9, 1, 0x5c3b23, 1, 0, 0], [.9, .6, .08, 0x23342b, 0, 1.1, -.3]]
};

export function buildWorld(scene, map) {
  const colliders = []; // { x, z, w, d }
  box(scene, map.size, 1, map.size, 0x7fb85a, 0, -1, 0);
  const f = map.floor;
  box(scene, f.w, .04, f.d, 0xe8d6b0, f.x, 0, f.z);

  for (const a of map.areas || []) box(scene, a.w, .04, a.d, a.color, a.x, 0, a.z);

  for (const [x, z, w, d] of map.walls) {
    box(scene, w, 2.4, d, 0xf4efe2, x, 0, z);
    colliders.push({ x, z, w, d });
  }

  for (const item of map.furniture) {
    const parts = FURNITURE[item.type];
    if (!parts) continue;
    const group = new THREE.Group();
    for (const p of parts) box(group, ...p);
    group.position.set(item.x, 0, item.z);
    group.rotation.y = THREE.MathUtils.degToRad(item.rot || 0);
    scene.add(group);
    const size = new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());
    colliders.push({ x: item.x, z: item.z, w: size.x, d: size.z });
  }

  if (map.pond) colliders.push({ x: map.pond.x, z: map.pond.z, w: map.pond.r * 1.6, d: map.pond.r * 1.6 });
  if (map.tank) colliders.push({ x: map.tank.x, z: map.tank.z, w: 5, d: 1.6 });

  // Pohon memakai instancing agar ringan
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.3, .4, 2, 6), new THREE.MeshLambertMaterial({ color: 0x7a5232 }), map.trees);
  const leaf = new THREE.InstancedMesh(new THREE.ConeGeometry(1.8, 4, 7), new THREE.MeshLambertMaterial({ color: 0x2f7d4f }), map.trees);
  const m = new THREE.Matrix4();
  for (let i = 0; i < map.trees; i++) {
    const angle = i * 2.399, r = 30 + (i * 37) % (map.size / 2 - 33);
    const x = Math.cos(angle) * r, z = Math.sin(angle) * r;
    trunk.setMatrixAt(i, m.makeTranslation(x, 1, z));
    leaf.setMatrixAt(i, m.makeTranslation(x, 4, z));
    colliders.push({ x, z, w: .8, d: .8 });
  }
  scene.add(trunk, leaf);
  return colliders;
}
