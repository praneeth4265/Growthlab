import * as THREE from 'three';
import * as K from './kit.js';
const { C, add, group, paint, gloss, metal, mat, glass, block, plinth, rnd } = K;
const PI = Math.PI;

const diyas = (s, R, n = 7, z = 0, y = 0) => { for (let i = 0; i < n; i++) { const a = (i / (n - 1)) * PI * 1.04 - 0.02 * PI; K.diya(s, [Math.cos(a) * R, y, z + Math.sin(a) * R * 0.72], 1); } };
const table = (s, c = '#e3d8c0') => block(s, c, 9, 1.3, 3.4, [0, 0.65, 0.2]);

export const SCENES = {
  // ── Neel Kesar Botanicals ──
  'beauty-scale': s => {
    K.room(s, '#0f5a42', '#0b4633');
    const t = K.stairs(s, C.celadon, { n: 3, w: 2.05, h: 0.62, d: 2.2, p: [-2.05, 0, -0.5] });
    K.bottle(s, { tint: '#ffb52e', liquid: '#f0850c', p: [t[0][0], t[0][1], 0.1], s: 0.62 });
    K.bottle(s, { tint: '#ffb52e', liquid: '#f0850c', p: [t[2][0], t[2][1], -0.2], s: 1.08 });
    add(s, new THREE.SphereGeometry(0.32, 64, 48), paint(C.bone), [t[1][0], t[1][1] + 0.32, 0.25]);
  },
  'beauty-festive': s => {
    K.room(s, C.vermilion, '#b3260f');
    K.flower(s, C.blush, { r: 3.3, p: [0, 2.7, -2.35], inner: '#f3cfc0' });
    plinth(s, '#a3210d', 2.5, 0.42);
    K.garland(s, 2.12, [0, 0.52, 0], 44);
    K.bottle(s, { tint: '#07563c', liquid: '#d98a10', cap: '#caa24a', p: [0, 0.42, 0], s: 1.45 });
    diyas(s, 1.62, 6, 0.1, 0.42);
    K.saffron(s, [0, 0.42, 0.7], 12, 0.9);
  },
  'beauty-profit-fix': s => {
    K.room(s, C.celadon, '#84ae9a');
    K.uTurn(s, C.vermilion, { p: [0.55, 0, -0.5], R: 1.15, run: 2.9, tube: 0.4 });
    K.carton(s, { p: [-0.95, 0.82, -0.35], r: [0, 0.25, 0], w: 1.75, h: 1.0, d: 1.3 });
    K.bottle(s, { tint: '#f4efe0', opaque: true, cap: C.bottle, p: [-0.35, 1.72, 0.0], r: [0.25, 0.3, 1.95], s: 0.82 });
    add(s, new THREE.CylinderGeometry(0.09, 0.05, 1.35, 32), glass('#f0a010', 2), [0.98, 0.72, 0.42], [0, 0, 0.05]);
    const pool = new THREE.SphereGeometry(1, 96, 48); add(s, pool, glass('#ee9a10', 1.2), [1.15, 0.0, 0.75], [0, 0, 0], [0.95, 0.07, 0.55]);
    for (const [x, z, r] of [[2.3, 1.1, 0.16], [0.1, 1.3, 0.12], [2.05, 0.4, 0.09]]) add(s, pool, glass('#ee9a10', 1.2), [x, 0, z], [0, 0, 0], [r, 0.05, r]);
  },
  // ── Dhanya Daily ──
  'nutra-launch': s => {
    K.room(s, '#0f5a42', '#0b4633');
    K.sun(s, C.vermilion, { r: 2.2, long: 1.9, p: [0, 1.15, -2.4] });
    plinth(s, C.bone, 1.9, 1.15);
    K.tub(s, { p: [0.15, 1.15, -0.1], r: [0, 0.18, 0], s: 1.18 });
    K.heap(s, '#efe0b8', 0.62, 0.42, [-1.25, 1.16, 0.75]);
    add(s, new THREE.CapsuleGeometry(0.045, 0.95, 8, 24), mat(C.wood, { roughness: 0.6 }), [-0.82, 1.52, 1.0], [0, 0.6, 1.15]);
    K.lentils(s, 60, () => [rnd(-1.5, 1.5), 1.18, rnd(0.75, 1.35)]);
  },
  'nutra-scale': s => {
    K.room(s, C.blush, '#d0907c');
    const t = K.stairs(s, C.haldi, { n: 3, w: 2.1, h: 0.68, d: 2.2, p: [-2.1, 0, -0.5] });
    const o = { body: C.bottle, lid: C.vermilion, band: C.bone };
    K.tub(s, { ...o, p: [t[0][0], t[0][1], 0], s: 0.6 }); K.tub(s, { ...o, p: [t[2][0], t[2][1], -0.3], s: 1.16 });
    add(s, new THREE.SphereGeometry(0.32, 64, 48), paint(C.bone), [t[1][0], t[1][1] + 0.32, 0.25]);
  },
  'nutra-festive': s => {
    K.room(s, C.haldi, '#d9940f');
    K.flower(s, C.vermilion, { r: 3.3, p: [0, 2.6, -2.35], inner: '#e8492c' });
    plinth(s, C.vermilion, 2.5, 0.42);
    K.garland(s, 2.12, [0, 0.52, 0], 44);
    K.tub(s, { body: C.bone, lid: C.bottle, band: C.vermilion, p: [0, 0.42, 0], s: 1.42 });
    diyas(s, 1.72, 6, 0.1, 0.42);
  },
  'nutra-profit-fix': s => {
    K.room(s, C.vermilion, '#bd2b14');
    K.uTurn(s, C.bone, { p: [0.55, 0, -0.5], R: 1.15, run: 2.9, tube: 0.4 });
    K.carton(s, { p: [-0.95, 0.82, -0.35], r: [0, 0.25, 0], w: 1.75, h: 1.0, d: 1.35 });
    K.tub(s, { body: C.bottle, band: C.haldi, open: true, p: [-0.3, 2.05, -0.05], r: [0.35, 0.2, 1.9], s: 0.72 });
    K.lidOf(s, C.haldi, [2.25, 0.02, 1.15], [0, 0, 0]);
    K.heap(s, '#f0e2bd', 1.15, 0.95, [1.2, 0.01, 0.75]);
    for (let i = 0; i < 260; i++) add(s, new THREE.SphereGeometry(rnd(0.012, 0.04), 8, 6), mat('#f0e2bd', { roughness: 1 }), [1.05 + rnd(-0.13, 0.13), rnd(0.8, 1.95), 0.55 + rnd(-0.13, 0.13)]);
  },

  // ── The ten cases: one object each ──
  'case-roas-that-lost-money': s => { // the coins are outweighed by what came back
    K.room(s, C.celadon, '#84ae9a');
    add(s, new THREE.CylinderGeometry(0.02, 0.85, 1.35, 4, 1), paint(C.bottle), [0, 0.68, 0], [0, PI / 4, 0]);
    const b = group(s, [0, 1.42, 0], [0, 0, 0.2]); block(b, C.vermilion, 6.4, 0.2, 1.3, [0, 0, 0]);
    K.carton(b, { p: [-2.15, 0.1, 0], w: 1.55, h: 1.2, d: 1.2, open: false }); K.carton(b, { p: [-2.0, 1.33, 0], w: 1.05, h: 0.8, d: 0.9, open: false, r: [0, 0.3, 0] });
    K.stack(b, 7, [2.2, 0.1, 0]); K.stack(b, 4, [2.75, 0.1, 0.25]);
  },
  'case-roas-fell-overnight': s => { // a plug out of its socket
    K.room(s, C.blush, '#d0907c');
    add(s, new THREE.CylinderGeometry(1.35, 1.35, 0.42, 96), gloss(C.bone), [1.55, 2.3, -1.2], [PI / 2, 0, -0.35 * 0]);
    for (const x of [-0.42, 0.42]) add(s, new THREE.CylinderGeometry(0.16, 0.16, 0.5, 32), mat('#0a0a0a', { roughness: 1 }), [1.55 + x, 2.3, -1.13], [PI / 2, 0, 0]);
    const g = group(s, [-1.35, 1.25, 0.6], [0.05, 2.35, 0.12]);
    add(g, K.turned([[0, -1.1], [0.2, -1.08], [0.26, -0.8], [0.5, -0.4], [0.72, 0.1], [0.74, 0.5], [0.7, 0.56], [0, 0.56]]), gloss(C.vermilion), [0, 0, 0], [PI / 2, 0, 0]);
    for (const x of [-0.32, 0.32]) add(g, new THREE.CapsuleGeometry(0.11, 0.62, 12, 32), metal(C.brass, 0.18), [x, 0, 0.9], [PI / 2, 0, 0]);
    const w = new THREE.CatmullRomCurve3([[-0.6, 1.15, -0.15], [-0.2, 0.7, -0.9], [0.4, 0.14, -0.6], [1.3, 0.13, 0.9], [2.6, 0.13, 1.3], [5, 0.13, 0.7]].map(a => new THREE.Vector3(...a)));
    add(s, new THREE.TubeGeometry(w, 200, 0.12, 24), gloss(C.vermilion));
  },
  'case-doubled-budget-cpa-exploded': s => { // a balloon too big, a cactus too close
    K.room(s, C.haldi, '#d9940f');
    add(s, new THREE.SphereGeometry(1.75, 128, 96), gloss(C.vermilion), [-0.55, 2.85, -0.3], [0, 0, 0.1], [1, 1.1, 1]);
    add(s, new THREE.ConeGeometry(0.17, 0.22, 32), gloss(C.vermilion), [-0.38, 0.88, -0.3]);
    add(s, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.38, 0.8, -0.3], [-0.3, 0.4, -0.1], [-0.6, 0.05, 0.5], [-1.6, 0.03, 1.0]].map(a => new THREE.Vector3(...a))), 80, 0.022, 8), paint(C.bone));
    add(s, K.turned([[0, 0], [0.5, 0], [0.62, 0.75], [0.66, 0.8], [0.6, 0.82], [0, 0.78]]), paint(C.bone), [2.0, 0, 0.2]);
    const body = new THREE.CapsuleGeometry(0.42, 1.1, 24, 64); add(s, body, paint(C.bottle), [2.0, 1.65, 0.2]);
    add(s, new THREE.CapsuleGeometry(0.2, 0.55, 16, 32), paint(C.bottle), [1.42, 1.95, 0.2]);
    add(s, new THREE.CapsuleGeometry(0.2, 0.4, 16, 32), paint(C.bottle), [2.6, 1.7, 0.2]);
    for (let i = 0; i < 150; i++) { const a = rnd(0, 6.28), y = rnd(1.0, 2.45); add(s, new THREE.ConeGeometry(0.012, 0.17, 6), paint(C.paper), [2 + Math.cos(a) * 0.46, y, 0.2 + Math.sin(a) * 0.46], [0, -a, -PI / 2]); }
  },
  'case-hero-creative-dying': s => { // a frame with a wilted flower
    K.room(s, C.bone, '#ddd0b4');
    for (const [w, h, x, y] of [[3.3, 0.3, 0, 4.15], [3.3, 0.3, 0, 0.55], [0.3, 3.9, -1.5, 2.35], [0.3, 3.9, 1.5, 2.35]]) block(s, metal('#c9963a', 0.3), w, h, 0.34, [x + 0.3, y, -1.7]);
    add(s, new THREE.PlaneGeometry(2.8, 3.4), paint(C.bottle), [0.3, 2.35, -1.75]);
    add(s, K.turned([[0, 0], [0.42, 0], [0.62, 0.45], [0.5, 1.0], [0.2, 1.35], [0.24, 1.55], [0.2, 1.52], [0, 1.0]]), gloss(C.vermilion), [-0.75, 0, 0.3]);
    const stem = new THREE.CatmullRomCurve3([[-0.75, 1.0, 0.3], [-0.72, 2.3, 0.3], [-0.2, 3.05, 0.35], [0.55, 2.75, 0.45], [0.72, 1.95, 0.5]].map(a => new THREE.Vector3(...a)));
    add(s, new THREE.TubeGeometry(stem, 120, 0.05, 16), paint('#5a6b2f'));
    const h = group(s, [0.74, 1.75, 0.52], [2.75, 0, 0.15]); const pet = new THREE.SphereGeometry(0.34, 24, 16);
    for (let i = 0; i < 11; i++) { const a = (i / 11) * PI * 2; add(h, pet, paint(i % 3 ? '#c98a1a' : '#a8691a'), [Math.cos(a) * 0.4, 0.02, Math.sin(a) * 0.4], [0.5, -a, 0.55], [1.25, 0.16, 0.5]); }
    add(h, new THREE.SphereGeometry(0.28, 32, 24), paint('#5d3414'), [0, 0.08, 0], [0, 0, 0], [1, 0.55, 1]);
    for (const [x, z, r] of [[0.9, 1.1, 0.5], [1.45, 0.75, 2.1], [0.35, 1.35, 3.9]]) add(s, pet, paint('#b9771a'), [x, 0.05, z], [0.05, r, 0.08], [1.25, 0.12, 0.5]);
  },
  'case-diwali-week': s => { // lamps everywhere, and the coins going up in smoke
    K.room(s, '#0f5a42', '#0b4633');
    K.flower(s, C.haldi, { r: 3.1, p: [0, 2.8, -2.35], inner: '#f3bd45' });
    plinth(s, C.vermilion, 2.4, 0.4); K.garland(s, 2.05, [0, 0.5, 0], 42);
    K.stack(s, 16, [-0.42, 0.4, 0]); K.stack(s, 10, [0.24, 0.4, 0.15]); K.stack(s, 5, [0.82, 0.4, 0.3]);
    diyas(s, 1.6, 7, 0.1, 0.4);
  },
  'case-clicks-cheap-sales-flat': s => { // a funnel nothing gets through
    K.room(s, C.blush, '#d0907c');
    add(s, K.lathe([[0.16, 0], [0.16, 1.0], [1.75, 2.35], [1.8, 2.35], [1.8, 2.44], [1.72, 2.44], [0.1, 1.06], [0.1, 0]], 160), gloss(C.bottle), [0, 1.35, -0.2]);
    for (const a of [0.5, 2.6, 4.7]) add(s, new THREE.CylinderGeometry(0.05, 0.05, 2.75, 24), metal(C.brass, 0.25), [Math.cos(a) * 1.05, 1.32, -0.2 + Math.sin(a) * 1.05], [Math.sin(a) * -0.16, 0, Math.cos(a) * 0.16]);
    const ball = new THREE.SphereGeometry(0.24, 32, 24);
    for (let i = 0; i < 74; i++) { const a = i * 2.399, R = Math.sqrt(i / 74) * 1.5; add(s, ball, gloss([C.vermilion, C.haldi, C.bone][i % 3]), [Math.cos(a) * R, 3.72 + (1 - R / 1.6) * 0.6 + rnd(-0.04, 0.04), -0.2 + Math.sin(a) * R]); }
    add(s, ball, gloss(C.haldi), [0.05, 0.24, 0.35]);
    add(s, K.turned([[0, 0], [0.9, 0], [1.1, 0.14], [1.06, 0.16], [0.85, 0.05], [0, 0.05]]), gloss(C.bone), [0, 0.01, 0.2]);
  },
  'case-cpm-jumped': s => { // the same small thing on a much taller stand
    K.room(s, C.celadon, '#84ae9a');
    const t = [0.7, 0.8, 0.75, 3.1, 3.2]; t.forEach((h, i) => { const x = -3 + i * 1.5; plinth(s, i < 3 ? C.bottle : C.vermilion, 0.62, h, [x, 0, -0.3]); add(s, new THREE.SphereGeometry(0.42, 64, 48), i < 3 ? paint(C.bone) : paint(C.bone), [x, h + 0.42, -0.3]); });
  },
  'case-tier-3-expansion-backfired': s => { // parcels sent far, all coming back
    K.room(s, C.haldi, '#d9940f');
    K.uTurn(s, C.bottle, { p: [1.1, 0, -0.7], R: 1.35, run: 3.6, tube: 0.36 });
    K.carton(s, { p: [-1.9, 0.72, -0.7], w: 1.2, h: 0.9, d: 1.0, open: false, r: [0, 0.15, 0] }); K.carton(s, { p: [-0.55, 0.72, -0.7], w: 0.95, h: 0.75, d: 0.9, open: false, r: [0, -0.1, 0] });
    K.carton(s, { p: [0.2, 3.42, -0.7], w: 0.95, h: 0.72, d: 0.85, open: false, r: [0, 0.2, 0] });
    K.carton(s, { p: [2.35, 0, 1.0], w: 1.3, h: 0.95, d: 1.1, open: false, r: [0, -0.5, 0] });
  },
  'case-stuck-in-learning-limited': s => { // a snail on the ramp
    K.room(s, C.bone, '#ddd0b4');
    const ramp = new THREE.Shape(); ramp.moveTo(-3, 0); ramp.lineTo(3.2, 0); ramp.lineTo(3.2, 2.6); ramp.closePath();
    add(s, new THREE.ExtrudeGeometry(ramp, { depth: 1.7, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3 }), paint(C.bottle), [0, 0.03, -1.1]);
    const g = group(s, [-0.7, 1.02, -0.2], [0, 0, 0.397]);
    add(g, new THREE.CapsuleGeometry(0.24, 1.75, 16, 48), gloss(C.haldi), [0.1, 0.2, 0], [0, 0, PI / 2], [0.85, 1, 1]);
    const sp = []; for (let i = 0; i <= 220; i++) { const a = (i / 220) * PI * 5.4, R = 0.1 + a * 0.051; sp.push(new THREE.Vector3(-0.2 + Math.cos(a - 1) * R, 1.18 + Math.sin(a - 1) * R, 0)); }
    const cv = new THREE.CatmullRomCurve3(sp); add(g, new THREE.TubeGeometry(cv, 500, 0.21, 32), gloss(C.vermilion));
    add(g, new THREE.SphereGeometry(0.21, 32, 24), gloss(C.vermilion), sp[220].toArray());
    add(g, new THREE.CapsuleGeometry(0.2, 0.5, 16, 32), gloss(C.haldi), [1.12, 0.48, 0], [0, 0, -0.35]);
    for (const z of [-0.12, 0.12]) { add(g, new THREE.CapsuleGeometry(0.035, 0.42, 8, 16), gloss(C.haldi), [1.32, 1.05, z], [z * 1.5, 0, -0.25]); add(g, new THREE.SphereGeometry(0.075, 24, 16), gloss(C.bottle), [1.39, 1.3, z * 1.6]); }
  },
  'case-discount-that-hurt-profit': s => { // scissors through the coin
    K.room(s, C.vermilion, '#bd2b14');
    const half = (from, p, r) => { const sh = new THREE.Shape(); sh.absarc(0, 0, 1.5, from, from + PI); sh.closePath(); const g = group(s, p, r); add(g, new THREE.ExtrudeGeometry(sh, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 6, curveSegments: 96 }), metal(C.gold, 0.26)); const ri = new THREE.Shape(); ri.absarc(0, 0, 1.24, from, from + PI); ri.closePath(); add(g, new THREE.ExtrudeGeometry(ri, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 4, curveSegments: 96 }), metal('#c98a25', 0.34), [0, 0, 0.26]); };
    half(0.2, [0.05, 2.5, -0.9], [0, -0.12, 0]); half(0.2 + PI, [-0.25, 1.95, -0.9], [0, 0.1, -0.06]);
    const blade = new THREE.Shape(); blade.moveTo(0, -0.2); blade.lineTo(2.5, -0.02); blade.lineTo(2.5, 0.03); blade.lineTo(0, 0.24); blade.closePath();
    const sc = group(s, [2.25, 2.25, -0.25], [0, 0.12, PI + 0.2]);
    for (const m of [1, -1]) { const a = group(sc, [0, 0, m * 0.06], [0, 0, m * 0.2]); add(a, new THREE.ExtrudeGeometry(blade, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3 }), metal('#d5d9d6', 0.14)); add(a, new THREE.TorusGeometry(0.42, 0.13, 24, 64), gloss(C.bottle), [-0.85, -m * 0.12, 0.03], [0, 0, 0], [1.25, 1, 1]); }
    add(sc, new THREE.CylinderGeometry(0.1, 0.1, 0.3, 32), metal(C.brass, 0.2), [0, 0, 0.03], [PI / 2, 0, 0]);
    K.coin(s, [-1.9, 0.02, 1.0]); K.coin(s, [1.3, 0.02, 1.3], [0.0, 1, 0]); K.coin(s, [-1.35, 0.1, 1.1], [0.25, 0, 0.2]);
  },
};

/** The hero wall: painted plaster with window light and leaf shadows across it. */
export function heroWall(s) {
  const g = new THREE.PlaneGeometry(26, 15, 520, 300), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.018 * Math.sin(x * 1.7 + Math.sin(y * 1.1) * 2) + 0.014 * Math.sin(y * 2.9 + Math.cos(x * 0.8) * 2.4) + 0.006 * Math.sin(x * 9 + y * 7) + rnd(-0.0018, 0.0018)); }
  g.computeVertexNormals();
  add(s, g, mat('#b9240e', { roughness: 0.86 }), [0, 1.6, -2.6]);
}

/** Kabu, the courier pigeon. `mood` changes the eyes, the wings and the tilt of the head. */
function kabu(s, { p = [0, 0, 0], r = [0, 0, 0], mood = 'hello', scale = 1 } = {}) {
  const g = group(s, p, r, scale);
  const feather = mat('#8fb3a6', { roughness: 0.75 }), dark = mat(C.bottle, { roughness: 0.6 }), white = mat(C.paper, { roughness: 0.6 });
  const ball = new THREE.SphereGeometry(1, 96, 64);
  add(g, ball, feather, [0, 1.35, 0], [0.12, 0, 0], [1.02, 1.18, 0.98]);
  add(g, ball, white, [0, 1.22, 0.28], [0.12, 0, 0], [0.8, 0.95, 0.78]);
  const h = group(g, [0, 2.75, 0.18], [mood === 'asleep' ? 0.32 : -0.04, mood === 'worried' ? 0.3 : -0.16, mood === 'hello' ? 0.14 : mood === 'asleep' ? 0.22 : 0]);
  add(g, K.turned([[0.72, 0], [0.6, 0.3], [0.52, 0.6], [0.5, 0.75]]), mat('#2f8a6b', { roughness: 0.25, metalness: 0.35 }), [0, 1.95, 0.08], [0.1, 0, 0]); // the shiny neck pigeons have
  add(h, ball, feather, [0, 0, 0], [0, 0, 0], [0.66, 0.63, 0.64]);
  add(h, new THREE.ConeGeometry(0.14, 0.42, 32), gloss(C.haldi), [0, -0.1, 0.76], [PI / 2 + 0.12, 0, 0], [1.1, 1, 0.8]);
  add(h, ball, white, [0, 0.04, 0.63], [0.4, 0, 0], [0.15, 0.08, 0.1]);
  for (const x of [-1, 1]) {
    if (mood === 'asleep' || mood === 'party') {
      const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.15, 0, 0), new THREE.Vector3(0, mood === 'party' ? 0.19 : -0.17, 0.05), new THREE.Vector3(0.15, 0, 0));
      add(h, new THREE.TubeGeometry(c, 24, 0.032, 12), mat('#0a1f18', { roughness: 0.3 }), [x * 0.29, 0.1, 0.6], [-0.1, x * 0.42, 0]);
    } else {
      add(h, ball, gloss('#ffffff'), [x * 0.29, 0.12, 0.5], [0, x * 0.4, 0], [0.19, 0.21, 0.1]);
      add(h, ball, gloss('#0a1f18'), [x * (mood === 'worried' ? 0.24 : 0.3), mood === 'worried' ? 0.08 : 0.13, 0.575], [0, x * 0.4, 0], [0.1, 0.115, 0.06]);
      add(h, ball, mat('#ffffff', { roughness: 0.1 }), [x * 0.3 + 0.03, 0.18, 0.635], [0, 0, 0], 0.028);
      if (mood === 'worried') add(h, new THREE.CapsuleGeometry(0.03, 0.2, 8, 16), dark, [x * 0.29, 0.4, 0.5], [0, 0, x * -1.15]);
    }
  }
  // A courier's cap
  add(h, K.turned([[0, 0], [0.54, 0], [0.52, 0.12], [0.36, 0.3], [0, 0.34]]), gloss(C.vermilion), [0, 0.42, -0.06], [-0.16, 0, 0]);
  add(h, ball, gloss(C.vermilion), [0, 0.45, 0.42], [0.22, 0, 0], [0.4, 0.05, 0.3]);
  const up = mood === 'party' ? 1 : 0;
  for (const x of [-1, 1]) {
    const lifted = up || (mood === 'hello' && x > 0);
    const w = group(g, [x * 0.92, 1.85, -0.02], lifted ? [0, 0, x * 2.35] : [0.1, 0, x * 0.14]);
    add(w, ball, feather, [x * 0.02, -0.62, 0], [0, 0, 0], [0.2, 0.85, 0.52]);
    add(w, ball, dark, [x * 0.09, -0.92, -0.08], [0, 0, 0], [0.16, 0.52, 0.4]);
  }
  for (const a of [-0.3, 0, 0.3]) add(g, ball, dark, [Math.sin(a) * 0.35, 0.72, -1.05], [0.85, a, 0], [0.22, 0.08, 0.62]);
  for (const x of [-0.36, 0.36]) {
    add(g, new THREE.CylinderGeometry(0.06, 0.06, 0.4, 16), gloss(C.haldi), [x, 0.2, 0.12]);
    for (const a of [-0.45, 0, 0.45]) add(g, new THREE.CapsuleGeometry(0.055, 0.26, 8, 16), gloss(C.haldi), [x + Math.sin(a) * 0.17, 0.055, 0.12 + Math.cos(a) * 0.2], [PI / 2, 0, -a]);
  }
  // Satchel and strap
  add(g, new THREE.TorusGeometry(1.12, 0.055, 16, 128), gloss('#a8641f'), [0, 1.42, 0.02], [0.12, 0, 0.72], [0.98, 1.12, 0.94]);
  const bag = group(g, [-0.98, 0.98, 0.42], [0, -0.75, 0.08]);
  add(bag, new THREE.BoxGeometry(0.01, 0.01, 0.01), dark); block(bag, gloss('#b5702a'), 0.82, 0.62, 0.32, [0, 0, 0]); block(bag, gloss('#9a5a1c'), 0.86, 0.34, 0.36, [0, 0.17, 0.01]);
  add(bag, new THREE.CylinderGeometry(0.06, 0.06, 0.04, 24), metal(C.gold, 0.2), [0, 0.03, 0.2], [PI / 2, 0, 0]);
  return g;
}

Object.assign(SCENES, {
  'kabu-hello': s => { K.room(s, C.haldi, '#d9940f'); kabu(s, { p: [-0.35, 0, 0], r: [0, 0.18, 0], scale: 1.12 }); K.carton(s, { p: [2.3, 0, 0.3], w: 1.2, h: 0.9, d: 1.1, open: false, r: [0, -0.35, 0] }); },
  'kabu-party': s => {
    K.room(s, '#0f5a42', '#0b4633'); K.flower(s, C.haldi, { r: 3.1, p: [0, 2.8, -2.35], inner: '#f3bd45' }); plinth(s, C.vermilion, 2.2, 0.42);
    kabu(s, { p: [0, 0.42, 0], mood: 'party', scale: 1.05 });
    for (let i = 0; i < 90; i++) add(s, new THREE.CylinderGeometry(0.075, 0.075, 0.012, 20), paint([C.vermilion, C.haldi, C.bone, C.blush][i % 4]), [rnd(-3.4, 3.4), rnd(0.5, 5.4), rnd(-1.6, 2.2)], [rnd(0, 6), rnd(0, 6), 0]);
  },
  'kabu-worried': s => { K.room(s, C.blush, '#d0907c'); kabu(s, { p: [-0.75, 0, 0], r: [0, 0.35, 0], mood: 'worried', scale: 1.08 }); K.carton(s, { p: [1.9, 0, 0.4], w: 1.5, h: 1.0, d: 1.2, r: [0, -0.3, 0] }); K.coin(s, [0.9, 0.02, 1.5], [0, 0, 0], 1.2); K.coin(s, [2.4, 0.02, 1.7], [0, 0, 0], 1.2); },
  'kabu-asleep': s => { K.room(s, C.celadon, '#84ae9a'); kabu(s, { p: [0, 0.62, 0], r: [0, -0.15, 0], mood: 'asleep', scale: 1.05 }); K.carton(s, { p: [0, 0, 0], w: 2.6, h: 0.62, d: 1.9, open: false }); },
  batch: s => { // one trainer, a class in rows, each at a different point
    K.room(s, C.blush, '#d0907c');
    const ball = new THREE.SphereGeometry(0.3, 48, 32);
    for (let k = 0; k < 4; k++) { block(s, C.bottle, 7.2, 0.5 * (k + 1), 0.95, [0, 0.25 * (k + 1), 0.9 - k * 0.95]); for (let i = 0; i < 8; i++) add(s, ball, gloss([C.haldi, C.bone, C.vermilion, C.celadon][(i * 3 + k * 5) % 4]), [-3.05 + i * 0.87, 0.5 * (k + 1) + 0.3, 0.9 - k * 0.95]); }
    add(s, new THREE.SphereGeometry(0.62, 64, 48), gloss(C.vermilion), [0, 0.62, 2.7]);
  },
});
