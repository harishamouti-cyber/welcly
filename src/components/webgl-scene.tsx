"use client";
// WebGL spike (explore/webgl-3d). A procedural on-brand "counter" device that
// flies in and docks as you scroll. Dynamically imported, never SSR'd.
import { Canvas, useFrame } from "@react-three/fiber";
import { RoundedBox, ContactShadows } from "@react-three/drei";
import { useRef, type RefObject } from "react";
import * as THREE from "three";

function Device({ progress }: { progress: RefObject<number> }) {
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const p = progress.current; // 0 (flying in) -> 1 (docked)
    g.position.y = THREE.MathUtils.lerp(2.6, -0.15, p);
    g.position.x = THREE.MathUtils.lerp(-1.4, 0, p);
    g.rotation.x = THREE.MathUtils.lerp(0.6, -0.12, p);
    g.rotation.y = THREE.MathUtils.lerp(-1.2, 0.5, p);
    g.rotation.z = THREE.MathUtils.lerp(0.3, 0, p);
  });
  return (
    <group ref={group}>
      <RoundedBox args={[2.4, 1.4, 0.6]} radius={0.14} smoothness={6} castShadow>
        <meshStandardMaterial color="#3C5946" roughness={0.5} metalness={0.15} />
      </RoundedBox>
      {/* inset screen face */}
      <mesh position={[0, 0.02, 0.31]}>
        <planeGeometry args={[1.8, 0.9]} />
        <meshStandardMaterial color="#202820" roughness={0.25} metalness={0.2} />
      </mesh>
    </group>
  );
}

export default function WebglScene({
  progress,
}: {
  progress: RefObject<number>;
}) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      shadows
      camera={{ position: [0, 0.4, 6], fov: 38 }}
      gl={{ antialias: true, alpha: true }}
      style={{ position: "absolute", inset: 0 }}
    >
      <ambientLight intensity={0.6} />
      <directionalLight
        position={[4, 6, 5]}
        intensity={1.7}
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight position={[-5, 2, -3]} intensity={0.5} color="#f3f5f2" />
      <Device progress={progress} />
      <ContactShadows
        position={[0, -1.25, 0]}
        opacity={0.34}
        scale={9}
        blur={2.6}
        far={3.5}
        color="#202820"
      />
    </Canvas>
  );
}
