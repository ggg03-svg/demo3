"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, PerformanceMonitor, useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";

export type SceneProps = { progress?: RefObject<number>; active?: number; lite: boolean; still: boolean; visible: boolean; onReady?: () => void };

const { damp, clamp, lerp, smoothstep } = THREE.MathUtils;
/** Raise after re-exporting from Blender: models are cached for a long time. */
const VERSION = "2";
const url = (n: string, lite: boolean) => `/models/${n}${lite ? "-lite" : ""}.glb?v=${VERSION}`;

/** Pointer in -1..1 across the window, so the scene reacts even under text. */
function usePointer(enabled: boolean) {
  const p = useRef({ x: 0, y: 0 });
  useEffect(() => {
    if (!enabled) return;
    const m = (e: PointerEvent) => { p.current = { x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 }; };
    addEventListener("pointermove", m, { passive: true });
    return () => removeEventListener("pointermove", m);
  }, [enabled]);
  return p;
}

/** Studio light fades up, and turns with the pointer so highlights slide over the metal. */
function Studio({ still, onReady, level = 1, rise = 1.1 }: { still: boolean; onReady?: () => void; level?: number; rise?: number }) {
  const scene = useThree((s) => s.scene);
  const pointer = usePointer(!still);
  const t = useRef(still ? 1 : 0);
  useEffect(() => { onReady?.(); }, [onReady]);
  useFrame((_, dt) => {
    t.current = Math.min(1, t.current + Math.min(dt, 0.1) / rise);
    scene.environmentIntensity = level * smoothstep(t.current, 0, 1);
    scene.environmentRotation.y = damp(scene.environmentRotation.y, pointer.current.x * 0.55, 2, dt);
    scene.environmentRotation.x = damp(scene.environmentRotation.x, pointer.current.y * 0.25, 2, dt);
  });
  return <Environment files={`/models/studio.hdr?v=${VERSION}`} environmentIntensity={still ? level : 0} />;
}

function Shell({ children, visible, still, lite, fov, position, onReady, level, rise }: SceneProps & { children: React.ReactNode; fov: number; position: [number, number, number]; level?: number; rise?: number }) {
  const [dpr, setDpr] = useState(lite ? 1.4 : 1.75);
  return (
    <Canvas
      dpr={[1, dpr]}
      frameloop={still ? "demand" : visible ? "always" : "never"}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      camera={{ fov, position, near: 0.1, far: 40 }}
      style={{ pointerEvents: "none" }}
      aria-hidden
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} flipflops={2} onFallback={() => setDpr(1)} />
      <Suspense fallback={null}>
        {children}
        <Studio still={still} onReady={onReady} level={level} rise={rise} />
      </Suspense>
    </Canvas>
  );
}

// ---------------------------------------------------------------- hero
function Sculpture({ progress, lite, still }: SceneProps) {
  const { scene } = useGLTF(url("sculpture", lite), false, true);
  const object = useMemo(() => scene.clone(true), [scene]);
  const spin = useRef<THREE.Group>(null), place = useRef<THREE.Group>(null);
  const pointer = usePointer(!still && !lite);
  const { camera, size } = useThree();
  const intro = useRef(still ? 1 : 0);
  useFrame((s, dt) => {
    dt = Math.min(dt, 0.05);
    const p = progress?.current ?? 0, tall = size.width < size.height;
    intro.current = Math.min(1, intro.current + dt / 3.2);
    const k = 1 - Math.pow(1 - intro.current, 4);
    // scrolling dives the camera through the open loop of the sculpture
    const dive = smoothstep(p, 0.12, 1);
    camera.position.z = lerp(lerp(tall ? 13 : 9.6, tall ? 10.6 : 6.7, k), 0.9, dive * dive);
    camera.position.x = damp(camera.position.x, pointer.current.x * 0.45 * (1 - dive), 2.4, dt);
    camera.position.y = damp(camera.position.y, -pointer.current.y * 0.3 * (1 - dive), 2.4, dt);
    camera.lookAt(0, 0, -2);
    place.current!.position.set(lerp(tall ? 0 : 1.25, 0, dive), lerp(tall ? 1.42 : 0.12, 0, dive), 0);
    const e = still ? 0 : s.clock.elapsedTime;
    spin.current!.rotation.set(Math.sin(e * 0.21) * 0.16 + p * 0.5, e * 0.15 * (1 - dive) - 0.35 + (1 - k) * 1.5, Math.sin(e * 0.13) * 0.1 + p * 1.1);
  });
  return <group ref={place}><group ref={spin}><primitive object={object} /></group></group>;
}
export const SculptureScene = (p: SceneProps) => <Shell {...p} fov={34} position={[0, 0, 9.6]} level={1.05} rise={2.2}><Sculpture {...p} /></Shell>;

// ---------------------------------------------------------------- flower
function Flower({ progress, lite, still }: SceneProps) {
  const { scene, animations } = useGLTF(url("flower", lite), false, true);
  const root = useRef<THREE.Group>(null);
  const pointer = usePointer(!still && !lite);
  const size = useThree((s) => s.size);
  const { object, mixer, length } = useMemo(() => {
    const object = scene.clone(true);
    object.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshPhysicalMaterial | undefined;
      if (m?.transparent) m.depthWrite = false;
    });
    const mixer = new THREE.AnimationMixer(object), clip = animations[0];
    mixer.clipAction(clip).play();
    return { object, mixer, length: clip.duration };
  }, [scene, animations]);
  const bloom = useRef(0);
  useFrame((s, dt) => {
    dt = Math.min(dt, 0.05);
    const p = still ? 1 : clamp((progress?.current ?? 1) * 1.25, 0, 1);
    bloom.current = still ? 1 : damp(bloom.current, p, 3.2, dt);
    mixer.setTime(Math.min(bloom.current, 0.999) * length); // the Blender "Bloom" clip, scrubbed
    const g = root.current!, e = still ? 0 : s.clock.elapsedTime;
    g.rotation.y = e * 0.09 + bloom.current * 1.4;
    g.rotation.x = damp(g.rotation.x, lerp(0.25, 0.85, bloom.current) + pointer.current.y * 0.14, 3, dt);
    g.rotation.z = damp(g.rotation.z, -pointer.current.x * 0.16, 3, dt);
    g.position.y = lerp(-0.75, -0.1, bloom.current);
    g.scale.setScalar(size.width < size.height ? 0.8 : 1);
  });
  return <group ref={root}><primitive object={object} /></group>;
}
export const FlowerScene = (p: SceneProps) => <Shell {...p} fov={32} position={[0, 0.2, 7.2]}><Flower {...p} /></Shell>;

// ---------------------------------------------------------------- cosmetics
const ORDER = ["Serum", "Cream", "Perfume", "Lipstick", "Compact"];
const FOCUS: Record<string, { h: number; s: number; tilt: number }> = {
  Serum: { h: 0.76, s: 1.2, tilt: 0.05 }, Cream: { h: 0.34, s: 1.5, tilt: 0.32 }, Perfume: { h: 0.8, s: 1.08, tilt: 0.05 },
  Lipstick: { h: 0.48, s: 1.75, tilt: 0.1 }, Compact: { h: 0.08, s: 1.6, tilt: 0.95 },
};
function Cosmetics({ active = 0, lite, still }: SceneProps) {
  const { scene } = useGLTF(url("cosmetics", lite), false, true);
  const pointer = usePointer(!still && !lite);
  const items = useMemo(() => {
    const c = scene.clone(true);
    return ORDER.map((n) => {
      const o = c.getObjectByName(n)!.clone(true);
      o.position.set(0, -FOCUS[n].h, 0);
      o.rotation.set(0, 0, 0);
      return o;
    });
  }, [scene]);
  const refs = useRef<(THREE.Group | null)[]>([]);
  const first = useRef(true);
  useFrame((s, dt) => {
    dt = Math.min(dt, 0.05);
    const e = still ? 0 : s.clock.elapsedTime, snap = first.current || still;
    first.current = false;
    refs.current.forEach((g, i) => {
      if (!g) return;
      const on = i === active, f = FOCUS[ORDER[i]];
      // the others wait on an orbit behind the chosen object
      const a = ((i - active + ORDER.length) % ORDER.length) / ORDER.length * Math.PI * 2;
      const to = on ? [0, 0, 0.9] : [Math.sin(a) * 1.45, 0.35 + Math.cos(a * 2) * 0.35, -2.1 + Math.cos(a) * 0.7];
      const k = snap ? 1e3 : 3;
      g.position.x = damp(g.position.x, to[0], k, dt);
      g.position.y = damp(g.position.y, to[1] + Math.sin(e * 0.6 + i * 1.7) * 0.05, k, dt);
      g.position.z = damp(g.position.z, to[2], k, dt);
      const sc = damp(g.scale.x, on ? f.s : 0.72, k, dt);
      g.scale.setScalar(sc);
      g.rotation.x = damp(g.rotation.x, on ? f.tilt + pointer.current.y * 0.18 : 0.15, k, dt);
      g.rotation.y = damp(g.rotation.y, (on ? pointer.current.x * 0.5 - 0.35 : a) + Math.sin(e * 0.3 + i) * 0.22, k, dt);
    });
  });
  return <>{items.map((o, i) => <group key={ORDER[i]} ref={(g) => { refs.current[i] = g; }}><primitive object={o} /></group>)}</>;
}
export const CosmeticsScene = (p: SceneProps) => <Shell {...p} fov={30} position={[0, 0.15, 6.4]} level={1.1}><Cosmetics {...p} /></Shell>;
