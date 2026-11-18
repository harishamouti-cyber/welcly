"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

/** The story writes scroll progress (0–1) here; the render loop reads it every frame. */
export type ProgressRef = { current: number };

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

/** Camera keys: [progress, position, target]. */
const KEYS: [number, THREE.Vector3, THREE.Vector3][] = [
  [0, new THREE.Vector3(3.2, 3.1, 9.4), new THREE.Vector3(-1.3, 1.6, -1.4)],
  [0.18, new THREE.Vector3(2.0, 1.95, 2.9), new THREE.Vector3(0.25, 1.45, -0.95)],
  [0.36, new THREE.Vector3(1.7, 1.9, 2.8), new THREE.Vector3(0.2, 1.42, -0.95)],
  [0.58, new THREE.Vector3(3.6, 2.5, 5.2), new THREE.Vector3(0.4, 1.35, -0.9)],
  [0.78, new THREE.Vector3(2.0, 1.95, 2.9), new THREE.Vector3(0.25, 1.45, -0.95)],
  [1, new THREE.Vector3(4.2, 2.7, 6.4), new THREE.Vector3(0.6, 1.7, -0.8)],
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

/* ---------- Screen texture: the shop's site, then Welcly, then the chat ---------- */

type ScreenState = { mode: "site" | "paste" | "read" | "wait" | "chat"; n: number };

const PAGES = ["Home", "Shipping and delivery", "Opening hours", "Returns", "Stoneware mug", "Book a fitting"];
const URL = "maple-and-moss.com";

function drawScreen(ctx: CanvasRenderingContext2D, s: ScreenState, display: string, sans: string) {
  const W = 1024;
  const H = 640;
  const f = (w: number, size: number, fam = sans) => `${w} ${size}px ${fam}`;
  const rr = (x: number, y: number, w: number, h: number, r: number, fill: string) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  // The shop's own site.
  ctx.fillStyle = C.raised;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = C.ink;
  ctx.font = f(700, 26, display);
  ctx.fillText("Maple & Moss", 48, 62);
  ctx.font = f(500, 17);
  ctx.fillStyle = C.mute;
  ["Shop", "Visit", "Shipping", "Book"].forEach((t, i) => ctx.fillText(t, 600 + i * 96, 60));
  rr(48, 100, 928, 250, 12, C.line);
  ctx.fillStyle = C.ink;
  ctx.font = f(700, 50, display);
  ctx.fillText("Handmade stoneware,", 48, 420);
  ctx.fillText("fired in small batches.", 48, 478);
  ctx.font = f(400, 20);
  ctx.fillStyle = C.mute;
  ctx.fillText("Open Tuesday to Sunday, 10 to 6. We ship across Canada.", 48, 528);
  rr(48, 560, 170, 48, 24, C.ink);
  ctx.fillStyle = C.raised;
  ctx.font = f(600, 18);
  ctx.fillText("Shop the mugs", 76, 591);

  if (s.mode === "site") return;

  // Welcly working over the site.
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
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(560, 40, 420, 90, [16, 16, 0, 0]);
    ctx.fillStyle = C.enamel;
    ctx.fill();
    ctx.restore();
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
    ctx.fillText("Answers from maple-and-moss.com", 638, 102);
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
    if (s.n >= 2) y = bubble(y, ["Yes. Across Canada in 3 to 5", "working days, free over $60."], false, "Source: /shipping");
    if (s.n >= 3) y = bubble(y, ["Can I book a fitting Thursday?"], true);
    if (s.n >= 4) bubble(y, ["Thursday 3:30 is open.", "What email should I use?"], false, "Booking");
    rr(584, 540, 372, 44, 22, C.raised);
    ctx.fillStyle = C.mute;
    ctx.font = f(400, 16);
    ctx.fillText("Ask a question", 606, 568);
  }
}

function cardTexture(title: string, line: string, tag: string, accent: boolean, display: string, sans: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 224;
  const ctx = canvas.getContext("2d")!;
  ctx.beginPath();
  ctx.roundRect(0, 0, 512, 224, 24);
  ctx.fillStyle = C.raised;
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(32, 32, ctx.measureText(tag).width + 120, 40, 20);
  ctx.fillStyle = accent ? C.enamel : C.paper;
  ctx.fill();
  ctx.fillStyle = accent ? C.raised : C.ink;
  ctx.font = `600 20px ${sans}`;
  ctx.fillText(tag, 52, 59);
  ctx.fillStyle = C.ink;
  ctx.font = `700 34px ${display}`;
  ctx.fillText(title, 32, 128);
  ctx.fillStyle = C.mute;
  ctx.font = `400 22px ${sans}`;
  ctx.fillText(line, 32, 176);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function CounterScene({
  progress: source,
  still = false,
}: {
  progress: ProgressRef;
  still?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const rootStyle = getComputedStyle(document.documentElement);
    const display = rootStyle.getPropertyValue("--font-display").trim() || "Arial";
    const sans = rootStyle.getPropertyValue("--font-sans").trim() || "Arial";

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, still ? 1.25 : 1.5));
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(C.paper);
    scene.fog = new THREE.Fog(new THREE.Color(C.paper), 10, 22);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.22;

    const camera = new THREE.PerspectiveCamera(34, el.clientWidth / el.clientHeight, 0.1, 60);

    // Light: late-morning sun through a shop window, a cool fill from the street.
    const sun = new THREE.DirectionalLight(0xffe2b8, 5.2);
    sun.position.set(-9, 5.6, 7.5);
    sun.target.position.set(1, 1.6, -3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -9;
    sun.shadow.camera.right = 9;
    sun.shadow.camera.top = 9;
    sun.shadow.camera.bottom = -9;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 30;
    sun.shadow.bias = -0.0004;
    sun.shadow.radius = 4;
    scene.add(sun, sun.target);
    scene.add(new THREE.HemisphereLight(0xe6ebff, 0x8c90a3, 0.32));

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
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), mat(C.mute, { roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2;
    add(floor, false);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 14), mat(C.paper, { roughness: 0.95 }));
    wall.position.set(0, 7, -3.2);
    add(wall, false);
    // Tiled dado on the back wall: a band of porcelain tiles.
    const tileGeo = new RoundedBoxGeometry(0.46, 0.46, 0.04, 2, 0.02);
    const tileMat = mat(C.raised, { roughness: 0.25, clearcoat: 0.6 });
    const tiles = new THREE.InstancedMesh(tileGeo, tileMat, 28 * 3);
    const m4 = new THREE.Matrix4();
    let ti = 0;
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 28; col++) {
        m4.makeTranslation(-6.5 + col * 0.48, 0.25 + row * 0.48, -3.16);
        tiles.setMatrixAt(ti++, m4);
      }
    add(tiles, false);

    // Shelves with the shop's goods.
    const shelfMat = mat(C.ink, { roughness: 0.5 });
    const goods = new THREE.Group();
    [2.3, 3.2].forEach((y) => {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.06, 0.42), shelfMat);
      shelf.position.set(-1.2, y, -2.95);
      goods.add(shelf);
      const brassRail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 4.6, 8),
        mat(C.brass, { metalness: 0.9, roughness: 0.3 }),
      );
      brassRail.rotation.z = Math.PI / 2;
      brassRail.position.set(-1.2, y + 0.06, -2.74);
      goods.add(brassRail);
      for (let i = 0; i < 9; i++) {
        const isJar = (i + Math.round(y)) % 3 !== 0;
        const color = [C.raised, C.line, C.enamel, C.brass, C.paper][(i * 3 + Math.round(y * 2)) % 5];
        const geo = isJar
          ? new THREE.CylinderGeometry(0.11, 0.12, 0.26 + (i % 3) * 0.06, 24)
          : new RoundedBoxGeometry(0.22, 0.3, 0.2, 2, 0.03);
        const m = new THREE.Mesh(geo, mat(color, { roughness: isJar ? 0.3 : 0.6, clearcoat: isJar ? 0.8 : 0 }));
        m.position.set(-3.2 + i * 0.48, y + 0.18 + (i % 3) * 0.03, -2.92);
        goods.add(m);
      }
    });
    add(goods);

    // The counter: enamel-blue front, porcelain top, brass edge.
    const counter = new THREE.Group();
    const body = new THREE.Mesh(new RoundedBoxGeometry(6.4, 1.05, 1.5, 4, 0.04), mat(C.enamel, { roughness: 0.45, clearcoat: 0.5 }));
    body.position.y = 0.525;
    const top = new THREE.Mesh(new RoundedBoxGeometry(6.7, 0.08, 1.7, 4, 0.03), mat(C.raised, { roughness: 0.22, clearcoat: 0.8 }));
    top.position.y = 1.09;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.025, 0.02), mat(C.brass, { metalness: 0.9, roughness: 0.25 }));
    edge.position.set(0, 1.04, 0.86);
    counter.add(body, top, edge);
    // Vertical panel grooves on the counter front.
    for (let i = 0; i < 9; i++) {
      const g = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.8, 0.01), mat(C.ink, { roughness: 0.6 }));
      g.position.set(-2.8 + i * 0.7, 0.52, 0.755);
      counter.add(g);
    }
    counter.position.set(0.6, 0, -0.75);
    add(counter);
    const counterTop = 1.13;

    // A bell and a small plant pot make it a shop counter, not a desk.
    const bell = new THREE.Group();
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      mat(C.brass, { metalness: 1, roughness: 0.22 }),
    );
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 32), mat(C.ink, { roughness: 0.4 }));
    dome.position.y = 0.03;
    bell.add(base, dome);
    bell.position.set(-1.4, counterTop + 0.015, -0.5);
    add(bell);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.3, 24), mat(C.raised, { roughness: 0.35, clearcoat: 0.6 }));
    pot.position.set(-2.1, counterTop + 0.15, -0.9);
    add(pot);
    const leaves = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), mat(C.ink, { roughness: 0.8 }));
      leaf.scale.set(0.5, 1.6, 0.25);
      const a = (i / 7) * Math.PI * 2;
      leaf.position.set(Math.cos(a) * 0.08, 0.2 + (i % 2) * 0.06, Math.sin(a) * 0.08);
      leaf.rotation.set(Math.sin(a) * 0.5, 0, Math.cos(a) * -0.5);
      leaves.add(leaf);
    }
    leaves.position.copy(pot.position).add(new THREE.Vector3(0, 0.1, 0));
    add(leaves);

    // The laptop.
    const laptop = new THREE.Group();
    const alu = mat(C.line, { metalness: 0.65, roughness: 0.32 });
    const lapBase = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.045, 1.0, 4, 0.02), alu);
    lapBase.position.y = 0.0225;
    laptop.add(lapBase);
    const keys = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.45), mat(C.mute, { roughness: 0.6 }));
    keys.rotation.x = -Math.PI / 2;
    keys.position.set(0, 0.046, -0.12);
    laptop.add(keys);
    const hinge = new THREE.Group();
    hinge.position.set(0, 0.045, -0.5);
    hinge.rotation.x = -0.24;
    const lid = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.96, 0.03, 4, 0.015), alu);
    lid.position.set(0, 0.48, 0);
    hinge.add(lid);
    const screenCanvas = document.createElement("canvas");
    screenCanvas.width = 1024;
    screenCanvas.height = 640;
    const sctx = screenCanvas.getContext("2d")!;
    const screenTex = new THREE.CanvasTexture(screenCanvas);
    screenTex.colorSpace = THREE.SRGBColorSpace;
    screenTex.anisotropy = 8;
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.38, 0.8625),
      new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }),
    );
    screen.position.set(0, 0.48, 0.017);
    hinge.add(screen);
    laptop.add(hinge);
    // Brass dock strip on the laptop's right edge; it lights when the hub connects.
    const dockMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(C.brass), emissive: new THREE.Color(C.brass), emissiveIntensity: 0, metalness: 0.6, roughness: 0.3 });
    const dock = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, 0.4), dockMat);
    dock.position.set(0.756, 0.024, 0.05);
    laptop.add(dock);
    laptop.position.set(1.15, counterTop, -0.95);
    laptop.rotation.y = -0.08;
    add(laptop);

    // The Welcly hub: an enamel tile with a brass speech mark.
    const hub = new THREE.Group();
    const tile = new THREE.Mesh(
      new RoundedBoxGeometry(0.44, 0.44, 0.13, 6, 0.09),
      mat(C.enamel, { roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.15 }),
    );
    hub.add(tile);
    const brassMat = mat(C.brass, { metalness: 1, roughness: 0.2 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.024, 16, 48, Math.PI * 1.6), brassMat);
    ring.rotation.z = Math.PI * 0.55;
    ring.position.z = 0.068;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 12), brassMat);
    dot.position.set(0.075, -0.075, 0.072);
    hub.add(ring, dot);
    add(hub, true, false);
    const dockPos = new THREE.Vector3();
    const hubStart = new THREE.Vector3(2.9, 4.6, 0.8);

    // Cards that rise when the chat produces work: a lead, a booking, a missed question.
    const cards = [
      cardTexture("sam@example.com", "Asked about the mug in blue", "Lead", false, display, sans),
      cardTexture("Thu 3:30 pm fitting", "Priya, confirmation sent", "Booking", true, display, sans),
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

    // Window: invisible mullions between the sun and the room throw the window's shadow on the wall.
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

    // State.
    const target = () => (still ? 0.8 : clamp(source.current));
    let eased = target();
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let lastKey = "";
    let fontsReady = false;
    document.fonts?.ready.then(() => {
      fontsReady = true;
      lastKey = "";
      if (still) frame();
    });

    const camPos = new THREE.Vector3();
    const camTarget = new THREE.Vector3();
    const tmp = new THREE.Vector3();
    const clock = new THREE.Clock();

    const screenState = (p: number): ScreenState => {
      if (p < 0.08) return { mode: "site", n: 0 };
      if (p < 0.24) return { mode: "paste", n: Math.round(span(p, 0.09, 0.2) * URL.length) };
      if (p < 0.43) return { mode: "read", n: Math.round(span(p, 0.25, 0.41) * PAGES.length) };
      if (p < 0.6) return { mode: "wait", n: 0 };
      return { mode: "chat", n: Math.round(span(p, 0.62, 0.84) * 4) };
    };

    const frame = () => {
      const t = clock.getElapsedTime();
      eased += (target() - eased) * (still ? 1 : 0.12);
      const p = eased;
      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;

      cameraAt(p, camPos, camTarget);
      if (still) {
        // One composed frame for phones and reduced motion: the hub docked, the chat open.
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
      laptop.localToWorld(dockPos.set(1.05, 0.225, 0.12));
      const fall = span(p, 0.42, 0.6);
      tmp.lerpVectors(hubStart, dockPos, fall);
      tmp.y += Math.sin(fall * Math.PI) * 0.6;
      const idle = still ? 0 : Math.sin(t * 1.4) * 0.02 * (1 - fall);
      hub.position.set(tmp.x, tmp.y + idle, tmp.z);
      hub.rotation.set(-0.12 + (1 - fall) * 1.4, laptop.rotation.y - 0.35 + (1 - fall) * 5.5, (1 - fall) * 0.6);
      const click = span(p, 0.6, 0.62) - span(p, 0.62, 0.66);
      hub.scale.setScalar(1 - click * 0.06);
      hub.visible = p > 0.38;
      dockMat.emissiveIntensity = span(p, 0.6, 0.64) * 1.4;

      // Cards rise out of the hub.
      cards.forEach((card) => {
        const i = card.userData.i as number;
        const k = span(p, 0.84 + i * 0.04, 0.94 + i * 0.03);
        card.position.set(
          lerp(dockPos.x, 2.35 + i * 0.12, k),
          lerp(dockPos.y, 1.95 + i * 0.5, k) + (still ? 0 : Math.sin(t + i) * 0.015 * k),
          lerp(dockPos.z, -0.35 + i * 0.12, k),
        );
        card.lookAt(camera.position);
        card.scale.setScalar(0.4 + k * 0.6);
        (card.material as THREE.MeshStandardMaterial).opacity = k;
        card.visible = k > 0.001;
      });

      renderer.render(scene, camera);
    };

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
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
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
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((x) => {
            (x as THREE.MeshStandardMaterial).map?.dispose();
            x.dispose();
          });
        }
      });
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [source, still]);

  return <div ref={host} className="room-canvas" aria-hidden="true" />;
}
