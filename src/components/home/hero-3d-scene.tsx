"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";

/**
 * Interactive Three.js hero sculpture: a studio-lit lacquer, brushed brass,
 * cobalt enamel, and frosted porcelain storefront monolith with orbiting
 * verified source plaques and instanced geometric shards.
 *
 * Driven strictly on GSAP's shared `gsap.ticker`, paused off-screen or when
 * document is hidden, renders a single crisp frame under `prefers-reduced-motion`,
 * and disposes every geometry, material, texture, PMREM target, and renderer.
 */

type RoundedRoundRectCtx = CanvasRenderingContext2D;

function drawRoundRect(
  ctx: RoundedRoundRectCtx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function createFrontCardCanvas(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 800;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  // Porcelain backing
  ctx.fillStyle = "#F1F2F4";
  ctx.fillRect(0, 0, 640, 800);

  // Subtle architectural gridlines on porcelain
  ctx.strokeStyle = "rgba(18, 23, 51, 0.045)";
  ctx.lineWidth = 1;
  for (let gx = 40; gx < 640; gx += 80) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, 800);
    ctx.stroke();
  }
  for (let gy = 40; gy < 800; gy += 80) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(640, gy);
    ctx.stroke();
  }

  // Cobalt enamel header bar
  ctx.fillStyle = "#2438A8";
  ctx.fillRect(0, 0, 640, 126);

  // Brass status mark inside header
  ctx.fillStyle = "#E3B341";
  drawRoundRect(ctx, 44, 42, 42, 42, 21);
  ctx.fill();
  ctx.fillStyle = "#121733";
  ctx.font = '700 22px "Archivo", "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("N", 65, 64);

  // Storefront title
  ctx.textAlign = "left";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '600 26px "Archivo", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText("Northbank Coffee", 104, 52);
  ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
  ctx.font = '500 18px "Geist", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText("Mae  Source-verified", 104, 82);

  // Verified badge pill in header
  ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
  drawRoundRect(ctx, 472, 43, 126, 40, 20);
  ctx.fill();
  ctx.fillStyle = "#E3B341";
  drawRoundRect(ctx, 488, 58, 10, 10, 5);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '600 17px "Geist", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText("Verified", 508, 64);

  // Visitor question bubble
  ctx.fillStyle = "#121733";
  drawRoundRect(ctx, 132, 166, 464, 92, 20);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '500 23px "Geist", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText("Do you ship enamel mugs", 162, 202);
  ctx.fillText("to Canada?", 162, 232);

  // Grounded answer card
  ctx.fillStyle = "#FFFFFF";
  drawRoundRect(ctx, 44, 290, 552, 456, 22);
  ctx.fill();
  ctx.strokeStyle = "#D8DBE3";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#121733";
  ctx.font = '600 28px "Archivo", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText("Yes \u2014 £12 (7\u201310 days).", 76, 344);
  ctx.fillStyle = "#565C75";
  ctx.font = '400 21px "Geist", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText("UK orders over £35 ship free.", 76, 384);
  ctx.fillText("Matches your live /shipping policy.", 76, 414);

  // Embedded product mini-row inside answer card
  ctx.fillStyle = "#F1F2F4";
  drawRoundRect(ctx, 76, 456, 488, 152, 16);
  ctx.fill();
  ctx.strokeStyle = "#D8DBE3";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Illustrated product thumbnail box
  ctx.fillStyle = "#121733";
  drawRoundRect(ctx, 98, 478, 108, 108, 14);
  ctx.fill();
  ctx.fillStyle = "#2438A8";
  drawRoundRect(ctx, 126, 502, 52, 60, 10);
  ctx.fill();
  ctx.fillStyle = "#E3B341";
  drawRoundRect(ctx, 124, 498, 56, 10, 5);
  ctx.fill();

  // Product copy
  ctx.fillStyle = "#121733";
  ctx.font = '600 24px "Archivo", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText("Enamel mug", 228, 510);
  ctx.fillStyle = "#565C75";
  ctx.font = '400 19px "Geist", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText("350ml  Navy  In stock", 228, 544);
  ctx.fillStyle = "#2438A8";
  ctx.font = '700 24px "Archivo", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText("£14.00", 228, 578);

  // In-card Add button pill
  ctx.fillStyle = "#2438A8";
  drawRoundRect(ctx, 452, 512, 92, 42, 21);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '600 18px "Geist", "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = "center";
  ctx.fillText("Add", 498, 534);
  ctx.textAlign = "left";

  // Verbatim source footer pill
  ctx.fillStyle = "#F1F2F4";
  drawRoundRect(ctx, 76, 636, 488, 72, 16);
  ctx.fill();
  ctx.fillStyle = "#E3B341";
  drawRoundRect(ctx, 98, 661, 22, 22, 11);
  ctx.fill();
  ctx.fillStyle = "#2438A8";
  ctx.font = '600 20px "Geist", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText("Source: /shipping", 136, 672);
  ctx.textAlign = "right";
  ctx.fillStyle = "#121733";
  ctx.font = '700 22px "Archivo", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText("100%", 540, 672);

  return canvas;
}

function createBackPlateCanvas(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.fillStyle = "#2438A8";
  ctx.fillRect(0, 0, 512, 640);

  ctx.strokeStyle = "rgba(227, 179, 65, 0.35)";
  ctx.lineWidth = 2;
  drawRoundRect(ctx, 28, 28, 456, 584, 18);
  ctx.stroke();

  ctx.fillStyle = "#E3B341";
  drawRoundRect(ctx, 226, 226, 60, 60, 30);
  ctx.fill();
  ctx.fillStyle = "#121733";
  ctx.font = '700 30px "Archivo", "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("W", 256, 257);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = '600 32px "Archivo", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText("WELCLY", 256, 336);
  ctx.fillStyle = "rgba(241, 242, 244, 0.78)";
  ctx.font = '500 18px "Geist", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText("0.0% MADE-UP FACTS", 256, 374);

  return canvas;
}

function createPlaqueCanvas(pathLabel: string, detailLabel: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, 384, 160);

  ctx.strokeStyle = "#D8DBE3";
  ctx.lineWidth = 3;
  drawRoundRect(ctx, 4, 4, 376, 152, 16);
  ctx.stroke();

  // Accent bar left
  ctx.fillStyle = "#2438A8";
  drawRoundRect(ctx, 24, 30, 8, 100, 4);
  ctx.fill();

  ctx.fillStyle = "#2438A8";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = '700 24px "Archivo", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText(pathLabel, 48, 56);

  ctx.fillStyle = "#121733";
  ctx.font = '500 22px "Geist", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText(detailLabel, 48, 104);

  return canvas;
}

export function Hero3DScene() {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const container = canvasWrapRef.current;
    const shell = hostRef.current;
    if (!container || !shell) return;

    // WebGL availability guard
    let canWebGL = false;
    try {
      const probe = document.createElement("canvas");
      canWebGL = Boolean(probe.getContext("webgl2") || probe.getContext("webgl"));
    } catch {
      canWebGL = false;
    }
    if (!canWebGL) {
      queueMicrotask(() => setFallback(true));
      return;
    }

    let disposed = false;
    let cleanupFn: (() => void) | null = null;

    (async () => {
      try {
        const THREE = await import("three");
        const { RoomEnvironment } = await import(
          "three/examples/jsm/environments/RoomEnvironment.js"
        );
        const { RoundedBoxGeometry } = await import(
          "three/examples/jsm/geometries/RoundedBoxGeometry.js"
        );
        if (disposed) return;

        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const isMobile = window.innerWidth < 768;
        const dprCap = isMobile ? 1.5 : 2;

        const renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.12;
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        renderer.domElement.style.display = "block";
        container.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 40);
        camera.position.set(0, 0.08, 6.2);

        // Real studio HDRI reflection environment
        const pmrem = new THREE.PMREMGenerator(renderer);
        const roomEnv = new RoomEnvironment();
        const envRT = pmrem.fromScene(roomEnv, 0.04);
        scene.environment = envRT.texture;
        roomEnv.dispose();
        pmrem.dispose();

        // 3-point architectural lighting
        const keyLight = new THREE.DirectionalLight(0xfff9ee, 1.85);
        keyLight.position.set(4.5, 5.5, 5.2);
        scene.add(keyLight);

        const cobaltRim = new THREE.PointLight(0x3b5bff, 5.5, 16);
        cobaltRim.position.set(-4.2, -1.6, 3.2);
        scene.add(cobaltRim);

        const brassRim = new THREE.PointLight(0xe3b341, 3.6, 14);
        brassRim.position.set(3.8, -2.4, 2.8);
        scene.add(brassRim);

        // Disposable resource trackers
        const geometries: Array<{ dispose: () => void }> = [];
        const materials: Array<{ dispose: () => void }> = [];
        const textures: Array<{ dispose: () => void }> = [];

        const trackGeo = <T extends { dispose: () => void }>(g: T): T => {
          geometries.push(g);
          return g;
        };
        const trackMat = <T extends { dispose: () => void }>(m: T): T => {
          materials.push(m);
          return m;
        };
        const trackTex = <T extends { dispose: () => void }>(t: T): T => {
          textures.push(t);
          return t;
        };

        const rootGroup = new THREE.Group();
        rootGroup.rotation.set(0.08, -0.26, -0.04);
        scene.add(rootGroup);

        // 1. Lacquer ink chassis
        const chassisGeo = trackGeo(new RoundedBoxGeometry(1.92, 2.34, 0.34, 6, 0.14));
        const chassisMat = trackMat(
          new THREE.MeshPhysicalMaterial({
            color: 0x121733,
            metalness: 0.25,
            roughness: 0.16,
            clearcoat: 1.0,
            clearcoatRoughness: 0.08,
            envMapIntensity: 1.35,
          }),
        );
        const chassisMesh = new THREE.Mesh(chassisGeo, chassisMat);
        rootGroup.add(chassisMesh);

        // 2. Machined brass precision bezel
        const bezelGeo = trackGeo(new RoundedBoxGeometry(1.74, 2.16, 0.365, 5, 0.1));
        const brassMat = trackMat(
          new THREE.MeshPhysicalMaterial({
            color: 0xe3b341,
            metalness: 0.92,
            roughness: 0.22,
            clearcoat: 0.4,
            envMapIntensity: 1.5,
          }),
        );
        const bezelMesh = new THREE.Mesh(bezelGeo, brassMat);
        rootGroup.add(bezelMesh);

        // 3. Front crisp high-DPI verified card plane
        const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        const frontTex = trackTex(new THREE.CanvasTexture(createFrontCardCanvas()));
        frontTex.colorSpace = THREE.SRGBColorSpace;
        frontTex.anisotropy = maxAniso;
        const frontMat = trackMat(
          new THREE.MeshPhysicalMaterial({
            map: frontTex,
            roughness: 0.22,
            metalness: 0.04,
            clearcoat: 0.7,
            clearcoatRoughness: 0.12,
          }),
        );
        const frontPlaneGeo = trackGeo(new THREE.PlaneGeometry(1.58, 1.98));
        const frontPlane = new THREE.Mesh(frontPlaneGeo, frontMat);
        frontPlane.position.z = 0.186;
        rootGroup.add(frontPlane);

        // 4. Back engraved cobalt enamel plate (finished from every spin angle)
        const backTex = trackTex(new THREE.CanvasTexture(createBackPlateCanvas()));
        backTex.colorSpace = THREE.SRGBColorSpace;
        backTex.anisotropy = maxAniso;
        const backMat = trackMat(
          new THREE.MeshPhysicalMaterial({
            map: backTex,
            roughness: 0.14,
            metalness: 0.12,
            clearcoat: 1.0,
            clearcoatRoughness: 0.08,
          }),
        );
        const backPlane = new THREE.Mesh(frontPlaneGeo, backMat);
        backPlane.position.z = -0.186;
        backPlane.rotation.y = Math.PI;
        rootGroup.add(backPlane);

        // 5. Three orbiting frosted porcelain/glass verified source plaques
        const plaqueSpecs = [
          {
            pos: [-1.22, 0.78, 0.52] as const,
            rot: [0.04, 0.28, -0.05] as const,
            path: "/shipping",
            detail: "Canada £12  7\u201310d",
            phase: 0,
          },
          {
            pos: [1.22, -0.44, 0.58] as const,
            rot: [-0.04, -0.26, 0.04] as const,
            path: "/catalog",
            detail: "Enamel mug  £14",
            phase: 2.1,
          },
          {
            pos: [1.08, 0.86, -0.34] as const,
            rot: [0.06, -0.34, 0.02] as const,
            path: "/returns",
            detail: "14-day returns",
            phase: 4.2,
          },
        ];

        const plaqueGeo = trackGeo(new RoundedBoxGeometry(1.06, 0.44, 0.045, 4, 0.022));
        const plaqueFaceGeo = trackGeo(new THREE.PlaneGeometry(0.98, 0.38));
        const pinGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.06, 12));
        const glassMat = trackMat(
          new THREE.MeshPhysicalMaterial({
            color: 0xf4f6fa,
            metalness: 0.04,
            roughness: 0.14,
            clearcoat: 0.9,
            transmission: 0.22,
            ior: 1.45,
            thickness: 0.16,
          }),
        );

        const plaques: Array<{
          group: InstanceType<typeof THREE.Group>;
          basePos: readonly [number, number, number];
          baseRot: readonly [number, number, number];
          phase: number;
        }> = [];

        for (const spec of plaqueSpecs) {
          const pGroup = new THREE.Group();
          pGroup.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
          pGroup.rotation.set(spec.rot[0], spec.rot[1], spec.rot[2]);

          const body = new THREE.Mesh(plaqueGeo, glassMat);
          pGroup.add(body);

          const tex = trackTex(
            new THREE.CanvasTexture(createPlaqueCanvas(spec.path, spec.detail)),
          );
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = maxAniso;
          const pFaceMat = trackMat(
            new THREE.MeshStandardMaterial({
              map: tex,
              roughness: 0.28,
              metalness: 0.02,
            }),
          );
          const pFace = new THREE.Mesh(plaqueFaceGeo, pFaceMat);
          pFace.position.z = 0.024;
          pGroup.add(pFace);

          const pin = new THREE.Mesh(pinGeo, brassMat);
          pin.rotation.x = Math.PI / 2;
          pin.position.set(0.42, 0.14, 0.01);
          pGroup.add(pin);

          rootGroup.add(pGroup);
          plaques.push({
            group: pGroup,
            basePos: spec.pos,
            baseRot: spec.rot,
            phase: spec.phase,
          });
        }

        // 6. Two machined brass orbital rings
        const ringOuterGeo = trackGeo(new THREE.TorusGeometry(1.78, 0.012, 16, 96));
        const ringInnerGeo = trackGeo(new THREE.TorusGeometry(2.08, 0.008, 12, 96));
        const ring1 = new THREE.Mesh(ringOuterGeo, brassMat);
        ring1.rotation.set(Math.PI * 0.38, Math.PI * 0.14, 0);
        rootGroup.add(ring1);

        const ring2 = new THREE.Mesh(ringInnerGeo, brassMat);
        ring2.rotation.set(-Math.PI * 0.34, Math.PI * 0.26, 0.3);
        rootGroup.add(ring2);

        // 7. 72 Instanced ambient micro-shards (1 draw call)
        const shardCount = 72;
        const shardGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.036, 0.036));
        const shardMat = trackMat(
          new THREE.MeshStandardMaterial({
            roughness: 0.35,
            metalness: 0.65,
          }),
        );
        const shards = new THREE.InstancedMesh(shardGeo, shardMat, shardCount);
        const dummy = new THREE.Object3D();
        const shardPalette = [
          new THREE.Color(0xe3b341),
          new THREE.Color(0x4d68ff),
          new THREE.Color(0xf1f2f4),
        ];

        for (let i = 0; i < shardCount; i++) {
          const theta = (i * 2.39996) % (Math.PI * 2);
          const phi = Math.acos(1 - (2 * (i + 0.5)) / shardCount);
          const radius = 2.35 + ((i * 37) % 100) / 100;
          const scale = 0.65 + ((i * 19) % 10) * 0.08;

          dummy.position.setFromSphericalCoords(radius, phi, theta);
          dummy.rotation.set(theta, phi, i);
          dummy.scale.setScalar(scale);
          dummy.updateMatrix();
          shards.setMatrixAt(i, dummy.matrix);
          shards.setColorAt(i, shardPalette[i % shardPalette.length]);
        }
        shards.instanceMatrix.needsUpdate = true;
        if (shards.instanceColor) shards.instanceColor.needsUpdate = true;
        scene.add(shards);

        // Sizing helper
        const resize = () => {
          const w = Math.max(1, container.clientWidth);
          const h = Math.max(1, container.clientHeight);
          camera.aspect = w / h;
          // Frame comfortably on narrower mobile heights
          camera.position.z = w < 460 ? 7.35 : 6.0;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h, false);
        };
        resize();

        const ro = new ResizeObserver(resize);
        ro.observe(container);

        // Render one crisp initial frame immediately
        renderer.render(scene, camera);

        // Reduced motion: stop after crisp static frame
        if (reduced) {
          cleanupFn = () => {
            ro.disconnect();
            geometries.forEach((g) => g.dispose());
            materials.forEach((m) => m.dispose());
            textures.forEach((t) => t.dispose());
            envRT.dispose();
            renderer.dispose();
            renderer.domElement.remove();
          };
          return;
        }

        // Interaction + Scroll + Shared gsap.ticker state
        let isVisible = true;
        const io = new IntersectionObserver(
          ([entry]) => {
            isVisible = Boolean(entry?.isIntersecting);
          },
          { rootMargin: "120px" },
        );
        io.observe(shell);

        const targetPointer = { x: 0, y: 0 };
        const dampedPointer = { x: 0, y: 0 };
        const drag = { active: false, lastX: 0, lastY: 0, rotX: 0, rotY: 0, velX: 0, velY: 0 };

        const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
        const onPointerMoveWindow = (e: PointerEvent) => {
          if (!finePointer) return;
          targetPointer.x = (e.clientX / window.innerWidth - 0.5) * 2;
          targetPointer.y = (e.clientY / window.innerHeight - 0.5) * 2;
        };
        window.addEventListener("pointermove", onPointerMoveWindow, { passive: true });

        const onPointerDownCanvas = (e: PointerEvent) => {
          drag.active = true;
          drag.lastX = e.clientX;
          drag.lastY = e.clientY;
        };
        const onPointerMoveCanvas = (e: PointerEvent) => {
          if (!drag.active) return;
          const dx = e.clientX - drag.lastX;
          const dy = e.clientY - drag.lastY;
          drag.lastX = e.clientX;
          drag.lastY = e.clientY;
          drag.velY = dx * 0.0085;
          drag.velX = dy * 0.0065;
          drag.rotY += drag.velY;
          drag.rotX = Math.max(-0.55, Math.min(0.55, drag.rotX + drag.velX));
        };
        const onPointerUpCanvas = () => {
          drag.active = false;
        };

        const domEl = renderer.domElement;
        domEl.addEventListener("pointerdown", onPointerDownCanvas);
        window.addEventListener("pointermove", onPointerMoveCanvas, { passive: true });
        window.addEventListener("pointerup", onPointerUpCanvas);

        const tick = (time: number) => {
          if (disposed || !isVisible || document.hidden) return;
          const ratio = Math.min(2.5, gsap.ticker.deltaRatio());
          const damp = 1 - Math.pow(0.91, ratio);

          dampedPointer.x += (targetPointer.x - dampedPointer.x) * damp;
          dampedPointer.y += (targetPointer.y - dampedPointer.y) * damp;

          if (!drag.active) {
            drag.rotY += drag.velY;
            drag.rotX = Math.max(-0.55, Math.min(0.55, drag.rotX + drag.velX));
            drag.velX *= Math.pow(0.92, ratio);
            drag.velY *= Math.pow(0.92, ratio);
          }

          const scrollYaw = Math.min(0.95, window.scrollY * 0.0011);
          const scrollPitch = Math.min(0.24, window.scrollY * 0.00025);
          const idleSwayY = Math.sin(time * 0.55) * 0.08;
          const idleBob = Math.sin(time * 0.9) * 0.05;

          rootGroup.position.y = idleBob;
          rootGroup.rotation.y =
            -0.24 + idleSwayY + dampedPointer.x * 0.34 + drag.rotY + scrollYaw;
          rootGroup.rotation.x =
            0.07 - dampedPointer.y * 0.22 + drag.rotX + scrollPitch;

          for (const p of plaques) {
            const wave = Math.sin(time * 0.95 + p.phase);
            p.group.position.set(
              p.basePos[0] + dampedPointer.x * 0.08,
              p.basePos[1] + wave * 0.05 - dampedPointer.y * 0.06,
              p.basePos[2],
            );
            p.group.rotation.set(
              p.baseRot[0] - dampedPointer.y * 0.08,
              p.baseRot[1] + dampedPointer.x * 0.1,
              p.baseRot[2] + wave * 0.025,
            );
          }

          ring1.rotation.z = time * 0.16;
          ring2.rotation.z = -time * 0.12;
          shards.rotation.y = time * 0.035 + scrollYaw * 0.2;

          renderer.render(scene, camera);
        };

        gsap.ticker.add(tick);

        cleanupFn = () => {
          gsap.ticker.remove(tick);
          io.disconnect();
          ro.disconnect();
          window.removeEventListener("pointermove", onPointerMoveWindow);
          domEl.removeEventListener("pointerdown", onPointerDownCanvas);
          window.removeEventListener("pointermove", onPointerMoveCanvas);
          window.removeEventListener("pointerup", onPointerUpCanvas);
          geometries.forEach((g) => g.dispose());
          materials.forEach((m) => m.dispose());
          textures.forEach((t) => t.dispose());
          envRT.dispose();
          renderer.dispose();
          renderer.domElement.remove();
        };
      } catch {
        if (!disposed) setFallback(true);
      }
    })();

    return () => {
      disposed = true;
      cleanupFn?.();
    };
  }, []);

  return (
    <div className="hero-3d-shell" ref={hostRef}>
      <div className="hero-3d-glow" aria-hidden="true" />
      {fallback ? (
        <div className="hero-3d-fallback" aria-hidden="true">
          <div className="hero-3d-fallback-card">
            <div className="hero-3d-fallback-head">
              <strong>Northbank Coffee</strong>
              <span>Verified</span>
            </div>
            <p className="hero-3d-fallback-q">Do you ship enamel mugs to Canada?</p>
            <p className="hero-3d-fallback-a">
              Yes — £12 (7–10 days). Enamel mug (£14.00) is in stock.
            </p>
            <span className="hero-3d-fallback-src">Source: /shipping · 100%</span>
          </div>
        </div>
      ) : (
        <div
          className="hero-3d-canvas"
          ref={canvasWrapRef}
          aria-hidden="true"
        />
      )}
      <div className="hero-3d-caption" aria-hidden="true">
        <span>Northbank Coffee  3D Artifact</span>
        <span>Move or drag to inspect</span>
      </div>
    </div>
  );
}
