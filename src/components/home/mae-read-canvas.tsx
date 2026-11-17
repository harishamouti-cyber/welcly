"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export type MaeReadHandle = {
  setProgress: (value: number) => void;
};

const MOSS = 0x3c5946;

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

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

function makeTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);
  draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function pageTexture() {
  return makeTexture(1024, 1280, (ctx) => {
    ctx.fillStyle = "#F6F3EC";
    ctx.fillRect(0, 0, 1024, 1280);
    ctx.fillStyle = "#3C5946";
    ctx.fillRect(72, 88, 28, 8);
    ctx.fillStyle = "#5C655D";
    ctx.font = "500 28px Geist, Helvetica, sans-serif";
    ctx.fillText("your-shop.com", 116, 100);
    ctx.fillStyle = "#1A1E1B";
    ctx.font = "italic 96px 'Instrument Serif', Georgia, serif";
    ctx.fillText("Do you ship", 72, 280);
    ctx.fillText("to Canada?", 72, 392);
    ctx.fillStyle = "#5C655D";
    ctx.font = "32px Geist, Helvetica, sans-serif";
    [
      "Yes. We ship across Canada.",
      "Orders before 2pm leave today.",
      "",
      "Hours    10–6, Tue to Sat",
      "Mug      $28",
      "Returns  14 days",
    ].forEach((line, i) => ctx.fillText(line, 72, 520 + i * 56));
  });
}

function widgetTexture() {
  return makeTexture(1024, 680, (ctx) => {
    ctx.fillStyle = "#F3F5F2";
    ctx.fillRect(0, 0, 1024, 680);
    ctx.fillStyle = "#141816";
    ctx.fillRect(0, 0, 1024, 96);
    ctx.fillStyle = "#F3F5F2";
    ctx.font = "italic 46px 'Instrument Serif', Georgia, serif";
    ctx.fillText("Mae", 36, 64);
    ctx.font = "22px Geist, Helvetica, sans-serif";
    ctx.fillText("From your pages", 150, 58);
    roundRect(ctx, 36, 140, 620, 110, 18, "#FFFFFF");
    ctx.fillStyle = "#202820";
    ctx.font = "30px Geist, Helvetica, sans-serif";
    ctx.fillText("Do you ship to Canada?", 64, 206);
    roundRect(ctx, 220, 290, 760, 170, 18, "#E5EFE8");
    ctx.fillStyle = "#202820";
    ctx.font = "28px Geist, Helvetica, sans-serif";
    ctx.fillText("Yes. We ship across Canada.", 252, 356);
    ctx.fillText("Orders before 2pm leave today.", 252, 404);
  });
}

function cardTexture(kicker: string, title: string) {
  return makeTexture(640, 400, (ctx) => {
    ctx.fillStyle = "#F6F3EC";
    ctx.fillRect(0, 0, 640, 400);
    ctx.fillStyle = "#3C5946";
    ctx.fillRect(36, 40, 16, 16);
    ctx.fillStyle = "#5C655D";
    ctx.font = "24px Geist, Helvetica, sans-serif";
    ctx.fillText(kicker, 64, 56);
    ctx.fillStyle = "#1A1E1B";
    ctx.font = "italic 64px 'Instrument Serif', Georgia, serif";
    ctx.fillText(title, 36, 220);
  });
}

export function MaeReadCanvas({
  onReady,
}: {
  onReady: (handle: MaeReadHandle) => void;
}) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x101412);
    scene.fog = new THREE.Fog(0x101412, 7.5, 16);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.85;

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);

    scene.add(new THREE.HemisphereLight(0xf4f1ea, 0x1a201c, 0.45));
    const key = new THREE.DirectionalLight(0xfff1e0, 3.6);
    key.position.set(4.2, 7.2, 3.4);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 22;
    key.shadow.camera.left = -6;
    key.shadow.camera.right = 6;
    key.shadow.camera.top = 6;
    key.shadow.camera.bottom = -6;
    key.shadow.bias = -0.0002;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x9eb8a6, 1.5);
    rim.position.set(-5.5, 3.2, -2.4);
    scene.add(rim);
    const mossLight = new THREE.PointLight(0x7eae8c, 0, 8, 2);
    scene.add(mossLight);

    const stone = new THREE.MeshPhysicalMaterial({
      color: 0xb3ab9d,
      roughness: 0.38,
      metalness: 0.04,
      clearcoat: 0.35,
      clearcoatRoughness: 0.4,
    });
    const metal = new THREE.MeshPhysicalMaterial({
      color: 0xb9bbb6,
      metalness: 0.92,
      roughness: 0.22,
      clearcoat: 0.45,
      clearcoatRoughness: 0.22,
    });
    const inkMetal = new THREE.MeshPhysicalMaterial({
      color: 0x232624,
      metalness: 0.55,
      roughness: 0.42,
    });

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(8, 80),
      new THREE.MeshPhysicalMaterial({
        color: 0x171c19,
        roughness: 0.48,
        metalness: 0.12,
        clearcoat: 0.22,
        clearcoatRoughness: 0.35,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const slab = new THREE.Mesh(new RoundedBoxGeometry(3.6, 0.18, 1.55, 4, 0.04), stone);
    slab.position.set(0.9, 0.78, 0);
    slab.castShadow = true;
    slab.receiveShadow = true;
    scene.add(slab);
    const plinth = new THREE.Mesh(
      new RoundedBoxGeometry(3.2, 0.72, 1.25, 3, 0.03),
      inkMetal,
    );
    plinth.position.set(0.9, 0.34, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const laptop = new THREE.Group();
    const base = new THREE.Mesh(new RoundedBoxGeometry(1.52, 0.07, 1.02, 4, 0.02), metal);
    base.castShadow = true;
    base.receiveShadow = true;
    laptop.add(base);
    const deck = new THREE.Mesh(
      new RoundedBoxGeometry(1.34, 0.012, 0.74, 2, 0.004),
      new THREE.MeshPhysicalMaterial({ color: 0x1a1c1b, roughness: 0.62, metalness: 0.25 }),
    );
    deck.position.y = 0.04;
    laptop.add(deck);
    const screenPivot = new THREE.Group();
    screenPivot.position.set(0, 0.045, -0.48);
    const bezel = new THREE.Mesh(new RoundedBoxGeometry(1.46, 0.96, 0.04, 4, 0.015), metal);
    bezel.position.set(0, 0.5, 0);
    bezel.castShadow = true;
    screenPivot.add(bezel);
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 0.8),
      new THREE.MeshPhysicalMaterial({
        color: 0x101311,
        roughness: 0.12,
        metalness: 0.05,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
      }),
    );
    glass.position.set(0, 0.5, 0.024);
    screenPivot.add(glass);
    const widgetMat = new THREE.MeshBasicMaterial({
      map: widgetTexture(),
      transparent: true,
      opacity: 0,
      toneMapped: false,
    });
    const widget = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.74), widgetMat);
    widget.position.set(0, 0.5, 0.03);
    screenPivot.add(widget);
    screenPivot.rotation.x = -0.22;
    laptop.add(screenPivot);
    laptop.position.set(1.65, 0.9, 0.08);
    laptop.rotation.y = -0.42;
    scene.add(laptop);

    const paperMat = new THREE.MeshPhysicalMaterial({
      map: pageTexture(),
      roughness: 0.72,
      metalness: 0,
      clearcoat: 0.06,
      side: THREE.DoubleSide,
    });
    const page = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.4), paperMat);
    page.castShadow = true;
    const pageGroup = new THREE.Group();
    pageGroup.add(page);
    pageGroup.position.set(0.15, 1.48, 0.35);
    scene.add(pageGroup);

    const fragments: THREE.Mesh[] = [];
    for (let i = 0; i < 8; i += 1) {
      const frag = new THREE.Mesh(
        new THREE.PlaneGeometry(0.26, 0.16),
        paperMat.clone(),
      );
      frag.castShadow = true;
      frag.material.transparent = true;
      pageGroup.add(frag);
      fragments.push(frag);
    }

    const orbMat = new THREE.MeshPhysicalMaterial({
      color: 0x8fb59a,
      metalness: 0,
      roughness: 0.16,
      transmission: 0.62,
      thickness: 1.5,
      ior: 1.4,
      attenuationColor: new THREE.Color(0x1c3b2c),
      attenuationDistance: 0.18,
      clearcoat: 0.6,
      clearcoatRoughness: 0.12,
    });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 64, 48), orbMat);
    orb.castShadow = true;
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 32, 24),
      new THREE.MeshStandardMaterial({
        color: MOSS,
        emissive: new THREE.Color(MOSS),
        emissiveIntensity: 0.2,
        roughness: 0.35,
      }),
    );
    const orbGroup = new THREE.Group();
    orbGroup.add(orb, core);
    orbGroup.scale.setScalar(0.001);
    scene.add(orbGroup);

    const cardMeta = [
      ["A time", "Tuesday, 2pm"],
      ["A miss", "Gift wrap?"],
      ["A lead", "A phone"],
    ];
    const cards = cardMeta.map(([kicker, title], index) => {
      const mesh = new THREE.Mesh(
        new RoundedBoxGeometry(0.52, 0.34, 0.018, 2, 0.008),
        new THREE.MeshPhysicalMaterial({
          map: cardTexture(kicker, title),
          roughness: 0.5,
          clearcoat: 0.25,
        }),
      );
      mesh.castShadow = true;
      mesh.position.set(0.15 + index * 0.42, 0.86, 0.62);
      mesh.rotation.set(-0.55, 0.15 + index * 0.08, 0.04 * index);
      mesh.scale.setScalar(0.001);
      scene.add(mesh);
      return mesh;
    });

    const progress = { value: 0 };
    const pointer = { x: 0, y: 0 };
    const look = new THREE.Vector3();

    const apply = () => {
      const p = progress.value;
      const fold = span(p, 0.05, 0.38);
      const form = span(p, 0.26, 0.55);
      const travel = span(p, 0.48, 0.76);
      const dock = span(p, 0.7, 0.92);
      const settle = span(p, 0.82, 1);

      pageGroup.position.set(
        lerp(0.15, 0.55, fold),
        lerp(1.48, 1.22, fold),
        lerp(0.35, 0.05, fold),
      );
      pageGroup.rotation.set(lerp(-0.12, 0.35, fold), lerp(0.45, -0.2, fold), lerp(0.04, 0.5, fold));
      const pageScale = lerp(1, 0.15, form);
      page.scale.setScalar(pageScale);
      paperMat.transparent = true;
      paperMat.opacity = lerp(1, 0, form);

      fragments.forEach((frag, index) => {
        const angle = (index / fragments.length) * Math.PI * 2;
        const burst = Math.sin(fold * Math.PI);
        frag.position.set(
          Math.cos(angle) * 0.7 * burst,
          Math.sin(angle) * 0.48 * burst,
          Math.sin(angle * 1.7) * 0.25 * burst,
        );
        frag.rotation.set(angle * 0.4, fold * 3, index);
        const fragMat = frag.material as THREE.MeshPhysicalMaterial;
        fragMat.opacity = lerp(0, 1, fold) * lerp(1, 0, form);
        frag.scale.setScalar(lerp(0.4, 1, fold));
      });

      const from = new THREE.Vector3(0.35, 1.35, 0.2);
      const to = new THREE.Vector3(1.25, 1.38, 0.35);
      orbGroup.position.lerpVectors(from, to, travel);
      orbGroup.scale.setScalar(lerp(0.001, 1, form) * lerp(1, 0.18, dock));
      (core.material as THREE.MeshStandardMaterial).emissiveIntensity =
        lerp(0.2, 2.4, form) * lerp(1, 0.35, dock);
      mossLight.position.copy(orbGroup.position);
      mossLight.intensity = lerp(0, 16, form) * lerp(1, 1.4, dock);

      widgetMat.opacity = dock;
      screenPivot.rotation.x = lerp(-0.22, -0.06, dock);

      cards.forEach((card, index) => {
        const shown = smooth(Math.max(0, (settle - index * 0.12) / 0.7));
        card.scale.setScalar(lerp(0.001, 1, shown));
        card.position.y = lerp(0.7, 1.02, shown);
      });

      const camStart = new THREE.Vector3(0.9, 1.42, 4.5);
      const camMid = new THREE.Vector3(0.35, 1.32, 3.4);
      const camEnd = new THREE.Vector3(1.55, 1.32, 3.15);
      const cam = camStart.clone().lerp(camMid, span(p, 0, 0.42)).lerp(camEnd, span(p, 0.42, 1));
      cam.x += pointer.x * 0.16;
      cam.y += pointer.y * 0.08;
      camera.position.copy(cam);
      look.set(lerp(0.55, 1.2, span(p, 0.35, 1)), lerp(1.25, 1.22, span(p, 0.35, 1)), 0);
      camera.lookAt(look);
    };

    const resize = () => {
      const width = el.clientWidth;
      const height = el.clientHeight;
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(el);

    let raf = 0;
    const loop = () => {
      apply();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    loop();

    const onPointer = (event: PointerEvent) => {
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height) return;
      pointer.x = ((event.clientX - box.left) / box.width) * 2 - 1;
      pointer.y = -(((event.clientY - box.top) / box.height) * 2 - 1);
    };
    window.addEventListener("pointermove", onPointer);

    onReady({
      setProgress(value: number) {
        progress.value = clamp01(value);
      },
    });

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("pointermove", onPointer);
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [onReady]);

  return <div className="mae-read-canvas" ref={host} />;
}
