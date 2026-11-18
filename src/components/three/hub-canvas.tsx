"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// WELCLY-DESIGN.md v2 tokens.
const ENAMEL = "#2438A8";
const BRASS = "#E3B341";

/** The Welcly hub, the same object that docks on the laptop in the homepage scene. */
function buildHub() {
  const hub = new THREE.Group();
  const tile = new THREE.Mesh(
    new RoundedBoxGeometry(0.44, 0.44, 0.13, 10, 0.09),
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(ENAMEL),
      roughness: 0.22,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
    }),
  );
  const brass = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(BRASS), metalness: 1, roughness: 0.16 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.024, 32, 96, Math.PI * 1.6), brass);
  ring.rotation.z = Math.PI * 0.55;
  ring.position.z = 0.068;
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.026, 32, 16), brass);
  dot.position.set(0.075, -0.075, 0.072);
  const led = new THREE.Mesh(
    new THREE.CircleGeometry(0.012, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(BRASS), toneMapped: false }),
  );
  led.position.set(0, -0.17, 0.0655);
  hub.add(tile, ring, dot, led);
  return hub;
}

/** A soft round contact shadow, drawn once. */
function shadowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "rgba(18,23,51,0.45)");
  g.addColorStop(1, "rgba(18,23,51,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

export type HubLayout = "single" | "trio";

export function HubCanvas({ layout = "single", dark = false }: { layout?: HubLayout; dark?: boolean }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = dark ? 1.15 : 1;
    renderer.domElement.setAttribute("aria-hidden", "true");
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = dark ? 0.55 : 0.45;
    const key = new THREE.DirectionalLight(0xffe7c4, dark ? 3.2 : 2.6);
    key.position.set(-2, 3, 3);
    const rim = new THREE.DirectionalLight(dark ? 0x8f9cf0 : 0xe6ebff, dark ? 2.4 : 1.2);
    rim.position.set(3, 1, -2);
    scene.add(key, rim);

    const camera = new THREE.PerspectiveCamera(30, el.clientWidth / el.clientHeight, 0.1, 20);
    camera.position.set(0, 0.05, layout === "trio" ? 2.05 : 1.7);

    const group = new THREE.Group();
    scene.add(group);
    const hubs =
      layout === "trio"
        ? [-0.5, 0, 0.5].map((x, i) => {
            const h = buildHub();
            h.position.set(x, i === 1 ? 0.06 : -0.02, i === 1 ? 0.12 : -0.05);
            h.rotation.y = x * -0.9;
            group.add(h);
            return h;
          })
        : [buildHub()];
    if (layout === "single") group.add(hubs[0]);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(layout === "trio" ? 2 : 0.9, layout === "trio" ? 0.7 : 0.5),
      new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, opacity: dark ? 0.6 : 1 }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -0.33;
    scene.add(shadow);

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointer = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      pointer.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    const clock = new THREE.Clock();
    let raf = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      if (document.hidden) return;
      const t = clock.getElapsedTime();
      pointer.x += (Math.max(-1, Math.min(1, pointer.tx)) - pointer.x) * 0.06;
      pointer.y += (Math.max(-1, Math.min(1, pointer.ty)) - pointer.y) * 0.06;
      // Scroll: the object turns a little as its section passes through the viewport.
      const r = el.getBoundingClientRect();
      const pass = Math.max(-1, Math.min(1, (r.top + r.height / 2) / window.innerHeight - 0.5));
      group.rotation.y = pointer.x * 0.5 + pass * -0.8;
      group.rotation.x = pointer.y * 0.25 + 0.08;
      hubs.forEach((h, i) => {
        h.position.y = (layout === "trio" && i === 1 ? 0.06 : layout === "trio" ? -0.02 : 0) + Math.sin(t * 1.3 + i * 0.9) * 0.025;
        h.rotation.z = Math.sin(t * 0.8 + i) * 0.05;
      });
      renderer.render(scene, camera);
    };
    frame();

    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    });
    ro.observe(el);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onPointer);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          const mat = m.material as THREE.MeshBasicMaterial;
          mat.map?.dispose();
          mat.dispose();
        }
      });
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [layout, dark]);

  return <div ref={host} className="hub3d-canvas" />;
}
