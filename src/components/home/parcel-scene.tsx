'use client';

import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Group, MathUtils, MeshStandardMaterial, NoToneMapping } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { backTexture, frontTexture, sideTexture, type ParcelPrint } from './parcel-textures';

/** Width, height, depth and a resting lean for each of the nine cartons. */
const SHAPES: Array<[number, number, number, number]> = [
  [1.14, 1.0, 0.7, -0.05], [0.96, 1.12, 0.6, 0.04], [1.18, 0.9, 0.78, 0.03],
  [1.0, 1.08, 0.66, 0.05], [1.2, 1.02, 0.62, -0.03], [1.02, 0.98, 0.8, 0.05],
  [1.16, 0.94, 0.6, 0.03], [1.04, 1.1, 0.74, -0.05], [1.1, 1.0, 0.64, 0.02],
];
const COL = 1.52;
const ROW = 1.4;

export interface ParcelHandle {
  /** Give parcel `i` a push, as a click would. */
  push: (i: number) => void;
}

interface Body {
  angle: number;
  velocity: number;
  target: number;
  held: boolean;
  settled: boolean;
  drop: number;
  dropVelocity: number;
}

interface SceneProps {
  prints: ParcelPrint[];
  font: string;
  still: boolean;
  focused: number | null;
  /** Receives the controls once the scene is running, and null when it stops. */
  onHandle: (h: ParcelHandle | null) => void;
  onTurn: (i: number, showingBack: boolean) => void;
  /** Size in CSS pixels of one grid cell, so the keyboard targets sit on the parcels. */
  onCell: (width: number, height: number) => void;
}

function Parcels({ prints, font, still, focused, onHandle, onTurn, onCell }: SceneProps) {
  const viewport = useThree(s => s.viewport);
  const size = useThree(s => s.size);
  const root = useRef<Group>(null);
  const groups = useRef<Array<Group | null>>([]);
  const bodies = useRef<Body[]>(prints.map((_, i) => ({
    angle: still ? 0 : -Math.PI * 2 - i * 0.35, velocity: 0, target: 0, held: false, settled: still,
    drop: still ? 0 : 5 + i * 0.9, dropVelocity: 0,
  })));
  const drag = useRef<{ i: number; x: number; t: number; moved: number } | null>(null);
  const pointer = useRef({ x: 0, y: 0 });

  const parts = useMemo(() => {
    const side = new MeshStandardMaterial({ map: sideTexture('side'), roughness: 0.92 });
    const lid = new MeshStandardMaterial({ map: sideTexture('lid'), roughness: 0.92 });
    return prints.map((p, i) => {
      const [w, h, d] = SHAPES[i];
      return {
        geometry: new RoundedBoxGeometry(w, h, d, 3, 0.028),
        materials: [side, side, lid, lid,
          new MeshStandardMaterial({ map: frontTexture(w, h, p, font, i + 1), roughness: 0.88 }),
          new MeshStandardMaterial({ map: backTexture(w, h, p, font, i + 1), roughness: 0.88 })],
      };
    });
  }, [prints, font]);

  useEffect(() => () => parts.forEach(p => {
    p.geometry.dispose();
    p.materials.forEach(m => { m.map?.dispose(); m.dispose(); });
  }), [parts]);

  // A push always ends on the other side, however many turns the momentum gives it.
  const push = (i: number, turns = 3) => {
    const b = bodies.current[i];
    b.target = Math.round(b.angle / Math.PI) * Math.PI + turns * Math.PI;
    b.velocity += still ? 0 : turns * 3.4;
    if (still) b.angle = b.target;
    b.settled = false;
  };

  useEffect(() => {
    onHandle({ push: i => push(i) });
    return () => onHandle(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- registers once; push only reads refs
  }, []);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      pointer.current = { x: (e.clientX / window.innerWidth) * 2 - 1, y: (e.clientY / window.innerHeight) * 2 - 1 };
      const g = drag.current;
      if (!g) return;
      const now = performance.now();
      const dx = e.clientX - g.x;
      const b = bodies.current[g.i];
      const step = dx * 0.013;
      b.angle += step;
      b.velocity = MathUtils.lerp(b.velocity, step / Math.max((now - g.t) / 1000, 0.008), 0.45);
      drag.current = { i: g.i, x: e.clientX, t: now, moved: g.moved + Math.abs(dx) };
    };
    const up = () => {
      const g = drag.current;
      if (!g) return;
      drag.current = null;
      document.body.style.cursor = '';
      const b = bodies.current[g.i];
      b.held = false;
      if (g.moved < 6) return push(g.i);
      if (performance.now() - g.t > 90) b.velocity = 0; // stopped before letting go
      b.velocity = MathUtils.clamp(b.velocity, -34, 34);
      b.target = Math.round((b.angle + b.velocity * 0.42) / Math.PI) * Math.PI;
      b.settled = false;
    };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- listeners read refs
  }, []);

  const down = (i: number) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const b = bodies.current[i];
    b.held = true;
    b.velocity = 0;
    drag.current = { i, x: e.clientX, t: performance.now(), moved: 0 };
    document.body.style.cursor = 'grabbing';
  };

  useFrame((state, delta) => {
    const dt = Math.min(delta, 1 / 30);
    const time = state.clock.elapsedTime;
    if (root.current && !still) {
      root.current.rotation.y = MathUtils.damp(root.current.rotation.y, pointer.current.x * 0.09, 3, dt);
      root.current.rotation.x = MathUtils.damp(root.current.rotation.x, pointer.current.y * 0.05, 3, dt);
    }
    bodies.current.forEach((b, i) => {
      const g = groups.current[i];
      if (!g) return;
      if (!b.held && !b.settled) {
        // Underdamped spring: carries the spin, overshoots a little, then rests flat.
        b.velocity += ((b.target - b.angle) * 13 - b.velocity * 4.6) * dt;
        b.angle += b.velocity * dt;
        if (Math.abs(b.velocity) < 0.03 && Math.abs(b.target - b.angle) < 0.004) {
          b.angle = b.target;
          b.velocity = 0;
          b.settled = true;
          if (b.drop < 0.01) onTurn(i, Math.abs(Math.round(b.angle / Math.PI)) % 2 === 1);
        }
      }
      if (b.drop !== 0) {
        b.dropVelocity += (-b.drop * 46 - b.dropVelocity * 9) * dt;
        b.drop += b.dropVelocity * dt;
        if (Math.abs(b.drop) < 0.001 && Math.abs(b.dropVelocity) < 0.01) b.drop = 0;
      }
      const lean = SHAPES[i][3];
      const speed = Math.min(Math.abs(b.velocity) / 26, 1);
      g.rotation.set(0.1 + speed * 0.12, b.angle - 0.3 + (i % 3) * 0.17, lean + Math.sin(time * 0.7 + i) * (still ? 0 : 0.008));
      g.position.y = (1 - Math.floor(i / 3)) * ROW + b.drop + (still ? 0 : Math.sin(time * 0.9 + i * 1.7) * 0.018);
      g.position.z = MathUtils.damp(g.position.z, focused === i || b.held ? 0.55 : speed * 0.5, 8, dt);
    });
  });

  const scale = Math.min(viewport.width / 4.9, viewport.height / 4.55, 1.35);
  const unit = (scale * size.width) / viewport.width;
  useEffect(() => { onCell(COL * unit, ROW * unit); }, [onCell, unit]);

  return (
    <group ref={root} scale={scale}>
      {parts.map((p, i) => (
        <group key={i} ref={el => { groups.current[i] = el; }} position={[((i % 3) - 1) * COL, (1 - Math.floor(i / 3)) * ROW, 0]}>
          <mesh
            geometry={p.geometry}
            material={p.materials}
            castShadow
            receiveShadow
            onPointerDown={down(i)}
            onPointerOver={() => { if (!drag.current) document.body.style.cursor = 'grab'; }}
            onPointerOut={() => { if (!drag.current) document.body.style.cursor = ''; }}
          />
        </group>
      ))}
      {/* The wall is the page itself: only the shadows are drawn. */}
      <mesh position={[0, 0, -0.62]} receiveShadow>
        <planeGeometry args={[30, 20]} />
        <shadowMaterial color="#0d2f23" opacity={0.2} />
      </mesh>
    </group>
  );
}

export default function ParcelScene(props: SceneProps & { active: boolean }) {
  return (
    <Canvas
      shadows="soft"
      dpr={[1, 1.75]}
      frameloop={props.active ? 'always' : 'never'}
      camera={{ position: [0, 0.35, 11], fov: 26 }}
      gl={{ antialias: true, alpha: true, toneMapping: NoToneMapping, powerPreference: 'high-performance' }}
      style={{ touchAction: 'pan-y' }}
      aria-hidden="true"
    >
      <ambientLight intensity={1.35} />
      <hemisphereLight args={['#fffaf0', '#8fb3a2', 0.7]} />
      <directionalLight
        position={[-2.6, 4.2, 9]} intensity={2.35} color="#fff3e2" castShadow
        shadow-mapSize={[2048, 2048]} shadow-radius={9} shadow-bias={-0.0006}
        shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={9} shadow-camera-bottom={-7} shadow-camera-far={24}
      />
      <Parcels {...props} />
    </Canvas>
  );
}
