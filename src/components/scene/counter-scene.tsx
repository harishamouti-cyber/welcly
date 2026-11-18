"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { CSS3DRenderer, CSS3DObject } from "three/addons/renderers/CSS3DRenderer.js";

/** The story writes scroll progress (0–1) here; the render loop reads it every frame. */
export type ProgressRef = { current: number };

/** Progress after which the laptop screen becomes a real, typeable chat. */
export const INTERACTIVE_AT = 0.93;
/** Progress at which the hub clicks into the dock (the bell rings here). */
const DOCK_AT = 0.6;

// WELCLY-DESIGN.md v2 tokens. Lighting tints them; no other base colours.
const C = {
  paper: "#F1F2F4",
  ink: "#121733",
  mute: "#565C75",
  line: "#D8DBE3",
  raised: "#FFFFFF",
  enamel: "#2438A8",
  brass: "#E3B341",
};

const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const smooth = (t: number) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
const span = (p: number, a: number, b: number) => smooth((p - a) / (b - a));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Camera keys: [progress, position, target]. Close-ups keep the laptop right of the copy. */
const KEYS: [number, THREE.Vector3, THREE.Vector3][] = [
  [0, new THREE.Vector3(3.2, 3.1, 9.4), new THREE.Vector3(-1.3, 1.6, -1.4)],
  [0.16, new THREE.Vector3(2.0, 1.95, 2.9), new THREE.Vector3(0.25, 1.45, -0.95)],
  [0.34, new THREE.Vector3(1.7, 1.9, 2.8), new THREE.Vector3(0.2, 1.42, -0.95)],
  [0.55, new THREE.Vector3(3.6, 2.5, 5.2), new THREE.Vector3(0.4, 1.35, -0.9)],
  [0.72, new THREE.Vector3(2.0, 1.95, 2.9), new THREE.Vector3(0.25, 1.45, -0.95)],
  [0.86, new THREE.Vector3(4.2, 2.7, 6.4), new THREE.Vector3(0.6, 1.7, -0.8)],
  [0.95, new THREE.Vector3(1.78, 1.7, 1.78), new THREE.Vector3(0.62, 1.5, -1.0)],
  [1, new THREE.Vector3(1.78, 1.7, 1.78), new THREE.Vector3(0.62, 1.5, -1.0)],
];

function cameraAt(p: number, pos: THREE.Vector3, target: THREE.Vector3) {
  let i = 0;
  while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++;
  const [p0, a0, t0] = KEYS[i];
  const [p1, a1, t1] = KEYS[i + 1];
  const t = smooth((p - p0) / (p1 - p0));
  pos.lerpVectors(a0, a1, t);
  target.lerpVectors(t0, t1, t);
}

/* ---------- Procedural surfaces (canvas, tokens only) ---------- */

function canvasTexture(size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void, repeat = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  draw(ctx, size);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 16;
  return t;
}

function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

/** Porcelain marble for the counter top: soft grey veins. */
function marble() {
  return canvasTexture(2048, (ctx, s) => {
    ctx.fillStyle = C.raised;
    ctx.fillRect(0, 0, s, s);
    const rnd = rng(7);
    for (let i = 0; i < 26; i++) {
      ctx.beginPath();
      let x = rnd() * s;
      let y = rnd() * s;
      ctx.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        const nx = x + (rnd() - 0.3) * s * 0.4;
        const ny = y + (rnd() - 0.5) * s * 0.25;
        ctx.quadraticCurveTo((x + nx) / 2 + (rnd() - 0.5) * 120, (y + ny) / 2 + (rnd() - 0.5) * 120, nx, ny);
        x = nx;
        y = ny;
      }
      ctx.strokeStyle = i % 3 ? C.line : C.mute;
      ctx.globalAlpha = i % 3 ? 0.55 : 0.12;
      ctx.lineWidth = 1 + rnd() * (i % 3 ? 3 : 1.5);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
}

/** Large stone floor tiles with fine grout. */
function floorTiles() {
  return canvasTexture(
    2048,
    (ctx, s) => {
      const n = 4;
      const cell = s / n;
      const rnd = rng(11);
      for (let x = 0; x < n; x++)
        for (let y = 0; y < n; y++) {
          ctx.fillStyle = (x + y) % 2 ? C.line : C.paper;
          ctx.fillRect(x * cell, y * cell, cell, cell);
          ctx.globalAlpha = 0.06;
          for (let k = 0; k < 400; k++) {
            ctx.fillStyle = k % 2 ? C.mute : C.raised;
            ctx.fillRect(x * cell + rnd() * cell, y * cell + rnd() * cell, 2, 2);
          }
          ctx.globalAlpha = 1;
        }
      ctx.strokeStyle = C.mute;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 3;
      for (let i = 0; i <= n; i++) {
        ctx.beginPath();
        ctx.moveTo(i * cell, 0);
        ctx.lineTo(i * cell, s);
        ctx.moveTo(0, i * cell);
        ctx.lineTo(s, i * cell);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
    6,
  );
}

/** A soft beam used for the light shafts (additive). */
function shaftTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.35, "rgba(255,255,255,1)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  const h = ctx.createLinearGradient(0, 0, 64, 0);
  h.addColorStop(0, "rgba(0,0,0,1)");
  h.addColorStop(0.5, "rgba(0,0,0,0)");
  h.addColorStop(1, "rgba(0,0,0,1)");
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = h;
  ctx.fillRect(0, 0, 64, 256);
  return new THREE.CanvasTexture(canvas);
}

/* ---------- Screen texture: the shop's site, then Welcly, then the chat ---------- */

type ScreenState = { mode: "site" | "paste" | "read" | "wait" | "chat"; n: number };

const PAGES = ["Home", "Shipping and delivery", "Opening hours", "Returns", "Stoneware mug", "Visit the shop"];
const URL = "stillroom.example";
const SCALE = 2; // drawn at 2x for a crisp 2048px texture

function drawScreen(ctx: CanvasRenderingContext2D, s: ScreenState, display: string, sans: string) {
  const W = 1024;
  const H = 640;
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  const f = (w: number, size: number, fam = sans) => `${w} ${size}px ${fam}`;
  const rr = (x: number, y: number, w: number, h: number, r: number | number[], fill: string) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  ctx.fillStyle = C.raised;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = C.ink;
  ctx.font = f(700, 26, display);
  ctx.fillText("The Stillroom", 48, 62);
  ctx.font = f(500, 17);
  ctx.fillStyle = C.mute;
  ["Shop", "Visit", "Shipping", "Journal"].forEach((t, i) => ctx.fillText(t, 600 + i * 96, 60));
  rr(48, 100, 928, 250, 12, C.line);
  ctx.globalAlpha = 0.6;
  for (let i = 0; i < 5; i++) rr(96 + i * 172, 160, 140, 140, 70, C.raised);
  ctx.globalAlpha = 1;
  ctx.fillStyle = C.ink;
  ctx.font = f(700, 50, display);
  ctx.fillText("Good things.", 48, 420);
  ctx.fillText("For everyday.", 48, 478);
  ctx.font = f(400, 20);
  ctx.fillStyle = C.mute;
  ctx.fillText("Open Tuesday to Saturday, 10 to 6. We ship to the UK and Canada.", 48, 528);
  rr(48, 560, 170, 48, 24, C.ink);
  ctx.fillStyle = C.raised;
  ctx.font = f(600, 18);
  ctx.fillText("Shop the mugs", 76, 591);

  if (s.mode === "site") return;

  ctx.fillStyle = "rgba(18,23,51,0.55)";
  ctx.fillRect(0, 0, W, H);

  if (s.mode === "paste" || s.mode === "read") {
    rr(192, 120, 640, 400, 16, C.raised);
    ctx.fillStyle = C.enamel;
    ctx.font = f(700, 22, display);
    ctx.fillText("Welcly", 232, 172);
    ctx.fillStyle = C.mute;
    ctx.font = f(500, 16);
    ctx.fillText(s.mode === "paste" ? "Create a chatbot" : `Reading ${URL}`, 232, 204);
  }
  if (s.mode === "paste") {
    rr(232, 236, 560, 64, 32, C.paper);
    ctx.fillStyle = C.mute;
    ctx.font = f(400, 22);
    ctx.fillText("https://", 260, 276);
    ctx.fillStyle = C.ink;
    ctx.fillText(URL.slice(0, s.n), 352, 276);
    const w = ctx.measureText(URL.slice(0, s.n)).width;
    ctx.fillRect(354 + w, 256, 2, 28);
    rr(232, 324, 200, 56, 28, s.n >= URL.length ? C.enamel : C.mute);
    ctx.fillStyle = C.raised;
    ctx.font = f(600, 18);
    ctx.fillText("Create chatbot", 266, 358);
    ctx.fillStyle = C.mute;
    ctx.font = f(400, 15);
    ctx.fillText("Public pages on this host only.", 232, 430);
  }
  if (s.mode === "read") {
    rr(232, 224, 560, 6, 3, C.line);
    rr(232, 224, (560 * s.n) / PAGES.length, 6, 3, C.enamel);
    PAGES.forEach((t, i) => {
      const y = 270 + i * 40;
      const done = i < s.n;
      ctx.beginPath();
      ctx.arc(244, y - 6, 9, 0, Math.PI * 2);
      ctx.fillStyle = done ? C.enamel : C.line;
      ctx.fill();
      ctx.fillStyle = done ? C.ink : C.mute;
      ctx.font = f(500, 18);
      ctx.fillText(t, 268, y);
    });
  }
  if (s.mode === "wait") {
    ctx.fillStyle = C.raised;
    ctx.font = f(700, 34, display);
    ctx.fillText("6 pages read.", 72, 300);
    ctx.font = f(400, 20);
    ctx.fillText("Your chatbot is ready to go live.", 72, 340);
  }
  if (s.mode === "chat") {
    ctx.fillStyle = "rgba(18,23,51,0.25)";
    ctx.fillRect(0, 0, W, H);
    rr(560, 40, 420, 560, 16, C.paper);
    rr(560, 40, 420, 90, [16, 16, 0, 0], C.enamel);
    ctx.beginPath();
    ctx.arc(604, 85, 20, 0, Math.PI * 2);
    ctx.fillStyle = C.brass;
    ctx.fill();
    ctx.fillStyle = C.ink;
    ctx.font = f(700, 20, display);
    ctx.fillText("M", 596, 92);
    ctx.fillStyle = C.raised;
    ctx.font = f(600, 20);
    ctx.fillText("Mae", 638, 80);
    ctx.font = f(400, 14);
    ctx.fillText("Answers from stillroom.example", 638, 102);
    const bubble = (y: number, text: string[], me: boolean, extra?: string) => {
      ctx.font = f(400, 17);
      const w = Math.max(...text.map((t) => ctx.measureText(t).width)) + 36;
      const h = text.length * 24 + 24 + (extra ? 26 : 0);
      const x = me ? 956 - w : 584;
      rr(x, y, w, h, 14, me ? C.ink : C.raised);
      ctx.fillStyle = me ? C.raised : C.ink;
      text.forEach((t, i) => ctx.fillText(t, x + 18, y + 32 + i * 24));
      if (extra) {
        ctx.fillStyle = C.enamel;
        ctx.font = f(500, 14);
        ctx.fillText(extra, x + 18, y + h - 16);
      }
      return y + h + 14;
    };
    let y = 150;
    if (s.n >= 1) y = bubble(y, ["Do you ship to Canada?"], true);
    if (s.n >= 2) y = bubble(y, ["Yes. We ship across the United", "Kingdom and to Canada."], false, "Source: /shipping");
    if (s.n >= 3) y = bubble(y, ["Is the mug dishwasher safe?"], true);
    if (s.n >= 4) bubble(y, ["Yes, our stoneware mugs are", "dishwasher safe. $28."], false, "Stoneware mug");
    rr(584, 540, 372, 44, 22, C.raised);
    ctx.fillStyle = C.mute;
    ctx.font = f(400, 16);
    ctx.fillText("Ask a question", 606, 568);
  }
}

function cardTexture(title: string, line: string, tag: string, accent: boolean, display: string, sans: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 448;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(2, 2);
  ctx.beginPath();
  ctx.roundRect(0, 0, 512, 224, 24);
  ctx.fillStyle = C.raised;
  ctx.fill();
  ctx.font = `600 20px ${sans}`;
  const tw = ctx.measureText(tag).width;
  ctx.beginPath();
  ctx.roundRect(32, 32, tw + 40, 40, 20);
  ctx.fillStyle = accent ? C.enamel : C.paper;
  ctx.fill();
  ctx.fillStyle = accent ? C.raised : C.ink;
  ctx.fillText(tag, 52, 59);
  ctx.fillStyle = C.ink;
  ctx.font = `700 34px ${display}`;
  ctx.fillText(title, 32, 128);
  ctx.fillStyle = C.mute;
  ctx.font = `400 22px ${sans}`;
  ctx.fillText(line, 32, 176);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}

/** A soft service-bell "ding", synthesised. Plays only when the visitor turned sound on. */
function ringBell() {
  try {
    if (localStorage.getItem("welcly-sounds") !== "1") return;
    const ctx = new AudioContext();
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.value = 0.05;
    master.connect(ctx.destination);
    [1, 2.76, 5.4].forEach((ratio, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = 1760 * ratio;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime([1, 0.35, 0.12][i], now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + [1.8, 0.9, 0.4][i]);
      o.connect(g);
      g.connect(master);
      o.start(now);
      o.stop(now + 2);
    });
    window.setTimeout(() => void ctx.close(), 2200);
  } catch {
    /* audio blocked or unsupported */
  }
}

export function CounterScene({
  progress: source,
  still = false,
  screen,
  onFirstFrame,
}: {
  progress: ProgressRef;
  still?: boolean;
  /** Real DOM rendered onto the laptop screen at the end of the story (live mode only). */
  screen?: React.ReactNode;
  onFirstFrame?: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  // Created once on the client (this component is loaded with ssr: false); the chat is portalled into it.
  const [screenEl] = useState<HTMLDivElement | null>(() =>
    typeof document === "undefined" ? null : document.createElement("div"),
  );

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const rootStyle = getComputedStyle(document.documentElement);
    const display = rootStyle.getPropertyValue("--font-display").trim() || "Arial";
    const sans = rootStyle.getPropertyValue("--font-sans").trim() || "Arial";

    let dpr = Math.min(window.devicePixelRatio, still ? 1.5 : 2);
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
    renderer.setPixelRatio(dpr);
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.VSMShadowMap;
    renderer.domElement.className = "room-gl";
    renderer.domElement.setAttribute("aria-hidden", "true");
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(C.paper);
    scene.fog = new THREE.Fog(new THREE.Color(C.paper), 12, 26);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.24;

    const camera = new THREE.PerspectiveCamera(34, el.clientWidth / el.clientHeight, 0.1, 60);

    // Light: late-morning sun through a shop window, a cool fill from the street.
    const sun = new THREE.DirectionalLight(0xffe2b8, 5.4);
    sun.position.set(-9, 5.6, 7.5);
    sun.target.position.set(1, 1.6, -3);
    sun.castShadow = true;
    const shadowSize = still ? 2048 : 4096;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
    sun.shadow.bias = -0.0002;
    sun.shadow.radius = 6;
    sun.shadow.blurSamples = 16;
    scene.add(sun, sun.target);
    scene.add(new THREE.HemisphereLight(0xe6ebff, 0x8c90a3, 0.34));
    const bounce = new THREE.PointLight(0xfff1dc, 1.2, 6, 2);
    bounce.position.set(1.6, 2.4, 0.8);
    scene.add(bounce);

    const mat = (color: string, o: Partial<THREE.MeshPhysicalMaterialParameters> = {}) =>
      new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color), roughness: 0.7, ...o });
    const add = <T extends THREE.Object3D>(o: T, cast = true, receive = true) => {
      o.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          c.castShadow = cast;
          c.receiveShadow = receive;
        }
      });
      scene.add(o);
      return o;
    };

    // The room.
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      mat(C.raised, { map: floorTiles(), roughness: 0.55, clearcoat: 0.2, clearcoatRoughness: 0.6 }),
    );
    floor.rotation.x = -Math.PI / 2;
    add(floor, false);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 14), mat(C.paper, { roughness: 0.95 }));
    wall.position.set(0, 7, -3.2);
    add(wall, false);
    const tileGeo = new RoundedBoxGeometry(0.46, 0.46, 0.04, 3, 0.02);
    const tileMat = mat(C.raised, { roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 });
    const tiles = new THREE.InstancedMesh(tileGeo, tileMat, 30 * 3);
    const m4 = new THREE.Matrix4();
    let ti = 0;
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 30; col++) {
        m4.makeTranslation(-7 + col * 0.48, 0.25 + row * 0.48, -3.16);
        tiles.setMatrixAt(ti++, m4);
      }
    add(tiles, false);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(16, 0.04, 0.04), mat(C.brass, { metalness: 1, roughness: 0.28 }));
    rail.position.set(0, 1.5, -3.13);
    add(rail);

    // Shelves with the shop's goods.
    const goods = new THREE.Group();
    const shelfMat = mat(C.ink, { roughness: 0.45, clearcoat: 0.4 });
    [2.3, 3.2].forEach((y) => {
      const shelf = new THREE.Mesh(new RoundedBoxGeometry(4.6, 0.06, 0.42, 2, 0.02), shelfMat);
      shelf.position.set(-1.2, y, -2.95);
      goods.add(shelf);
      const brassRail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 4.6, 16),
        mat(C.brass, { metalness: 1, roughness: 0.25 }),
      );
      brassRail.rotation.z = Math.PI / 2;
      brassRail.position.set(-1.2, y + 0.06, -2.74);
      goods.add(brassRail);
      for (let i = 0; i < 9; i++) {
        const isJar = (i + Math.round(y)) % 3 !== 0;
        const color = [C.raised, C.line, C.enamel, C.brass, C.paper][(i * 3 + Math.round(y * 2)) % 5];
        const geo = isJar
          ? new THREE.CylinderGeometry(0.11, 0.12, 0.26 + (i % 3) * 0.06, 48)
          : new RoundedBoxGeometry(0.22, 0.3, 0.2, 3, 0.03);
        const m = new THREE.Mesh(
          geo,
          mat(color, { roughness: isJar ? 0.22 : 0.55, clearcoat: isJar ? 1 : 0, clearcoatRoughness: 0.1 }),
        );
        m.position.set(-3.2 + i * 0.48, y + 0.18 + (i % 3) * 0.03, -2.92);
        goods.add(m);
      }
    });
    add(goods);

    // The counter: enamel-blue front, marble top, brass edge.
    const counter = new THREE.Group();
    const body = new THREE.Mesh(
      new RoundedBoxGeometry(6.4, 1.05, 1.5, 6, 0.04),
      mat(C.enamel, { roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
    );
    body.position.y = 0.525;
    const top = new THREE.Mesh(
      new RoundedBoxGeometry(6.7, 0.08, 1.7, 6, 0.03),
      mat(C.raised, { map: marble(), roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06 }),
    );
    top.position.y = 1.09;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.025, 0.02), mat(C.brass, { metalness: 1, roughness: 0.22 }));
    edge.position.set(0, 1.04, 0.86);
    const kick = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.08, 0.02), mat(C.ink, { roughness: 0.5 }));
    kick.position.set(0, 0.04, 0.76);
    counter.add(body, top, edge, kick);
    for (let i = 0; i < 9; i++) {
      const g = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.82, 0.01), mat(C.ink, { roughness: 0.6 }));
      g.position.set(-2.8 + i * 0.7, 0.54, 0.755);
      counter.add(g);
    }
    counter.position.set(0.6, 0, -0.75);
    add(counter);
    const counterTop = 1.13;

    // A brass service bell and a plant: a shop counter, not a desk.
    const bell = new THREE.Group();
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2),
      mat(C.brass, { metalness: 1, roughness: 0.16 }),
    );
    const plunger = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.05, 16),
      mat(C.brass, { metalness: 1, roughness: 0.2 }),
    );
    plunger.position.y = 0.15;
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.155, 0.03, 64),
      mat(C.ink, { roughness: 0.35, clearcoat: 0.6 }),
    );
    dome.position.y = 0.03;
    bell.add(base, dome, plunger);
    bell.position.set(-1.4, counterTop + 0.015, -0.5);
    add(bell);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.3, 48), mat(C.raised, { roughness: 0.3, clearcoat: 0.8 }));
    pot.position.set(-2.1, counterTop + 0.15, -0.9);
    add(pot);
    const leaves = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 16), mat(C.ink, { roughness: 0.6, sheen: 0.5 }));
      leaf.scale.set(0.45, 1.7, 0.2);
      const a = (i / 9) * Math.PI * 2;
      leaf.position.set(Math.cos(a) * 0.08, 0.2 + (i % 3) * 0.05, Math.sin(a) * 0.08);
      leaf.rotation.set(Math.sin(a) * 0.55, 0, Math.cos(a) * -0.55);
      leaves.add(leaf);
    }
    leaves.position.copy(pot.position).add(new THREE.Vector3(0, 0.1, 0));
    add(leaves);

    // The laptop: aluminium body, real keys, trackpad, black bezel, crisp screen.
    const laptop = new THREE.Group();
    const alu = mat(C.line, { metalness: 0.85, roughness: 0.3, clearcoat: 0.2 });
    const lapBase = new THREE.Mesh(new RoundedBoxGeometry(1.52, 0.045, 1.04, 6, 0.02), alu);
    lapBase.position.y = 0.0225;
    laptop.add(lapBase);
    const well = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.004, 0.5), mat(C.mute, { roughness: 0.7 }));
    well.position.set(0, 0.045, -0.15);
    laptop.add(well);
    const keyGeo = new RoundedBoxGeometry(0.086, 0.012, 0.082, 2, 0.008);
    const keys = new THREE.InstancedMesh(keyGeo, mat(C.ink, { roughness: 0.55 }), 14 * 5);
    let ki = 0;
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 14; c++) {
        m4.makeTranslation(-0.585 + c * 0.09, 0.05, -0.35 + r * 0.095);
        keys.setMatrixAt(ki++, m4);
      }
    laptop.add(keys);
    const pad = new THREE.Mesh(
      new RoundedBoxGeometry(0.5, 0.004, 0.3, 2, 0.002),
      mat(C.line, { metalness: 0.6, roughness: 0.22 }),
    );
    pad.position.set(0, 0.046, 0.3);
    laptop.add(pad);
    const hinge = new THREE.Group();
    hinge.position.set(0, 0.045, -0.51);
    hinge.rotation.x = -0.24;
    const lid = new THREE.Mesh(new RoundedBoxGeometry(1.52, 0.98, 0.028, 6, 0.014), alu);
    lid.position.set(0, 0.49, 0);
    hinge.add(lid);
    const bezel = new THREE.Mesh(
      new RoundedBoxGeometry(1.48, 0.94, 0.004, 4, 0.002),
      mat(C.ink, { roughness: 0.15, clearcoat: 1 }),
    );
    bezel.position.set(0, 0.49, 0.015);
    hinge.add(bezel);
    const screenCanvas = document.createElement("canvas");
    screenCanvas.width = 1024 * SCALE;
    screenCanvas.height = 640 * SCALE;
    const sctx = screenCanvas.getContext("2d")!;
    const screenTex = new THREE.CanvasTexture(screenCanvas);
    screenTex.colorSpace = THREE.SRGBColorSpace;
    screenTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const SCREEN_W = 1.4;
    const SCREEN_H = 0.875;
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(SCREEN_W, SCREEN_H),
      new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }),
    );
    screen.position.set(0, 0.5, 0.018);
    hinge.add(screen);
    laptop.add(hinge);
    const dockMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(C.brass),
      emissive: new THREE.Color(C.brass),
      emissiveIntensity: 0,
      metalness: 0.6,
      roughness: 0.3,
    });
    const dock = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, 0.4), dockMat);
    dock.position.set(0.766, 0.024, 0.05);
    laptop.add(dock);
    laptop.position.set(1.15, counterTop, -0.95);
    laptop.rotation.y = -0.08;
    add(laptop);
    screen.castShadow = false;

    // The Welcly hub: an enamel tile with a brass speech mark and a status light.
    const hub = new THREE.Group();
    const tile = new THREE.Mesh(
      new RoundedBoxGeometry(0.44, 0.44, 0.13, 10, 0.09),
      mat(C.enamel, { roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 }),
    );
    hub.add(tile);
    const brassMat = mat(C.brass, { metalness: 1, roughness: 0.16 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.024, 32, 96, Math.PI * 1.6), brassMat);
    ring.rotation.z = Math.PI * 0.55;
    ring.position.z = 0.068;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.026, 32, 16), brassMat);
    dot.position.set(0.075, -0.075, 0.072);
    const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(C.mute), toneMapped: false });
    const led = new THREE.Mesh(new THREE.CircleGeometry(0.012, 24), ledMat);
    led.position.set(0, -0.17, 0.0655);
    hub.add(ring, dot, led);
    add(hub, true, false);
    const dockPos = new THREE.Vector3();
    const hubStart = new THREE.Vector3(2.9, 4.6, 0.8);

    // Cards that rise when the chat produces work.
    const cards = [
      cardTexture("sam@example.com", "Asked about the mug in blue", "Lead", false, display, sans),
      cardTexture("Thu 3:30 pm visit", "Priya, confirmation sent", "Booking", true, display, sans),
      cardTexture("Do you gift wrap?", "Asked 4 times this week", "Missed question", false, display, sans),
    ].map((map, i) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(0.96, 0.42),
        new THREE.MeshStandardMaterial({ map, roughness: 0.6, transparent: true, opacity: 0 }),
      );
      m.userData.i = i;
      m.castShadow = true;
      scene.add(m);
      return m;
    });

    // Window: invisible mullions between the sun and the room throw the window's shadow.
    const windowShape = new THREE.Shape();
    windowShape.moveTo(-8, -8);
    windowShape.lineTo(8, -8);
    windowShape.lineTo(8, 8);
    windowShape.lineTo(-8, 8);
    windowShape.lineTo(-8, -8);
    for (let c = 0; c < 4; c++)
      for (let r = 0; r < 3; r++) {
        const hole = new THREE.Path();
        const x = -3.4 + c * 1.75;
        const y = -2.4 + r * 1.75;
        hole.moveTo(x, y);
        hole.lineTo(x + 1.55, y);
        hole.lineTo(x + 1.55, y + 1.55);
        hole.lineTo(x, y + 1.55);
        hole.lineTo(x, y);
        windowShape.holes.push(hole);
      }
    const occluder = new THREE.Mesh(
      new THREE.ShapeGeometry(windowShape),
      new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }),
    );
    occluder.position.copy(sun.position).multiplyScalar(0.55);
    occluder.lookAt(sun.target.position);
    occluder.castShadow = true;
    scene.add(occluder);

    // Light shafts and dust in the window light (live mode only; they move).
    const shaftMat = new THREE.MeshBasicMaterial({
      map: shaftTexture(),
      color: new THREE.Color(0xfff0d8),
      transparent: true,
      opacity: 0.04,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const sunDir = new THREE.Vector3().subVectors(sun.target.position, sun.position).normalize();
    const shafts = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 9), shaftMat);
      s.position.set(-3.2 + i * 1.3, 3.4, -0.6 + (i % 2) * 0.8);
      s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), sunDir.clone().negate());
      shafts.add(s);
    }
    if (!still) scene.add(shafts);
    const dustCount = 420;
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(dustCount * 3);
    const drnd = rng(23);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = -4 + drnd() * 8;
      dustPos[i * 3 + 1] = 0.6 + drnd() * 4;
      dustPos[i * 3 + 2] = -2.6 + drnd() * 4;
    }
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    const dust = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        color: new THREE.Color(0xfff4e2),
        size: 0.012,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    if (!still) scene.add(dust);

    // Post: MSAA target, ground-truth AO for contact shading, a whisper of bloom on screen and brass.
    const size = () => [el.clientWidth, el.clientHeight] as const;
    const [w0, h0] = size();
    const rt = new THREE.WebGLRenderTarget(w0 * dpr, h0 * dpr, { samples: 4, type: THREE.HalfFloatType });
    const composer = new EffectComposer(renderer, rt);
    composer.setPixelRatio(dpr);
    composer.setSize(w0, h0);
    composer.addPass(new RenderPass(scene, camera));
    const gtao = new GTAOPass(scene, camera, w0, h0);
    gtao.blendIntensity = 0.85;
    gtao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.4, thickness: 1, scale: 1 });
    composer.addPass(gtao);
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(w0, h0), 0.12, 0.35, 1.0));
    composer.addPass(new OutputPass());

    // Real DOM on the laptop screen for the final, interactive chapter.
    let css: CSS3DRenderer | null = null;
    let screenDiv: HTMLDivElement | null = null;
    const PX_W = 720;
    if (!still && screenEl) {
      css = new CSS3DRenderer();
      css.setSize(w0, h0);
      css.domElement.className = "room-css";
      el.appendChild(css.domElement);
      screenDiv = screenEl;
      screenDiv.className = "room-screen";
      screenDiv.style.width = `${PX_W}px`;
      screenDiv.style.height = `${(PX_W * SCREEN_H) / SCREEN_W}px`;
      screenDiv.style.opacity = "0";
      screenDiv.inert = true;
      const screenObj = new CSS3DObject(screenDiv);
      screenObj.scale.setScalar(SCREEN_W / PX_W);
      screenObj.position.copy(screen.position).add(new THREE.Vector3(0, 0, 0.002));
      hinge.add(screenObj);
    }

    // State.
    const target01 = () => (still ? 0.8 : clamp(source.current));
    let eased = target01();
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let lastKey = "";
    let fontsReady = false;
    let rang = eased >= DOCK_AT;
    let firstFrame = false;
    let screenOn = false;

    const camPos = new THREE.Vector3();
    const camTarget = new THREE.Vector3();
    const tmp = new THREE.Vector3();
    const clock = new THREE.Clock();

    const screenState = (p: number): ScreenState => {
      if (p < 0.07) return { mode: "site", n: 0 };
      if (p < 0.22) return { mode: "paste", n: Math.round(span(p, 0.08, 0.19) * URL.length) };
      if (p < 0.41) return { mode: "read", n: Math.round(span(p, 0.23, 0.39) * PAGES.length) };
      if (p < DOCK_AT) return { mode: "wait", n: 0 };
      return { mode: "chat", n: Math.round(span(p, 0.62, 0.8) * 4) };
    };

    // Adaptive quality: if the first second runs slow, drop AO and pixel ratio.
    let samples = 0;
    let sampleStart = 0;
    let degraded = false;

    const frame = () => {
      const t = clock.getElapsedTime();
      eased += (target01() - eased) * (still ? 1 : 0.12);
      const p = eased;
      const interactive = !still && p >= INTERACTIVE_AT - 0.02;
      pointer.x += ((interactive ? 0 : pointer.tx) - pointer.x) * 0.05;
      pointer.y += ((interactive ? 0 : pointer.ty) - pointer.y) * 0.05;

      cameraAt(p, camPos, camTarget);
      if (still) {
        const portrait = camera.aspect < 1;
        camPos.set(portrait ? 2.6 : 3.1, portrait ? 2.2 : 2.3, portrait ? 4.6 : 4.4);
        camTarget.set(portrait ? 1.55 : 1.1, 1.4, -0.9);
      }
      camera.position.set(camPos.x + pointer.x * 0.25, camPos.y - pointer.y * 0.15, camPos.z);
      camera.lookAt(camTarget);

      const st = screenState(p);
      const key = `${st.mode}${st.n}${fontsReady}`;
      if (key !== lastKey) {
        lastKey = key;
        drawScreen(sctx, st, display, sans);
        screenTex.needsUpdate = true;
      }

      // Hub: falls from above, turns, docks on the laptop's right edge.
      laptop.localToWorld(dockPos.set(1.06, 0.225, 0.12));
      const fall = span(p, 0.42, DOCK_AT);
      tmp.lerpVectors(hubStart, dockPos, fall);
      tmp.y += Math.sin(fall * Math.PI) * 0.6;
      const idle = still ? 0 : Math.sin(t * 1.4) * 0.02 * (1 - fall);
      hub.position.set(tmp.x, tmp.y + idle, tmp.z);
      hub.rotation.set(-0.12 + (1 - fall) * 1.4, laptop.rotation.y - 0.35 + (1 - fall) * 5.5, (1 - fall) * 0.6);
      const click = span(p, DOCK_AT, DOCK_AT + 0.02) - span(p, DOCK_AT + 0.02, DOCK_AT + 0.06);
      hub.scale.setScalar(1 - click * 0.06);
      hub.visible = p > 0.38;
      const docked = span(p, DOCK_AT, DOCK_AT + 0.04);
      dockMat.emissiveIntensity = docked * 1.6;
      ledMat.color.set(docked > 0.5 ? C.brass : C.mute);
      if (!still) {
        if (!rang && p >= DOCK_AT) {
          rang = true;
          ringBell();
        } else if (rang && p < DOCK_AT - 0.04) rang = false;
      }

      // Cards rise out of the hub, then step aside for the interactive screen.
      const leave = span(p, 0.88, 0.93);
      cards.forEach((card) => {
        const i = card.userData.i as number;
        const k = span(p, 0.8 + i * 0.025, 0.86 + i * 0.02) * (1 - leave);
        card.position.set(
          lerp(dockPos.x, 2.35 + i * 0.12, k) + leave * 1.5,
          lerp(dockPos.y, 1.95 + i * 0.5, k) + (still ? 0 : Math.sin(t + i) * 0.015 * k),
          lerp(dockPos.z, -0.35 + i * 0.12, k),
        );
        card.lookAt(camera.position);
        card.scale.setScalar(0.4 + k * 0.6);
        (card.material as THREE.MeshStandardMaterial).opacity = k;
        card.visible = k > 0.001;
      });

      if (!still) {
        const arr = dustGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < dustCount; i++) {
          arr[i * 3 + 1] += Math.sin(t * 0.3 + i) * 0.0004;
          arr[i * 3] += 0.0006;
          if (arr[i * 3] > 4) arr[i * 3] = -4;
        }
        dustGeo.attributes.position.needsUpdate = true;
      }

      composer.render();
      if (css && screenDiv) {
        const on = span(p, INTERACTIVE_AT - 0.01, INTERACTIVE_AT + 0.02);
        screenDiv.style.opacity = String(on);
        const live = on > 0.95;
        if (live !== screenOn) {
          screenOn = live;
          screenDiv.style.pointerEvents = live ? "auto" : "none";
          screenDiv.inert = !live;
        }
        css.render(scene, camera);
      }

      if (!firstFrame) {
        firstFrame = true;
        onFirstFrame?.();
      }

      if (!still && !degraded) {
        const now = performance.now();
        if (!samples) sampleStart = now;
        samples++;
        if (samples === 60) {
          const ms = (now - sampleStart) / 59;
          if (ms > 24) {
            degraded = true;
            dpr = Math.min(dpr, 1.25);
            gtao.enabled = false;
            renderer.setPixelRatio(dpr);
            composer.setPixelRatio(dpr);
            const [w, h] = size();
            composer.setSize(w, h);
          }
        }
      }
    };

    document.fonts?.ready.then(() => {
      fontsReady = true;
      lastKey = "";
      if (still) frame();
    });

    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (visible && !document.hidden) frame();
    };
    if (still) frame();
    else loop();

    const onPointer = (e: PointerEvent) => {
      pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
    };
    if (!still) window.addEventListener("pointermove", onPointer, { passive: true });

    const ro = new ResizeObserver(() => {
      const [w, h] = size();
      if (!w || !h) return;
      renderer.setSize(w, h);
      composer.setSize(w, h);
      gtao.setSize(w, h);
      css?.setSize(w, h);
      camera.aspect = w / h;
      camera.fov = w / h < 1 ? 46 : 34;
      camera.updateProjectionMatrix();
      if (still) frame();
    });
    ro.observe(el);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onPointer);
      css?.domElement.remove();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh || (o as THREE.Points).isPoints) {
          m.geometry.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((x) => {
            (x as THREE.MeshStandardMaterial).map?.dispose();
            x.dispose();
          });
        }
      });
      composer.dispose();
      rt.dispose();
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [source, still, onFirstFrame, screenEl]);

  return (
    <div ref={host} className="room-canvas">
      {screenEl && screen && !still ? createPortal(screen, screenEl) : null}
    </div>
  );
}
