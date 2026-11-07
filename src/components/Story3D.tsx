"use client";
import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, Preload } from "@react-three/drei";
import * as THREE from "three";
import type { Chapter as ChapterData } from "@/data/profile";
import { Chapter } from "./scene/kit";
import { AsyncScene, CampaignScene, ErpScene, LoansScene, McpScene, OrbScene, RouterScene, TelecomScene } from "./scene/Scenes";

// One studio stage; each chapter is its own scene that acts out the project it describes.

// Loading signals for the intro: the 3D chunk has arrived, then the first frames are on screen.
if (typeof window !== "undefined") window.dispatchEvent(new Event("sh-3d-chunk"));

/** fires "sh-3d-ready" once a couple of real frames have rendered (shaders compiled, textures uploaded) */
function ReadySignal() {
  const frames = useRef(0);
  useFrame(() => {
    frames.current++;
    if (frames.current === 3) {
      (window as unknown as { __sh3dReady?: boolean }).__sh3dReady = true;
      window.dispatchEvent(new Event("sh-3d-ready"));
    }
  });
  return null;
}
const SCENES: Record<ChapterData["shape"], () => React.JSX.Element> = {
  orb: OrbScene, telecom: TelecomScene, campaign: CampaignScene, erp: ErpScene,
  mcp: McpScene, router: RouterScene, async: AsyncScene, loans: LoansScene,
};

function Stage({ shapes, progress, mouse }: { shapes: ChapterData["shape"][]; progress: React.RefObject<number>; mouse: React.RefObject<{ x: number; y: number }> }) {
  const root = useRef<THREE.Group>(null);
  useFrame((state) => {
    const g = root.current; if (!g) return;
    const narrow = state.viewport.aspect < 1;
    g.scale.setScalar(narrow ? Math.min(0.5, state.viewport.aspect / 1.15) : Math.min(1, state.viewport.aspect / 1.75));
    g.position.set(narrow ? 0 : 1.25, narrow ? 1.7 : 0, 0); // desktop: right of the headline; phones: above it
    const m = mouse.current ?? { x: 0, y: 0 }, t = state.clock.elapsedTime;
    g.rotation.y += ((m.x * 0.25 + Math.sin(t * 0.2) * 0.05) - g.rotation.y) * 0.05;
    g.rotation.x += ((m.y * 0.12 - 0.04) - g.rotation.x) * 0.05;
  });
  return (
    <group ref={root}>
      {shapes.map((s, i) => { const S = SCENES[s]; return <Chapter key={s} index={i} progress={progress}><S /></Chapter>; })}
      <ContactShadows position={[0, -2.1, 0]} opacity={0.45} scale={12} blur={2.4} far={4.5} resolution={256} color="#3a2a1e" frames={Infinity} />
    </group>
  );
}

export default function Story3D({ shapes, progress, mouse }: { shapes: ChapterData["shape"][]; progress: React.RefObject<number>; mouse: React.RefObject<{ x: number; y: number }> }) {
  return (
    <Canvas camera={{ position: [0, 0.3, 7], fov: 42 }} dpr={[1, 1.5]} gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}>
      <ambientLight intensity={0.45} />
      <directionalLight position={[3, 5, 4]} intensity={1.3} color="#fff4e2" />
      <Stage shapes={shapes} progress={progress} mouse={mouse} />
      {/* studio lighting from light panels: no HDR download */}
      <Environment resolution={256}>
        <color attach="background" args={["#efe8dc"]} />
        <Lightformer form="rect" intensity={3} color="#fff6e8" position={[0, 5, -6]} scale={[12, 4, 1]} />
        <Lightformer form="rect" intensity={2} color="#ffe9c4" position={[-6, 1, 2]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#ffffff" position={[6, 2, 1]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="ring" intensity={2.2} color="#fff1d6" position={[0, 3, 6]} scale={3} />
      </Environment>
      {/* compile every chapter's shaders and upload textures up front, so scrolling never stalls */}
      <Preload all />
      <ReadySignal />
    </Canvas>
  );
}
