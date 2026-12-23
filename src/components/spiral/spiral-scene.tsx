'use client';

import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, MathUtils, MeshStandardMaterial, NoToneMapping } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { campaignTexture, sideTexture } from '@/components/home/parcel-textures';

const STEP = (Math.PI * 2) / 7; // angle between two campaigns
const DROP = 0.74; // how far the chute falls between them
const RADIUS = 3.05;
const SIZE: [number, number, number] = [1.62, 1.24, 1.0];
const SLOPE = Math.atan(DROP / (RADIUS * STEP));

export interface SpiralItem { slug: string; brand: string; title: string }

interface Props {
  items: SpiralItem[];
  font: string;
  /** The tall section whose scroll position turns the chute. */
  track: React.RefObject<HTMLElement | null>;
  /** When set, the chute goes straight to this campaign and ignores scrolling. */
  fixed: number | null;
  onFront: (i: number) => void;
  onPick: (i: number) => void;
}

/** A helical slide: flat bed, low inner wall, taller outer lip. */
function chuteGeometry(from: number, to: number) {
  const profile: Array<[number, number]> = [[2.05, 0.3], [2.05, 0], [4.02, 0], [4.02, 0.2], [4.1, 0.2], [4.1, -0.1], [2.05, -0.1]];
  const perTurn = 72;
  const steps = Math.ceil(((to - from) * STEP) / ((Math.PI * 2) / perTurn));
  const position: number[] = [];
  const index: number[] = [];
  // Each strip of the profile keeps its own vertices, so the folds stay crisp.
  for (let k = 0; k < profile.length - 1; k++) {
    const base = position.length / 3;
    for (let s = 0; s <= steps; s++) {
      const i = from + ((to - from) * s) / steps;
      for (const [r, y] of [profile[k], profile[k + 1]]) {
        position.push(Math.sin(i * STEP) * r, y - i * DROP, Math.cos(i * STEP) * r);
      }
      if (s < steps) {
        const a = base + s * 2;
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Holds near whole numbers, so each campaign gets a moment at the front. */
function dwell(p: number) {
  const whole = Math.floor(p);
  const f = p - whole;
  return whole + (f < 0.5 ? 4 * f ** 3 : 1 - 4 * (1 - f) ** 3);
}

function Chute({ items, font, track, fixed, onFront, onPick }: Props) {
  const viewport = useThree(s => s.viewport);
  const root = useRef<Group>(null);
  const boxes = useRef<Array<Group | null>>([]);
  const at = useRef({ p: fixed ?? -1.6, v: 0, front: -1, spins: items.map(() => ({ a: 0, v: 0, to: 0 })) });

  const parts = useMemo(() => {
    const [w, h, d] = SIZE;
    const side = new MeshStandardMaterial({ map: sideTexture('side'), roughness: 0.92 });
    const lid = new MeshStandardMaterial({ map: sideTexture('lid'), roughness: 0.92 });
    const box = new RoundedBoxGeometry(w, h, d, 3, 0.03);
    return {
      box, side, lid,
      faces: items.map((it, i) => new MeshStandardMaterial({ map: campaignTexture(w, h, { ...it, number: i + 1 }, font), roughness: 0.86 })),
      chute: chuteGeometry(-9, items.length + 8),
      red: new MeshStandardMaterial({ color: '#c3171b', roughness: 0.5, metalness: 0.05, side: DoubleSide }),
      steel: new MeshStandardMaterial({ color: '#2a211c', roughness: 0.6 }),
    };
  }, [items, font]);

  useEffect(() => () => {
    parts.box.dispose(); parts.chute.dispose(); parts.red.dispose(); parts.steel.dispose();
    [parts.side, parts.lid, ...parts.faces].forEach(m => { m.map?.dispose(); m.dispose(); });
  }, [parts]);

  const press = (i: number) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 8) return;
    // The one in front spins on the spot; any other is called to the front.
    if (Math.round(at.current.p) === i) {
      const s = at.current.spins[i];
      s.v += 13;
      s.to += Math.PI * 2;
    } else onPick(i);
  };

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 30);
    const s = at.current;
    let want = fixed ?? 0;
    const el = track.current;
    if (fixed === null && el) {
      const r = el.getBoundingClientRect();
      const room = r.height - window.innerHeight;
      want = room > 0 ? dwell(MathUtils.clamp(-r.top / room, 0, 1) * (items.length - 1)) : 0;
    }
    const before = s.p;
    if (fixed !== null) s.p = want;
    else {
      // A loose spring gives the chute weight: it runs on a little after you stop scrolling.
      s.v += ((want - s.p) * 42 - s.v * 10.5) * dt;
      s.p += s.v * dt;
    }
    const speed = (s.p - before) / dt;
    if (root.current) {
      root.current.rotation.y = -s.p * STEP;
      root.current.position.y = s.p * DROP - 0.62;
    }
    const front = MathUtils.clamp(Math.round(s.p), 0, items.length - 1);
    if (front !== s.front) { s.front = front; onFront(front); }
    boxes.current.forEach((g, i) => {
      if (!g) return;
      const near = Math.max(0, 1 - Math.abs(i - s.p));
      const out = RADIUS + near * 0.62;
      const a = i * STEP;
      const spin = s.spins[i];
      spin.v += ((spin.to - spin.a) * 16 - spin.v * 5) * dt;
      spin.a += spin.v * dt;
      g.position.set(Math.sin(a) * out, SIZE[1] / 2 + 0.03 - i * DROP + near * 0.16, Math.cos(a) * out);
      // Cartons lean against the slope, and rock when the chute speeds up.
      g.rotation.set(0, a + spin.a, -SLOPE * (1 - near) + MathUtils.clamp(speed * 0.035, -0.2, 0.2), 'YXZ');
      g.scale.setScalar(1 + near * 0.16);
    });
  });

  const wide = viewport.width > viewport.height * 1.05;
  const scale = wide ? Math.min(viewport.width / 15.2, viewport.height / 8) : Math.min(viewport.width / 5.6, viewport.height / 5.6);
  return (
    <group position={[wide ? -viewport.width * 0.215 : 0, wide ? 0 : -0.1, 0]} scale={scale}>
      <group ref={root}>
        <mesh geometry={parts.chute} material={parts.red} castShadow receiveShadow />
        <mesh material={parts.steel} position={[0, (-items.length * DROP) / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.42, 0.42, (items.length + 22) * DROP, 32]} />
        </mesh>
        {items.map((it, i) => (
          <group key={it.slug} ref={el => { boxes.current[i] = el; }}>
            <mesh
              geometry={parts.box}
              material={[parts.side, parts.side, parts.lid, parts.lid, parts.faces[i], parts.faces[i]]}
              castShadow receiveShadow onClick={press(i)}
              onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
              onPointerOut={() => { document.body.style.cursor = ''; }}
            />
          </group>
        ))}
      </group>
    </group>
  );
}

export default function SpiralScene(props: Props & { active: boolean }) {
  return (
    <Canvas
      shadows="soft" dpr={[1, 1.75]} frameloop={props.active ? 'always' : 'never'}
      camera={{ position: [0, 3.1, 15], fov: 30 }} onCreated={({ camera }) => camera.lookAt(0, 0, 0)}
      gl={{ antialias: true, alpha: true, toneMapping: NoToneMapping, powerPreference: 'high-performance' }}
      style={{ touchAction: 'pan-y' }} aria-hidden="true"
    >
      <ambientLight intensity={1.15} />
      <hemisphereLight args={['#fffaf2', '#b98a5c', 0.8]} />
      <directionalLight
        position={[-5, 9, 10]} intensity={2.2} color="#fff4e6" castShadow shadow-mapSize={[2048, 2048]} shadow-radius={6} shadow-bias={-0.0008}
        shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-camera-far={34}
      />
      <Chute {...props} />
    </Canvas>
  );
}
