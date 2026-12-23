// Props for the site's still lifes. Units are roughly decimetres; the floor is y = 0 and the wall is z = -2.6.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const C = {
  vermilion: '#d8321a', deepVermilion: '#8f1a0c', bottle: '#0c4633', deepBottle: '#062a1f', bone: '#ece4d0', paper: '#f6f1e4',
  haldi: '#eba91c', celadon: '#8fb9a5', blush: '#dd9e8b', kraft: '#b5824c', gold: '#e2a83a', brass: '#c98f35', saffron: '#c33210', wood: '#9a6a3c',
};
let seed = 7;
export const reseed = n => { seed = n * 7919 + 17; };
export const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + ((seed % 100000) / 100000) * (b - a); };

const cache = new Map();
export function mat(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (!cache.has(key)) cache.set(key, new THREE.MeshPhysicalMaterial({ color, roughness: 0.62, metalness: 0, ...o }));
  return cache.get(key);
}
export const paint = c => mat(c, { roughness: 0.7 });
/** Wall paint: a little uneven, as rollers leave it. */
const plaster = new Map();
function wallPaint(c) {
  if (!plaster.has(c)) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 1024;
    const g = cv.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 260; i++) { const x = rnd(0, 1024), y = rnd(0, 1024), r = rnd(60, 260), l = rnd() > 0.5 ? '255,255,255' : '0,0,0', q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${l},${rnd(0.01, 0.035)})`); q.addColorStop(1, `rgba(${l},0)`); g.fillStyle = q; g.fillRect(0, 0, 1024, 1024); }
    for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${rnd(0, 0.05)})` : `rgba(0,0,0,${rnd(0, 0.06)})`; g.fillRect(rnd(0, 1024), rnd(0, 1024), rnd(1, 3), rnd(1, 3)); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 5);
    plaster.set(c, new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.82 }));
  }
  return plaster.get(c);
}
export const gloss = c => mat(c, { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 });
export const metal = (c = C.gold, r = 0.22) => mat(c, { roughness: r, metalness: 1 });
export const glass = (c, density = 1.4) => mat(c === undefined ? '#ffffff' : '#ffffff', { roughness: 0.03, transmission: 1, ior: 1.5, thickness: 1, attenuationColor: new THREE.Color(c ?? '#ffffff'), attenuationDistance: 1 / density });

export function add(parent, geometry, material, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...p); m.rotation.set(...r); Array.isArray(s) ? m.scale.set(...s) : m.scale.setScalar(s);
  parent.add(m);
  return m;
}
export const group = (parent, p = [0, 0, 0], r = [0, 0, 0], s = 1) => { const g = new THREE.Group(); g.position.set(...p); g.rotation.set(...r); g.scale.setScalar(s); parent.add(g); return g; };
export const block = (parent, c, w, h, d, p, r) => add(parent, new RoundedBoxGeometry(w, h, d, 4, 0.03), typeof c === 'string' ? paint(c) : c, p, r);
export const lathe = (pts, seg = 96) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
export const cyl = (r1, r2, h, seg = 96) => new THREE.CylinderGeometry(r1, r2, h, seg);

/** Smooth profile through a few points, for turned shapes. */
export function turned(pts, seg = 96, steps = 60) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'catmullrom', 0.25);
  return new THREE.LatheGeometry(curve.getPoints(steps).map(v => new THREE.Vector2(Math.max(v.x, 0.0001), v.y)), seg);
}

export function room(scene, wall, floor = wall) {
  add(scene, new THREE.PlaneGeometry(60, 40), wallPaint(wall), [0, 10, -2.6]);
  add(scene, new THREE.PlaneGeometry(60, 60), wallPaint(floor), [0, 0, 10], [-Math.PI / 2, 0, 0]);
}

export function plinth(parent, c, r, h, p = [0, 0, 0]) {
  const b = 0.05;
  return add(parent, lathe([[0, 0], [r - b, 0], [r, b], [r, h - b], [r - b * 0.3, h - b * 0.3], [r - b, h], [0, h]], 160), paint(c), p);
}

/** Cut card with real thickness. */
export function card(shape, depth = 0.09) {
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 48 });
}
const poly = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };

/** Half a sun in layered card, coming up behind whatever stands in front. */
export function sun(scene, c, { r = 2.1, long = 1.6, rays = 13, p = [0, 0, -2.45], disc = c } = {}) {
  const g = group(scene, p);
  for (let i = 0; i < rays; i++) {
    const a = (i / (rays - 1)) * Math.PI - Math.PI / 2;
    const l = long * (i % 2 ? 0.72 : 1);
    const w = (Math.PI * r) / rays / 2.15;
    add(g, card(poly([[-w * 0.55, r * 0.8], [-w, r + l * 0.52], [0, r + l], [w, r + l * 0.52], [w * 0.55, r * 0.8]]), 0.08), paint(c), [0, 0, i % 2 ? 0.05 : 0.2], [i % 2 ? 0.03 : 0.06, 0, -a]);
  }
  const s = new THREE.Shape(); s.absarc(0, 0, r, 0, Math.PI); s.closePath();
  add(g, card(s, 0.14), paint(disc), [0, 0, 0.34]);
  return g;
}

/** A layered card flower, ring by ring. */
export function flower(scene, c, { r = 3, p = [0, 2.6, -2.4], rings = 4, inner = c } = {}) {
  const g = group(scene, p);
  for (let k = 0; k < rings; k++) {
    const R = r * (1 - k * 0.2);
    const n = 18 - k * 2;
    const w = (Math.PI * R) / n * 0.92;
    const s = new THREE.Shape();
    s.moveTo(0, R * 0.25); s.bezierCurveTo(w * 0.9, R * 0.5, w * 1.05, R * 0.78, 0, R); s.bezierCurveTo(-w * 1.05, R * 0.78, -w * 0.9, R * 0.5, 0, R * 0.25);
    for (let i = 0; i < n; i++) add(g, card(s, 0.05), paint(k % 2 ? inner : c), [0, 0, k * 0.16], [0.09 + k * 0.03, 0, ((i + (k % 2) / 2) / n) * Math.PI * 2]);
  }
  add(g, new THREE.SphereGeometry(r * 0.17, 64, 32), paint(inner), [0, 0, rings * 0.16 - 0.05], [0, 0, 0], [1, 1, 0.45]);
  return g;
}

export function stairs(scene, c, { n = 4, w = 1.7, h = 0.72, d = 1.7, p = [-3.4, 0, -0.6] } = {}) {
  const tops = [];
  for (let i = 0; i < n; i++) {
    block(scene, c, w, h * (i + 1), d, [p[0] + i * w, (h * (i + 1)) / 2, p[2]]);
    tops.push([p[0] + i * w, h * (i + 1), p[2]]);
  }
  return tops;
}

/** Dropper bottle, about 2.6 high at scale 1. */
export function bottle(parent, { tint = '#0b6b47', liquid = '#e08a12', cap = C.vermilion, ring = C.gold, label, p, r, s, opaque } = {}) {
  const g = group(parent, p, r, s);
  const out = [[0, 0], [0.5, 0], [0.6, 0.03], [0.64, 0.12], [0.64, 1.22], [0.6, 1.36], [0.44, 1.48], [0.27, 1.54], [0.25, 1.6], [0.25, 1.72]];
  if (opaque) add(g, turned(out, 128, 120), mat(tint, { roughness: 0.28, clearcoat: 0.6 }));
  else {
    const wall = 0.055;
    const inn = [[0.19, 1.72], [0.19, 1.58], [0.38, 1.42], [0.56, 1.3], [0.585, 1.2], [0.585, 0.16], [0.54, 0.11], [0, 0.11]];
    add(g, lathe([...out, ...inn], 160), glass(tint, 2.6));
    add(g, lathe([[0, 0.12], [0.53, 0.12], [0.58, 0.17], [0.58, 0.98], [0, 0.98]], 128), glass(liquid, 0.75));
    add(g, cyl(0.045, 0.03, 1.2, 24), glass('#ffffff', 0.2), [0, 1.0, 0]);
    void wall;
  }
  add(g, lathe([[0, 1.68], [0.31, 1.68], [0.33, 1.7], [0.33, 2.02], [0.31, 2.05], [0, 2.05]], 96), metal(ring, 0.2));
  add(g, turned([[0.2, 2.04], [0.2, 2.2], [0.225, 2.42], [0.18, 2.62], [0.06, 2.7], [0, 2.71]], 64), mat(cap, { roughness: 0.45 }));
  if (label) add(g, new THREE.CylinderGeometry(0.647, 0.647, 0.62, 128, 1, true, -1.25, 2.5), paint(label), [0, 0.68, 0]);
  return g;
}

/** Protein tub, about 2.3 high at scale 1. */
export function tub(parent, { body = C.haldi, lid = C.bone, band = C.bottle, p, r, s, open } = {}) {
  const g = group(parent, p, r, s);
  add(g, lathe([[0, 0], [0.76, 0], [0.84, 0.05], [0.86, 0.14], [0.86, 1.6], [0.82, 1.72], [0.7, 1.8], [0.7, 1.86], [0.62, 1.86], ...(open ? [[0.62, 1.7], [0.76, 1.6], [0.78, 0.12], [0, 0.1]] : [[0, 1.86]])], 160), mat(body, { roughness: 0.42 }));
  add(g, new THREE.CylinderGeometry(0.866, 0.866, 0.86, 160, 1, true), paint(band), [0, 0.88, 0]);
  leaf(g, body, [0, 0.9, 0.875], 0.62);
  if (!open) lidOf(g, lid, [0, 1.84, 0]);
  return g;
}
export function lidOf(parent, c, p, r) {
  const g = group(parent, p, r);
  add(g, lathe([[0, 0], [0.76, 0], [0.76, 0.36], [0.72, 0.41], [0, 0.41]], 128), mat(c, { roughness: 0.4 }));
  for (let i = 0; i < 44; i++) { const a = (i / 44) * Math.PI * 2; add(g, new RoundedBoxGeometry(0.05, 0.32, 0.05, 2, 0.02), mat(c, { roughness: 0.4 }), [Math.sin(a) * 0.765, 0.19, Math.cos(a) * 0.765], [0, a, 0]); }
  return g;
}
function leaf(parent, c, p, s) {
  const l = new THREE.Shape(); l.moveTo(0, 0); l.bezierCurveTo(0.16, 0.04, 0.24, 0.16, 0.22, 0.3); l.bezierCurveTo(0.06, 0.28, 0, 0.16, 0, 0);
  const g = group(parent, p, [0, 0, 0], s);
  const flat = new THREE.ExtrudeGeometry(l, { depth: 0.02, bevelEnabled: false });
  for (let i = 0; i < 3; i++) for (const m of [1, -1]) add(g, flat, paint(c), [0, -0.42 + i * 0.26, m < 0 ? 0.02 : 0], [0, m < 0 ? Math.PI : 0, 0]);
  add(g, new RoundedBoxGeometry(0.04, 1, 0.02, 1, 0.005), paint(c), [0, -0.05, 0.01]);
}

function boardTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'); g.fillStyle = '#b98a55'; g.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 6) { g.fillStyle = `rgba(70,40,12,${rnd(0.02, 0.07)})`; g.fillRect(x, 0, 3, 512); }
  for (let i = 0; i < 2600; i++) { g.strokeStyle = rnd() > 0.5 ? `rgba(255,230,190,${rnd(0, 0.16)})` : `rgba(60,34,10,${rnd(0, 0.18)})`; g.beginPath(); const x = rnd(0, 512), y = rnd(0, 512), a = rnd(0, 6.3), l = rnd(3, 14); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
let board;
const cardboard = () => (board ??= new THREE.MeshPhysicalMaterial({ map: boardTexture(), roughness: 0.92 }));

/** An open carton: four walls, a base and four flaps. */
export function carton(parent, { w = 1.9, h = 1.2, d = 1.5, p, r, s, open = true, flaps = [2.3, 2.0, 2.5, 2.2] } = {}) {
  const g = group(parent, p, r, s), m = cardboard(), t = 0.045;
  const wall = (W, H, D, pos, rot) => add(g, new RoundedBoxGeometry(W, H, D, 2, 0.012), m, pos, rot);
  wall(w, t, d, [0, t / 2, 0]);
  wall(w, h, t, [0, h / 2, d / 2]); wall(w, h, t, [0, h / 2, -d / 2]); wall(t, h, d, [w / 2, h / 2, 0]); wall(t, h, d, [-w / 2, h / 2, 0]);
  if (open) {
    const f = d * 0.48;
    [[[0, h, d / 2], [flaps[0] - Math.PI / 2 + 0.2, 0, 0], w, 1], [[0, h, -d / 2], [-(flaps[1] - Math.PI / 2 + 0.2), 0, 0], w, -1]].forEach(([pos, rot, W]) => {
      const j = group(g, pos, rot); add(j, new RoundedBoxGeometry(W, f, t * 0.8, 2, 0.01), m, [0, f / 2, 0]);
    });
    [[[w / 2, h, 0], [0, 0, -(flaps[2] - Math.PI / 2)]], [[-w / 2, h, 0], [0, 0, flaps[3] - Math.PI / 2]]].forEach(([pos, rot]) => {
      const j = group(g, pos, rot); add(j, new RoundedBoxGeometry(t * 0.8, f, d, 2, 0.01), m, [0, f / 2, 0]);
    });
  } else {
    wall(w, t, d, [0, h, 0]);
    add(g, new RoundedBoxGeometry(0.26, 0.012, d + 0.02, 1, 0.004), mat('#d8b27a', { roughness: 0.35 }), [0, h + t / 2 + 0.004, 0]);
    add(g, new RoundedBoxGeometry(0.26, h * 0.34, 0.012, 1, 0.004), mat('#d8b27a', { roughness: 0.35 }), [0, h * 0.84, d / 2 + 0.026]);
  }
  return g;
}

/** A glossy tube that goes out, turns round and comes back as an arrow. */
export function uTurn(parent, c, { p, r, s, R = 1.25, run = 2.4, tube = 0.42 } = {}) {
  const g = group(parent, p, r, s);
  const pts = [new THREE.Vector3(-run, tube, 0), new THREE.Vector3(-run * 0.4, tube, 0), new THREE.Vector3(0.2, tube, 0)];
  for (let i = 0; i <= 14; i++) { const a = -Math.PI / 2 + (i / 14) * Math.PI; pts.push(new THREE.Vector3(0.4 + Math.cos(a) * R, tube + R + Math.sin(a) * R, 0)); }
  pts.push(new THREE.Vector3(-0.1, tube + R * 2, 0), new THREE.Vector3(-0.9, tube + R * 2, 0));
  add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 200, tube, 48), gloss(c));
  add(g, new THREE.SphereGeometry(tube, 48, 32), gloss(c), [-run, tube, 0]);
  const tri = new THREE.Shape(); tri.moveTo(0, 0.95); tri.lineTo(0, -0.95); tri.lineTo(-1.35, 0); tri.closePath();
  add(g, new THREE.ExtrudeGeometry(tri, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.2, bevelSegments: 12 }), gloss(c), [-0.85, tube + R * 2, -0.17]);
  return g;
}

export function coin(parent, p, r = [0, 0, 0], s = 1) {
  const g = group(parent, p, r, s);
  add(g, lathe([[0, 0.02], [0.22, 0.02], [0.235, 0.0], [0.28, 0.0], [0.295, 0.015], [0.295, 0.06], [0.28, 0.075], [0.235, 0.075], [0.22, 0.055], [0, 0.055]], 64), metal(C.gold, 0.24));
  return g;
}
export const stack = (parent, n, [x, y, z]) => { for (let i = 0; i < n; i++) coin(parent, [x + rnd(-0.025, 0.025), y + i * 0.077, z + rnd(-0.025, 0.025)], [0, rnd(0, 6), 0]); };

export function diya(parent, p, s = 1) {
  const g = group(parent, p, [0, rnd(0, 6), 0], s);
  add(g, turned([[0, 0], [0.12, 0], [0.13, 0.04], [0.07, 0.08], [0.2, 0.15], [0.34, 0.3], [0.35, 0.33], [0.32, 0.32], [0.2, 0.2], [0, 0.17]], 64), metal(C.brass, 0.26));
  add(g, lathe([[0, 0.27], [0.27, 0.27]], 48), mat('#c9841c', { roughness: 0.05 }));
  add(g, turned([[0, 0.3], [0.055, 0.36], [0.06, 0.44], [0.025, 0.58], [0, 0.68]], 32), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffa53a', emissiveIntensity: 26 }));
  const l = new THREE.PointLight('#ff9a3c', 2.2 * s, 0, 2); l.position.set(0, 0.62, 0); g.add(l);
  return g;
}

export function marigold(parent, p, c, s = 0.19) {
  const g = group(parent, p, [rnd(-0.4, 0.4), rnd(0, 6), rnd(-0.4, 0.4)], s);
  const petal = new THREE.SphereGeometry(0.3, 8, 6);
  for (let k = 0; k < 4; k++) { const n = 12 - k * 3; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + k; const R = 0.85 - k * 0.24; add(g, petal, paint(c), [Math.cos(a) * R, 0.25 + k * 0.2, Math.sin(a) * R], [0.5, -a, 0], [1, 0.42, 0.95]); } }
}
export function garland(parent, R, [x, y, z], n = 34, from = 0, to = Math.PI * 2) {
  for (let i = 0; i < n; i++) { const a = from + (i / n) * (to - from); marigold(parent, [x + Math.cos(a) * R, y, z + Math.sin(a) * R], i % 2 ? '#e8750c' : '#f0a714'); }
}

export function saffron(parent, [x, y, z], n = 14, spread = 1.4) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.3), l = rnd(0.18, 0.34), q = [x + rnd(-spread, spread), y + 0.012, z + rnd(-0.45, 0.5)];
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(l / 2, rnd(0.01, 0.06), rnd(-0.08, 0.08)), new THREE.Vector3(l, 0, 0));
    add(parent, new THREE.TubeGeometry(curve, 12, 0.011, 6), mat(C.saffron, { roughness: 0.5 }), q, [0, a, 0]);
  }
}
export function lentils(parent, n, place) { const g = new THREE.SphereGeometry(0.06, 16, 10); for (let i = 0; i < n; i++) { const p = place(i); add(parent, g, mat(rnd() > 0.5 ? '#7c8f3a' : '#a8a349', { roughness: 0.45 }), p, [rnd(-0.6, 0.6), rnd(0, 6), rnd(-0.6, 0.6)], [1, 0.45, 1]); } }

/** A soft heap of powder. */
export function heap(parent, c, R, H, p, r) {
  const ring = new THREE.PlaneGeometry(R * 2, R * 2, 150, 150);
  const pos = ring.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), d = Math.min(1, Math.hypot(x, y) / R);
    const n = Math.sin(x * 9 + 1.3) * Math.cos(y * 8.1) * 0.035 + Math.sin(x * 23 + y * 19) * 0.012 + rnd(-0.006, 0.006);
    // Outside the heap the sheet drops below the surface it stands on.
    pos.setZ(i, d >= 1 ? -0.03 : Math.max(0, H * (1 - d) ** 1.25 + n * (1 - d) * H * 2.2));
  }
  ring.computeVertexNormals();
  return add(parent, ring, mat(c, { roughness: 0.98 }), p, r ?? [-Math.PI / 2, 0, 0]);
}
