"use client";
import dynamic from "next/dynamic";
import Image from "next/image";
import { Component, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import type { SceneProps } from "./scenes";

// three.js is its own chunk, requested only when a stage comes near the viewport
const scenes = {
  sculpture: dynamic<SceneProps>(() => import("./scenes").then((m) => m.SculptureScene), { ssr: false }),
  flower: dynamic<SceneProps>(() => import("./scenes").then((m) => m.FlowerScene), { ssr: false }),
  cosmetics: dynamic<SceneProps>(() => import("./scenes").then((m) => m.CosmeticsScene), { ssr: false }),
};
const posters = { sculpture: "/images/sculpture.webp", flower: "/images/flower.webp", cosmetics: "/images/products.webp" };

class Guard extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

const hasWebGL = () => { try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; } };

/** Mounts a 3D scene lazily, pauses it off screen, unloads it far away, and falls back to a render if WebGL is missing. */
export function Stage({ scene, progress, active, className = "", eager }: { scene: keyof typeof scenes; progress?: RefObject<number>; active?: number; className?: string; eager?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false), [visible, setVisible] = useState(false), [ready, setReady] = useState(false);
  const [mode, setMode] = useState<{ lite: boolean; still: boolean; gl: boolean } | null>(null);

  useEffect(() => {
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    const setup = () => setMode({
      lite: innerWidth < 900 || matchMedia("(pointer: coarse)").matches || (nav.deviceMemory ?? 8) <= 4,
      still: matchMedia("(prefers-reduced-motion: reduce)").matches,
      gl: !nav.connection?.saveData && hasWebGL(),
    });
    // the hero scene waits for the first idle moment, so text and layout come first
    const id = eager && "requestIdleCallback" in window ? requestIdleCallback(setup, { timeout: 900 }) : setTimeout(setup, 60);
    const a = new IntersectionObserver(([e]) => { setNear(e.isIntersecting); if (!e.isIntersecting) setReady(false); }, { rootMargin: "90% 0px" });
    const b = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    a.observe(ref.current!); b.observe(ref.current!);
    return () => { a.disconnect(); b.disconnect(); clearTimeout(id as number); if ("cancelIdleCallback" in window) cancelIdleCallback(id as number); };
  }, [eager]);

  const Scene = scenes[scene];
  const poster = <Image src={posters[scene]} alt="" fill sizes="100vw" className="object-cover opacity-70" />;
  return (
    <div ref={ref} aria-hidden className={`pointer-events-none ${className}`} data-ready={ready || undefined}>
      {mode && near && (mode.gl ? (
        <Guard fallback={poster}>
          <Scene progress={progress} active={active} lite={mode.lite} still={mode.still} visible={visible} onReady={() => setReady(true)} />
        </Guard>
      ) : poster)}
    </div>
  );
}
