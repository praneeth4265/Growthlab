import * as THREE from 'three';
import { WebGPURenderer } from 'three/webgpu';
import { WebGPUPathTracer, OIDNDenoiser } from 'three-gpu-pathtracer/webgpu';
import { initUNetFromURL } from 'oidn-webgpu';
import * as K from './kit.js';
import { SCENES, heroWall } from './scenes.js';

const q = new URLSearchParams(location.search);
const log = t => { document.getElementById('log').textContent = t; window.status_ = t; };
// Timers slow down in a tab nobody is looking at; messages do not.
const wait = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });

const canvas = document.createElement('canvas'); document.body.prepend(canvas);
const renderer = new WebGPURenderer({ canvas, antialias: false });
renderer.toneMappingExposure = 0.76;
renderer.toneMapping = THREE.NeutralToneMapping;
await renderer.init();

function environment() {
  // A bright, soft studio: pale above, warm bounce below, a large window on the left.
  const w = 256, h = 128, d = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const up = 1 - y / h, win = Math.exp(-(((x / w - 0.62) / 0.07) ** 2) - ((up - 0.68) / 0.16) ** 2) * 9;
    const base = 0.35 + up * 0.5, i = ((h - 1 - y) * w + x) * 4;
    d[i] = base * 1.02 + win; d[i + 1] = base * 0.98 + win * 0.95; d[i + 2] = base * 0.92 + win * 0.86; d[i + 3] = 1;
  }
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.FloatType);
  t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}
const env = environment();

window.shoot = async (name, { size = 1200, height = size, samples = 400, save = true, prefix = '' } = {}) => {
  K.reseed(name.length * 31 + 5);
  const scene = new THREE.Scene();
  scene.environment = env; scene.background = new THREE.Color('#d9cdb6');
  const night = /festive|diwali/.test(name);
  scene.environmentIntensity = night ? 0.3 : 0.36;
  const sun = new THREE.DirectionalLight('#fff0d8', night ? 1.7 : 5.4);
  sun.position.set(-6.5, 6.2, 5.5); scene.add(sun, sun.target); sun.target.position.set(0, 1.2, -0.6);
  let camera;
  if (name === 'hero-wall') {
    heroWall(scene); camera = new THREE.PerspectiveCamera(30, size / height, 0.1, 100); camera.position.set(0, 1.6, 12); camera.lookAt(0, 1.6, 0);
    const { gobo } = await import('./gobo.js'); gobo(scene, sun);
  } else {
    SCENES[name](scene);
    camera = new THREE.PerspectiveCamera(27, size / height, 0.1, 100); camera.position.set(0.5, 3.3, 15.2); camera.lookAt(0, 2.25, -0.5);
  }
  renderer.setPixelRatio(1); renderer.setSize(size, height, false);
  const tracer = new WebGPUPathTracer(renderer);
  tracer.maxBounces = 9; tracer.maxSamples = samples; tracer.clampIndirect = 6; tracer.filterGlossyFactor = 0.3; tracer.dynamicLowRes = false; tracer.renderDelay = 0; tracer.fadeDuration = 0; tracer.minSamples = 1; tracer.adaptiveFrameBudget = false; tracer.frameBudget = 4000000;
  let failed = null;
  const dn = new OIDNDenoiser({ initUNetFromURL, auxWeightsUrl: '/node_modules/oidn-weights/rt_hdr_alb_nrm.tza' });
  dn.addEventListener('error', e => { failed = e.error; });
  tracer.setDenoiser(dn);
  log(`${name}: building`);
  await tracer.setScene(scene, camera);
  const t0 = performance.now();
  while (!tracer.complete && !failed && performance.now() - t0 < 600000) { tracer.renderSample(); await wait(0); if (Math.random() < 0.05) log(`${name}: ${Math.round((performance.now() - t0) / 1000)}s`); }
  tracer.renderSample();
  const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
  if (save) await fetch(`/save?name=${prefix}${name}`, { method: 'POST', body: blob });
  log(`${name}: done in ${Math.round((performance.now() - t0) / 1000)}s${failed ? `, denoiser failed: ${failed.message}` : ''}`);
  return window.status_;
};
window.names = Object.keys(SCENES);
window.sheet = async (list, o) => { for (const n of list) await window.shoot(n, n === "hero-wall" ? { ...o, size: 1600, height: 960, samples: 60 } : o).catch(e => console.error(n, e.message)); window.sheetDone = true; };
log('ready');
if (q.get('scene')) window.shoot(q.get('scene'), { samples: Number(q.get('samples') ?? 200), size: Number(q.get('size') ?? 900) }).catch(e => log('error ' + e.message));
if (q.get('sheet')) window.sheet(q.get('sheet') === 'all' ? window.names : q.get('sheet').split(','), { samples: Number(q.get('samples') ?? 70), size: Number(q.get('size') ?? 480), prefix: q.get('prefix') ?? 'p-' });
