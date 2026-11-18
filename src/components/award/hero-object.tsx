"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

/** Read by the hero: 0 at the top of the page, 1 once the hero has scrolled away. */
export type HeroObjectHandle = { setScroll: (value: number) => void };

// Tokens from WELCLY-DESIGN.md only.
const PAPER = "#F3F5F2";
const INK = "#202820";
const MUTE = "#5C655D";
const LINE = "#D5DAD4";
const ACCENT = "#3C5946";

const PAGES = [
  ["/shipping", "Do you ship", "to Canada?"],
  ["/hours", "Open today", "10 to 6."],
  ["/returns", "Returns within", "30 days."],
  ["/book", "Book a fitting", "Thu 3:30"],
  ["/products/mug", "Stoneware mug", "$28"],
  ["/faq", "Gift wrap?", "Yes, free."],
  ["/about", "A small shop", "since 2014."],
] as const;

function pageTexture(path: string, a: string, b: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, 512, 640);
    ctx.fillStyle = ACCENT;
    ctx.fillRect(40, 48, 14, 14);
    ctx.fillStyle = MUTE;
    ctx.font = "500 22px Geist, Helvetica, sans-serif";
    ctx.fillText(`your-shop.com${path}`, 66, 62);
    ctx.fillStyle = LINE;
    ctx.fillRect(40, 96, 432, 2);
    ctx.fillStyle = INK;
    ctx.font = "italic 64px 'Instrument Serif', Georgia, serif";
    ctx.fillText(a, 40, 210);
    ctx.fillText(b, 40, 280);
    ctx.fillStyle = LINE;
    [360, 396, 432, 468, 504].forEach((y, i) =>
      ctx.fillRect(40, y, i % 2 ? 300 : 410, 12),
    );
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function HeroObject({
  onReady,
}: {
  onReady: (handle: HeroObjectHandle) => void;
}) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let width = el.clientWidth;
    let height = el.clientHeight;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 50);
    camera.position.set(0, 0.2, 9);

    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(3, 5, 4);
    scene.add(key, new THREE.AmbientLight(0xffffff, 0.25));

    const root = new THREE.Group();
    scene.add(root);

    // The counter: a moss slab, the Welcly "open counter" mark in 3D.
    const counterMat = new THREE.MeshPhysicalMaterial({
      color: ACCENT,
      roughness: 0.35,
      metalness: 0.05,
      clearcoat: 0.8,
      clearcoatRoughness: 0.25,
    });
    const counter = new THREE.Mesh(new RoundedBoxGeometry(2.6, 0.34, 1.3, 6, 0.14), counterMat);
    counter.position.y = -1.05;
    root.add(counter);
    const lip = new THREE.Mesh(
      new RoundedBoxGeometry(2.2, 0.08, 1.0, 4, 0.04),
      new THREE.MeshStandardMaterial({ color: PAPER, roughness: 0.6 }),
    );
    lip.position.y = -0.84;
    root.add(lip);

    // Mae: a glass orb with a moss core, resting above the counter.
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.82, 64, 48),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transmission: 1,
        thickness: 1.2,
        roughness: 0.06,
        ior: 1.45,
        envMapIntensity: 1.2,
        attenuationColor: new THREE.Color(ACCENT),
        attenuationDistance: 2.2,
      }),
    );
    orb.position.y = 0.05;
    root.add(orb);
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 32, 24),
      new THREE.MeshStandardMaterial({ color: ACCENT, emissive: new THREE.Color(ACCENT), emissiveIntensity: 0.6, roughness: 0.4 }),
    );
    core.position.copy(orb.position);
    root.add(core);

    // The shop's pages orbit Mae: what she reads is all she knows.
    const orbit = new THREE.Group();
    orbit.position.y = 0.05;
    root.add(orbit);
    const cardGeo = new THREE.PlaneGeometry(0.96, 1.2);
    const cards = PAGES.map(([path, a, b], i) => {
      const map = pageTexture(path, a, b);
      const mesh = new THREE.Mesh(
        cardGeo,
        new THREE.MeshStandardMaterial({ map, roughness: 0.8, side: THREE.DoubleSide }),
      );
      const angle = (i / PAGES.length) * Math.PI * 2;
      mesh.userData = { angle, tilt: (i % 3) * 0.18 - 0.18, bob: i * 0.9 };
      orbit.add(mesh);
      return mesh;
    });

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let scroll = 0;
    let scrollEased = 0;
    const onPointer = (e: PointerEvent) => {
      pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    let visible = true;
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(el);

    const clock = new THREE.Clock();
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      if (!visible || document.hidden) return;
      const t = clock.getElapsedTime();
      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;
      scrollEased += (scroll - scrollEased) * 0.1;

      root.rotation.y = pointer.x * 0.35 + scrollEased * 1.2;
      root.rotation.x = pointer.y * 0.18 + scrollEased * 0.25;
      root.position.y = scrollEased * 1.4;

      const radius = 2.05 + scrollEased * 1.6;
      orbit.rotation.y = t * 0.12;
      cards.forEach((card) => {
        const { angle, tilt, bob } = card.userData as { angle: number; tilt: number; bob: number };
        card.position.set(
          Math.cos(angle) * radius,
          Math.sin(t * 0.8 + bob) * 0.12 + tilt * 2,
          Math.sin(angle) * radius,
        );
        // Each page faces outward so its words are readable as it passes.
        card.rotation.y = -angle + Math.PI / 2;
        card.rotation.z = tilt * 0.4;
      });
      core.scale.setScalar(1 + Math.sin(t * 1.6) * 0.06);
      renderer.render(scene, camera);
    };
    tick();

    const ro = new ResizeObserver(() => {
      width = el.clientWidth;
      height = el.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.position.z = width < 1100 ? 10.5 : 9;
      camera.updateProjectionMatrix();
    });
    ro.observe(el);

    onReady({ setScroll: (v) => (scroll = Math.min(1, Math.max(0, v))) });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onPointer);
      io.disconnect();
      ro.disconnect();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mat = obj.material as THREE.MeshStandardMaterial;
          mat.map?.dispose();
          mat.dispose();
        }
      });
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [onReady]);

  return <div ref={host} className="aw-hero-canvas" aria-hidden="true" />;
}
