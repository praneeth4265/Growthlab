import * as THREE from 'three';
import * as K from './kit.js';

/** Blocks the sun with a window frame and a palm frond, so their shadows fall across the wall. */
export function gobo(scene, sun) {
  sun.intensity = 5.6; sun.position.set(-7.5, 7.5, 9); sun.target.position.set(0, 1.6, -2.6);
  const g = new THREE.Group(); g.position.set(-7.5, 5.9, 11.6).normalize().multiplyScalar(25).add(new THREE.Vector3(0, 1.6, -2.6)); g.lookAt(0, 1.6, -2.6); scene.add(g);
  const m = K.paint('#6b2417');
  const bar = (x, y, w, h) => K.add(g, new THREE.BoxGeometry(w, h, 0.05), m, [x, y, 0]);
  bar(0, 9, 40, 8.6); bar(0, -9.2, 40, 8.8); bar(-12, 0, 14.5, 20); bar(12.6, 0, 14.5, 20);
  for (const x of [-1.6, 1.9]) bar(x, 0, 0.32, 12); bar(0, 0.6, 14, 0.26);
  const leaf = new THREE.Shape(); leaf.moveTo(0, 0); leaf.quadraticCurveTo(0.9, 0.2, 2.3, 0); leaf.quadraticCurveTo(0.9, -0.16, 0, 0);
  const f = new THREE.Group(); f.position.set(3.6, -3.4, -0.6); f.rotation.z = 2.35; g.add(f);
  for (let i = 0; i < 17; i++) for (const s of [1, -1]) K.add(f, new THREE.ShapeGeometry(leaf), new THREE.MeshPhysicalMaterial({ color: '#1c3a22', side: THREE.DoubleSide }), [i * 0.3, 0, 0], [0, 0, s * (1.05 - i * 0.045)], 0.55 + Math.sin((i / 16) * Math.PI) * 0.75);
  K.add(f, new THREE.BoxGeometry(5.6, 0.07, 0.03), m, [2.6, 0, 0]);
}
