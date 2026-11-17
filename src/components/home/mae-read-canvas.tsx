"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

export type MaeReadHandle = {
  setProgress: (value: number) => void;
};

const PAPER = 0xf3f5f2;
const INK = 0x202820;
const MOSS = 0x3c5946;
const MOSS_LIGHT = 0x8fb39a;

function clamp01(n: number) {
  return Math.min(1, Math.max(0, n));
}

function smooth(t: number) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

function span(progress: number, start: number, end: number) {
  return smooth((progress - start) / (end - start));
}

function labelTexture(lines: string[], accent = false) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);
  ctx.fillStyle = "#F7F8F6";
  ctx.fillRect(0, 0, 512, 320);
  ctx.strokeStyle = "#D5DAD4";
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 492, 300);
  ctx.fillStyle = accent ? "#3C5946" : "#5C655D";
  ctx.fillRect(36, 36, 14, 14);
  ctx.font = "22px Inter, Helvetica, sans-serif";
  ctx.fillStyle = "#5C655D";
  ctx.fillText("your-shop.com", 60, 50);
  ctx.fillStyle = "#202820";
  ctx.font = "42px Palatino, Georgia, serif";
  lines.forEach((line, i) => ctx.fillText(line, 36, 130 + i * 52));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function wallTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);
  ctx.fillStyle = "#E7EBE6";
  ctx.fillRect(0, 0, 1024, 640);
  ctx.strokeStyle = "#202820";
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const x = 180 + i * 300;
    ctx.beginPath();
    ctx.moveTo(x - 90, 520);
    ctx.lineTo(x - 90, 280);
    ctx.quadraticCurveTo(x - 90, 120, x, 120);
    ctx.quadraticCurveTo(x + 90, 120, x + 90, 280);
    ctx.lineTo(x + 90, 520);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = "#3C5946";
  ctx.fillRect(430, 250, 160, 220);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function widgetTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);
  ctx.clearRect(0, 0, 256, 320);
  ctx.fillStyle = "#F7F8F6";
  roundRect(ctx, 8, 8, 240, 304, 28);
  ctx.fill();
  ctx.fillStyle = "#3C5946";
  ctx.beginPath();
  ctx.arc(40, 48, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#202820";
  ctx.font = "22px Inter, Helvetica, sans-serif";
  ctx.fillText("Mae", 64, 56);
  ctx.fillStyle = "#E7EBE6";
  roundRect(ctx, 24, 90, 200, 88, 16);
  ctx.fill();
  ctx.fillStyle = "#202820";
  ctx.font = "18px Inter, Helvetica, sans-serif";
  ctx.fillText("Do you ship", 40, 126);
  ctx.fillText("to Canada?", 40, 152);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function MaeReadCanvas({
  onReady,
}: {
  onReady: (handle: MaeReadHandle) => void;
}) {
  const mount = useRef<HTMLDivElement>(null);
  const progress = useRef(0);

  useEffect(() => {
    onReady({
      setProgress(value: number) {
        progress.current = clamp01(value);
      },
    });
  }, [onReady]);

  useEffect(() => {
    const host = mount.current;
    if (!host) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(PAPER, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(PAPER);
    scene.fog = new THREE.Fog(PAPER, 6, 14);

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
    const hemi = new THREE.HemisphereLight(0xf7f8f6, 0x9aa89c, 0.9);
    const key = new THREE.DirectionalLight(0xfff6ea, 1.25);
    key.position.set(3, 5, 4);
    const mossLight = new THREE.PointLight(MOSS_LIGHT, 0, 4);
    scene.add(hemi, key, mossLight);

    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 4.2),
      new THREE.MeshStandardMaterial({ map: wallTexture(), roughness: 1 }),
    );
    wall.position.set(0, 1.7, -2.2);
    scene.add(wall);

    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.12, 1.7),
      new THREE.MeshStandardMaterial({ color: 0xe7ebe6, roughness: 0.85 }),
    );
    counter.position.set(0.2, 0, 0.15);
    scene.add(counter);

    const laptop = new THREE.Group();
    const shell = new THREE.MeshStandardMaterial({
      color: INK,
      roughness: 0.45,
      metalness: 0.15,
    });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.045, 0.82), shell);
    base.position.set(0, 0.08, 0.15);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.78, 0.035), shell);
    lid.position.set(0, 0.48, -0.22);
    lid.rotation.x = -0.18;
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.08, 0.64),
      new THREE.MeshStandardMaterial({
        color: 0xf7f8f6,
        roughness: 0.9,
        emissive: 0x1a241c,
        emissiveIntensity: 0.15,
      }),
    );
    screen.position.set(0, 0.5, -0.19);
    screen.rotation.x = -0.18;
    laptop.add(base, lid, screen);
    laptop.position.set(0.15, 0.06, 0.05);
    scene.add(laptop);

    const pageMat = new THREE.MeshStandardMaterial({
      map: labelTexture(["Shipping", "Do you ship to Canada?"]),
      roughness: 0.92,
    });
    const page = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.74), pageMat);
    scene.add(page);

    const words = ["Hours", "Returns", "$28", "Visit"];
    const bits = words.map((word) => {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.42, 0.26),
        new THREE.MeshStandardMaterial({
          map: labelTexture([word], true),
          roughness: 0.9,
        }),
      );
      scene.add(mesh);
      return mesh;
    });

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 32, 24),
      new THREE.MeshStandardMaterial({
        color: MOSS,
        emissive: MOSS,
        emissiveIntensity: 0.35,
        roughness: 0.35,
      }),
    );
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 24, 16),
      new THREE.MeshBasicMaterial({
        color: MOSS_LIGHT,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      }),
    );
    scene.add(orb, halo);

    const widget = new THREE.Mesh(
      new THREE.PlaneGeometry(0.34, 0.42),
      new THREE.MeshBasicMaterial({
        map: widgetTexture(),
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    scene.add(widget);

    function card(title: string, body: string) {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.7, 0.42),
        new THREE.MeshStandardMaterial({
          map: labelTexture([title, body], true),
          roughness: 0.9,
        }),
      );
      scene.add(mesh);
      return mesh;
    }
    const booking = card("Book", "Tue 10:00");
    const missed = card("Missed", "Blue vase?");
    const lead = card("Lead", "Email");

    const look = new THREE.Vector3();
    const orbHome = new THREE.Vector3(0.72, 1.42, 0.15);
    const orbDock = new THREE.Vector3(0.42, 0.62, 0.22);
    const camFrom = new THREE.Vector3(0.1, 1.9, 3.7);
    const camTo = new THREE.Vector3(0.45, 1.05, 2.45);
    const bitFrom = words.map(
      (_, i) => new THREE.Vector3(-0.4 + i * 0.18, 1.15 - i * 0.05, 0.2),
    );
    const bitTo = new THREE.Vector3(0.55, 1.25, 0.1);
    const cardFrom = [
      new THREE.Vector3(1.7, 0.9, 0.4),
      new THREE.Vector3(-1.4, 1.1, 0.3),
      new THREE.Vector3(1.5, 0.2, 1.2),
    ];
    const cardTo = [
      new THREE.Vector3(1.15, 0.32, 0.45),
      new THREE.Vector3(-0.95, 0.34, 0.35),
      new THREE.Vector3(0.85, 0.28, 0.72),
    ];
    let frame = 0;
    const resize = () => {
      const width = host.clientWidth || 1;
      const height = host.clientHeight || 1;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    let alive = true;
    const tick = () => {
      if (!alive) return;
      frame = requestAnimationFrame(tick);
      const p = progress.current;
      const read = span(p, 0.12, 0.42);
      const dock = span(p, 0.4, 0.68);
      const idle = performance.now() * 0.001;

      page.position.set(-0.85 + read * 0.4, 1.35 - read * 0.2, -0.2);
      page.rotation.set(0, 0.25 - read * 0.4, 0);
      page.scale.setScalar(1 - read * 0.45);
      const pageMatLive = page.material as THREE.MeshStandardMaterial;
      pageMatLive.opacity = 1 - dock;
      pageMatLive.transparent = true;

      bits.forEach((bit, i) => {
        const local = span(p, 0.16 + i * 0.04, 0.46 + i * 0.03);
        bit.position.lerpVectors(bitFrom[i], bitTo, local);
        bit.position.y += Math.sin(idle * 1.4 + i) * 0.02 * (1 - dock);
        bit.lookAt(camera.position);
        const mat = bit.material as THREE.MeshStandardMaterial;
        mat.transparent = true;
        mat.opacity = 1 - dock * 0.85;
      });

      orb.position.lerpVectors(orbHome, orbDock, dock);
      orb.position.y += Math.sin(idle * 1.6) * 0.03 * (1 - dock);
      orb.scale.setScalar(1 - dock * 0.55);
      const orbMat = orb.material as THREE.MeshStandardMaterial;
      orbMat.transparent = true;
      orbMat.opacity = 1 - dock;
      halo.position.copy(orb.position);
      halo.scale.copy(orb.scale).multiplyScalar(1.35);
      const haloMat = halo.material as THREE.MeshBasicMaterial;
      haloMat.opacity = 0.12 + read * 0.2 - dock * 0.22;
      mossLight.position.copy(orb.position);
      mossLight.intensity = 0.4 + read * 2.2;

      widget.position.set(0.48, 0.58, 0.28);
      widget.rotation.x = -0.18;
      const widgetMat = widget.material as THREE.MeshBasicMaterial;
      widgetMat.opacity = dock;

      const cards: [THREE.Mesh, number, THREE.Vector3, THREE.Vector3][] = [
        [booking, 0.66, cardFrom[0], cardTo[0]],
        [missed, 0.76, cardFrom[1], cardTo[1]],
        [lead, 0.86, cardFrom[2], cardTo[2]],
      ];
      cards.forEach(([mesh, at, from, to]) => {
        const t = span(p, at, at + 0.12);
        mesh.position.lerpVectors(from, to, t);
        mesh.rotation.y = (1 - t) * 0.4;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        mat.transparent = true;
        mat.opacity = t;
      });

      camera.position.lerpVectors(camFrom, camTo, span(p, 0, 1));
      look.set(-0.15 + dock * 0.3, 1.25 - dock * 0.7, 0);
      camera.lookAt(look);
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.dispose();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose?.();
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(material)) material.forEach((item) => item.dispose());
        else material?.dispose?.();
      });
      renderer.domElement.remove();
    };
  }, []);

  return <div className="mae-read-canvas" ref={mount} />;
}
