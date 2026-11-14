"use client";
// WebGL hero (explore/webgl-3d): "the counter opens". A small shop counter
// settles, and the clerk's answer bubble rises from behind it as you scroll.
// On-brand (moss + warm paper). Dynamically imported, never SSR'd.
import { Canvas, useFrame } from "@react-three/fiber";
import { RoundedBox, ContactShadows } from "@react-three/drei";
import { useRef, type RefObject } from "react";
import * as THREE from "three";

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

function CounterScene({ progress }: { progress: RefObject<number> }) {
  const counter = useRef<THREE.Group>(null);
  const bubble = useRef<THREE.Group>(null);
  const bubbleMat = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }) => {
    const p = progress.current; // 0 (closed) -> 1 (open)
    if (counter.current) {
      // counter settles into place
      const settle = clamp01(p * 2);
      counter.current.position.y = THREE.MathUtils.lerp(0.35, 0, settle);
      counter.current.rotation.x = THREE.MathUtils.lerp(0.12, 0, settle);
    }
    if (bubble.current) {
      // the answer rises from behind the counter
      const rise = clamp01((p - 0.1) * 1.35);
      const bob = Math.sin(clock.elapsedTime * 1.1) * 0.04 * rise;
      bubble.current.position.y = THREE.MathUtils.lerp(0.1, 1.25, rise) + bob;
      bubble.current.scale.setScalar(THREE.MathUtils.lerp(0.4, 1, rise));
      bubble.current.rotation.z = THREE.MathUtils.lerp(0.14, 0, rise);
      if (bubbleMat.current)
        bubbleMat.current.emissiveIntensity = THREE.MathUtils.lerp(0, 0.4, rise);
    }
  });

  return (
    <group position={[0, -1.1, 0]}>
      {/* the clerk's answer bubble, rising from behind the counter */}
      <group ref={bubble} position={[0.1, 0.1, -0.2]}>
        <RoundedBox args={[1.9, 1.15, 0.28]} radius={0.16} smoothness={6} castShadow>
          <meshStandardMaterial
            ref={bubbleMat}
            color="#fbfaf7"
            emissive="#3c5946"
            emissiveIntensity={0}
            roughness={0.55}
            metalness={0}
          />
        </RoundedBox>
        {/* little tail so it reads as a speech bubble */}
        <mesh position={[-0.55, -0.62, 0]} rotation={[0, 0, Math.PI / 4]}>
          <boxGeometry args={[0.28, 0.28, 0.26]} />
          <meshStandardMaterial color="#fbfaf7" roughness={0.55} />
        </mesh>
        {/* status dot + two answer lines on the face */}
        <mesh position={[-0.6, 0.32, 0.16]}>
          <circleGeometry args={[0.07, 24]} />
          <meshStandardMaterial color="#3c5946" />
        </mesh>
        <mesh position={[0.04, 0.0, 0.16]}>
          <planeGeometry args={[1.3, 0.1]} />
          <meshStandardMaterial color="#d5dad4" />
        </mesh>
        <mesh position={[-0.18, -0.24, 0.16]}>
          <planeGeometry args={[0.9, 0.1]} />
          <meshStandardMaterial color="#d5dad4" />
        </mesh>
      </group>

      {/* the counter */}
      <group ref={counter}>
        {/* countertop */}
        <RoundedBox
          args={[3.2, 0.24, 1.2]}
          radius={0.08}
          smoothness={5}
          position={[0, 0, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#e7e3d9" roughness={0.85} metalness={0} />
        </RoundedBox>
        {/* front face in moss */}
        <RoundedBox
          args={[3.2, 0.95, 0.18]}
          radius={0.05}
          smoothness={4}
          position={[0, -0.6, 0.5]}
          castShadow
        >
          <meshStandardMaterial color="#3c5946" roughness={0.6} metalness={0.1} />
        </RoundedBox>
      </group>

      <ContactShadows
        position={[0, -1.15, 0]}
        opacity={0.32}
        scale={10}
        blur={2.8}
        far={4}
        color="#202820"
      />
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
      camera={{ position: [0, 0.6, 6.4], fov: 36 }}
      gl={{ antialias: true, alpha: true }}
      style={{ position: "absolute", inset: 0 }}
    >
      <ambientLight intensity={0.65} />
      <directionalLight
        position={[4, 7, 5]}
        intensity={1.6}
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight position={[-5, 3, -2]} intensity={0.45} color="#f3f5f2" />
      <CounterScene progress={progress} />
    </Canvas>
  );
}
