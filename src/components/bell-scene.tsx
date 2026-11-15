"use client";
// The Welcly service bell, sculpted as turned (lathe) geometry with a brass
// PBR material and a studio of light panels to reflect. No model file and no
// network: everything is generated here. Loaded lazily, never on the server.
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import { useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const span = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const v = (x: number, y: number) => new THREE.Vector2(x, y);

function useBellShapes() {
  return useMemo(() => {
    const base = new THREE.LatheGeometry(
      [v(0, 0), v(1.28, 0), v(1.34, 0.03), v(1.34, 0.13), v(1.27, 0.2), v(0, 0.2)],
      96,
    );
    const domePts = [v(1.13, 0.2), v(1.16, 0.25), v(1.12, 0.3)];
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * (Math.PI / 2) * 0.93;
      domePts.push(v(1.07 * Math.cos(a), 0.3 + 0.74 * Math.sin(a)));
    }
    domePts.push(v(0.1, 1.045), v(0, 1.05));
    const dome = new THREE.LatheGeometry(domePts, 128);
    const button = new THREE.LatheGeometry(
      [v(0, 0), v(0.06, 0), v(0.06, 0.2), v(0.2, 0.22), v(0.23, 0.27), v(0.2, 0.34), v(0.1, 0.38), v(0, 0.39)],
      64,
    );
    return { base, dome, button };
  }, []);
}

function Bell({
  progress,
  still,
}: {
  progress: RefObject<number>;
  still: boolean;
}) {
  const { base, dome, button } = useBellShapes();
  const group = useRef<THREE.Group>(null);
  const plunger = useRef<THREE.Mesh>(null);
  const rings = useRef<THREE.Group>(null);
  const width = useThree((s) => s.viewport.width);

  useFrame(({ clock, scene }) => {
    const p = still ? 0.8 : progress.current;
    const g = group.current;
    if (!g) return;
    // 0–0.18 the bell drops onto the counter and settles
    const drop = ease(span(p, 0, 0.18));
    // 0.18–0.45 the view comes down from above to eye level
    const tilt = ease(span(p, 0.12, 0.45));
    // 0.45–0.58 the button is pressed and released
    const press = Math.sin(span(p, 0.45, 0.58) * Math.PI);
    // 0.5–0.8 the ring carries outward
    const ring = span(p, 0.5, 0.82);
    // 0.82–1 it steps aside for what comes next
    const leave = ease(span(p, 0.86, 1));

    const side = still ? 0 : Math.min(1.9, width * 0.2);
    const fit = Math.min(1, width / 3.7);
    g.position.x = THREE.MathUtils.lerp(side, side * 1.15, leave);
    g.position.y = THREE.MathUtils.lerp(5.5, -0.75, drop) - leave * 0.2;
    g.rotation.x = THREE.MathUtils.lerp(0.95, 0.16, tilt) - (1 - drop) * 0.5;
    g.rotation.z = (1 - drop) * 0.45;
    const shake = Math.sin(clock.elapsedTime * 70) * 0.012 * press;
    g.position.x += shake;
    g.scale.setScalar(THREE.MathUtils.lerp(1, 0.86, leave) * fit);
    if (plunger.current) plunger.current.position.y = 1.03 - press * 0.13;
    // Turn the studio around the bell so highlights travel across the brass.
    scene.environmentRotation.y = p * Math.PI * 1.6 + clock.elapsedTime * 0.05;

    rings.current?.children.forEach((child, i) => {
      const t = clamp01(ring * 1.6 - i * 0.22);
      const mesh = child as THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>;
      mesh.scale.setScalar(1 + t * 1.9);
      mesh.material.opacity = t > 0 && t < 1 ? (1 - t) * 0.55 : 0;
    });
  });

  return (
    <group ref={group}>
      <mesh geometry={base} castShadow receiveShadow>
        <meshPhysicalMaterial color="#2f4637" roughness={0.42} metalness={0.25} clearcoat={0.6} clearcoatRoughness={0.3} />
      </mesh>
      <mesh geometry={dome} castShadow>
        <meshPhysicalMaterial color="#c8a25c" roughness={0.16} metalness={1} clearcoat={0.35} clearcoatRoughness={0.2} />
      </mesh>
      {/* a turned line around the dome, like a real spun-brass bell */}
      <mesh position={[0, 0.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.035, 0.012, 12, 128]} />
        <meshStandardMaterial color="#8a6a34" roughness={0.4} metalness={1} />
      </mesh>
      <mesh ref={plunger} geometry={button} position={[0, 1.03, 0]} castShadow>
        <meshPhysicalMaterial color="#d9b872" roughness={0.12} metalness={1} />
      </mesh>
      <group ref={rings} position={[0, 0.55, 0]} rotation={[Math.PI / 2, 0, 0]}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} onUpdate={(m) => m.layers.set(1)}>
            <torusGeometry args={[1.25, 0.008, 8, 128]} />
            <meshBasicMaterial color="#f3f5f2" transparent opacity={0} depthWrite={false} />
          </mesh>
        ))}
      </group>
      <ContactShadows position={[0, -0.01, 0]} opacity={0.5} scale={5} blur={2.2} far={1.6} resolution={512} color="#101510" />
    </group>
  );
}

export default function BellScene({
  progress,
  still = false,
}: {
  progress: RefObject<number>;
  still?: boolean;
}) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      shadows
      camera={{ position: [0, 0.9, 7.2], fov: 30 }}
      onCreated={({ camera }) => camera.layers.enable(1)}
      gl={{ antialias: true, alpha: true }}
      style={{ position: "absolute", inset: 0 }}
    >
      <ambientLight intensity={0.25} />
      <directionalLight position={[3, 6, 4]} intensity={1.4} castShadow shadow-mapSize={[1024, 1024]} />
      <Environment resolution={256}>
        <color attach="background" args={["#1c241e"]} />
        <Lightformer form="rect" intensity={5} position={[0, 5, 1]} rotation={[Math.PI / 2, 0, 0]} scale={[8, 5, 1]} color="#fff6e3" />
        <Lightformer form="rect" intensity={3} position={[-5, 1.5, 2]} rotation={[0, Math.PI / 2, 0]} scale={[6, 3, 1]} color="#f3f5f2" />
        <Lightformer form="rect" intensity={2} position={[5, 1, -1]} rotation={[0, -Math.PI / 2, 0]} scale={[5, 2, 1]} color="#ffd9a0" />
        <Lightformer form="ring" intensity={2.5} position={[0, 2, 6]} scale={3} color="#ffffff" />
        <Lightformer form="rect" intensity={0.8} position={[0, -3, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[10, 10, 1]} color="#3c5946" />
      </Environment>
      <Bell progress={progress} still={still} />
    </Canvas>
  );
}
