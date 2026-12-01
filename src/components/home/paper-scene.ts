import {
  ACESFilmicToneMapping,
  BackSide,
  CanvasTexture,
  DirectionalLight,
  FrontSide,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  SRGBColorSpace,
  Scene,
  Vector3,
  WebGLRenderer,
  type BufferAttribute,
} from "three";

/**
 * "Made of your pages": a shop's own pages as a sculpture of paper sheets.
 * Everything is a function of one progress value (scroll) plus an idle clock and the pointer.
 *   0.00  sculpture: pages fanned around a spine like an opened book
 *   0.25  unfolded into a readable arc
 *   0.45  the Shipping page comes forward, its sentence highlights in brass
 *   0.78+ the pages turn round and show their blank backs (no page says it)
 */

export type PageSpec = { url: string; title: string; paragraphs: string[]; highlight?: number };
export type Anchor = { x: number; y: number; w: number };

type Pose = { x: number; y: number; z: number; rx: number; ry: number; rz: number; bend: number };

const W = 1;
const H = 1.32;
const SEG = 24;
const TEX_W = 768;
const TEX_H = Math.round((TEX_W * H) / W);
const PAPER = "#f4f3ee";
const INK = "#0e1224";
const MUTE = "#5a5d6e";
const LINE = "#d8d5cb";
const BRASS = 0xd9a83b;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (p: number, a: number, b: number) => {
  const t = clamp01((p - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixPose = (a: Pose, b: Pose, t: number): Pose => ({
  x: mix(a.x, b.x, t),
  y: mix(a.y, b.y, t),
  z: mix(a.z, b.z, t),
  rx: mix(a.rx, b.rx, t),
  ry: mix(a.ry, b.ry, t),
  rz: mix(a.rz, b.rz, t),
  bend: mix(a.bend, b.bend, t),
});

function probeFont(family: string) {
  const el = document.createElement("span");
  el.style.cssText = `position:absolute;visibility:hidden;font-family:${family}`;
  document.body.appendChild(el);
  const resolved = getComputedStyle(el).fontFamily;
  el.remove();
  return resolved;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > width && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function drawPage(spec: PageSpec, serif: string, sans: string) {
  const c = document.createElement("canvas");
  c.width = TEX_W;
  c.height = TEX_H;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, TEX_W, TEX_H);
  // paper fibre
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(14,18,36,${(Math.random() * 0.05).toFixed(3)})`;
    ctx.fillRect(Math.random() * TEX_W, Math.random() * TEX_H, 1.4, 1.4);
  }
  const m = 64;
  ctx.fillStyle = MUTE;
  ctx.font = `500 20px ${sans}`;
  ctx.fillText(spec.url, m, 84);
  ctx.fillStyle = LINE;
  ctx.fillRect(m, 108, TEX_W - m * 2, 2);
  ctx.fillStyle = INK;
  ctx.font = `400 68px ${serif}`;
  ctx.fillText(spec.title, m, 196);

  ctx.font = `400 26px ${sans}`;
  let y = 268;
  let hl: { y0: number; y1: number } | null = null;
  spec.paragraphs.forEach((p, i) => {
    const lines = wrap(ctx, p, TEX_W - m * 2);
    const y0 = y - 30;
    ctx.fillStyle = i === spec.highlight ? INK : "#2a2e45";
    for (const l of lines) {
      ctx.fillText(l, m, y);
      y += 40;
    }
    if (i === spec.highlight) hl = { y0, y1: y - 30 };
    y += 20;
  });
  return { canvas: c, highlight: hl as { y0: number; y1: number } | null };
}

export function createPaperScene(
  canvas: HTMLCanvasElement,
  pages: PageSpec[],
  opts: { mobile: boolean; framing?: { x: number; y: number; s: number } },
) {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.mobile ? 1.25 : 1.5));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 7);

  scene.add(new HemisphereLight(0xfff1dc, 0x0e1224, 0.7));
  const key = new DirectionalLight(0xffe2b8, 3.4);
  key.position.set(-3.5, 4.5, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 20 });
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 5;
  scene.add(key);
  const rim = new DirectionalLight(0xa9b6dc, 1.2);
  rim.position.set(4, 1.5, -4);
  scene.add(rim);

  const root = new Group();
  const tilt = new Group();
  root.add(tilt);
  scene.add(root);

  const serif = probeFont("var(--serif)");
  const sans = probeFont("var(--body)");
  const count = opts.mobile ? Math.min(5, pages.length) : pages.length;
  const back = new MeshStandardMaterial({ color: PAPER, roughness: 0.9, side: BackSide });
  const anisotropy = renderer.capabilities.getMaxAnisotropy();

  type Sheet = {
    pivot: Group;
    geom: PlaneGeometry;
    base: Float32Array;
    front: MeshStandardMaterial;
    overlay?: Mesh;
    lastBend: number;
  };
  const sheets: Sheet[] = [];
  let focus = 0;

  for (let i = 0; i < count; i++) {
    const page = drawPage(pages[i], serif, sans);
    const tex = new CanvasTexture(page.canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = anisotropy;
    const geom = new PlaneGeometry(W, H, SEG, 2);
    geom.translate(W / 2, 0, 0); // spine on the left edge
    const front = new MeshStandardMaterial({ map: tex, roughness: 0.82, side: FrontSide });
    const pivot = new Group();
    const a = new Mesh(geom, front);
    const b = new Mesh(geom, back);
    // Only the back face casts, so the coincident front face never self-shadows (no acne).
    a.receiveShadow = true;
    b.castShadow = true;
    b.receiveShadow = true;
    pivot.add(a, b);
    const sheet: Sheet = {
      pivot,
      geom,
      base: Float32Array.from((geom.attributes.position as BufferAttribute).array),
      front,
      lastBend: NaN,
    };
    if (page.highlight) {
      focus = i;
      const hh = ((page.highlight.y1 - page.highlight.y0 + 16) / TEX_H) * H;
      const cy = H / 2 - ((page.highlight.y0 + page.highlight.y1) / 2 / TEX_H) * H;
      const overlay = new Mesh(
        new PlaneGeometry(W * 0.88, hh),
        new MeshBasicMaterial({ color: BRASS, transparent: true, opacity: 0, depthWrite: false }),
      );
      overlay.position.set(W / 2, cy, 0.012);
      a.add(overlay);
      sheet.overlay = overlay;
    }
    tilt.add(pivot);
    sheets.push(sheet);
  }

  const n = sheets.length;
  const c = (n - 1) / 2;
  const fanPose = (i: number): Pose => {
    const t = n > 1 ? i / (n - 1) : 0;
    return {
      x: 0,
      y: (i - c) * 0.02,
      z: 0,
      rx: 0,
      ry: mix(0.3, -2.5, t),
      rz: 0,
      bend: 0.34 + (i % 2) * 0.12,
    };
  };
  const arcPose = (i: number): Pose => ({
    x: (i - c) * 0.44 - W / 2,
    y: Math.cos((i - c) * 0.5) * 0.08 - 0.04,
    z: -Math.abs(i - c) * 0.36,
    rx: 0,
    ry: (i - c) * -0.16,
    rz: (i - c) * -0.035,
    bend: 0.12,
  });
  const focusPose: Pose = { x: -W / 2, y: 0.02, z: 1.7, rx: 0, ry: 0, rz: 0, bend: 0.02 };

  // Group framing per layout. Hero holds the sculpture right of the headline; the fold moves it left of the chat.
  let mobile = opts.mobile;
  const frame = (p: number) => {
    if (opts.framing) return opts.framing;
    const t = smooth(p, 0.08, 0.3);
    return mobile
      ? { x: 0, y: mix(-2.35, 0.5, t), s: mix(0.74, 0.7, t) }
      : { x: mix(1.2, 0.22, t), y: mix(-0.08, 0.02, t), s: mix(1.3, 0.74, t) };
  };

  const bendSheet = (s: Sheet, bend: number) => {
    if (Math.abs(bend - s.lastBend) < 0.0005) return;
    s.lastBend = bend;
    const pos = s.geom.attributes.position as BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let v = 0; v < arr.length; v += 3) {
      const x = s.base[v];
      const y = s.base[v + 1];
      arr[v + 2] = bend * 0.55 * x * x + bend * 0.06 * x * y;
    }
    pos.needsUpdate = true;
    s.geom.computeVertexNormals();
  };

  const v = new Vector3();
  let w = 1;
  let h = 1;
  let lastP = 0;

  const resize = () => {
    w = canvas.clientWidth || 1;
    h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the sculpture the same apparent size on tall phones
    camera.position.z = camera.aspect < 0.8 ? 7 / Math.max(0.62, camera.aspect / 0.8) : 7;
    camera.updateProjectionMatrix();
  };
  resize();

  function render(time: number, p: number, px = 0, py = 0) {
    lastP = p;
    const unfold = smooth(p, 0.08, 0.3);
    const forward = smooth(p, 0.34, 0.48);
    const back2 = smooth(p, 0.7, 0.8);
    const flip = smooth(p, 0.8, 0.95);
    const glow = smooth(p, 0.4, 0.5) * (1 - smooth(p, 0.7, 0.78));
    const idle = 1 - 0.6 * unfold;

    sheets.forEach((s, i) => {
      let pose = mixPose(fanPose(i), arcPose(i), unfold);
      let dim = 1;
      if (i === focus) {
        pose = mixPose(pose, focusPose, forward * (1 - back2));
      } else {
        pose.z -= 1.1 * forward * (1 - back2);
        dim = 1 - 0.55 * forward * (1 - back2);
      }
      dim *= 1 - 0.25 * flip;
      pose.ry += Math.PI * flip * (i === focus ? 1 : 0.96);
      const sway = Math.sin(time * 0.45 + i * 1.3) * 0.035 * idle;
      s.pivot.position.set(pose.x, pose.y, pose.z);
      s.pivot.rotation.set(pose.rx, pose.ry + sway, pose.rz);
      bendSheet(s, pose.bend + Math.sin(time * 0.6 + i) * 0.02 * idle);
      s.front.color.setScalar(dim);
      if (s.overlay) (s.overlay.material as MeshBasicMaterial).opacity = glow * 0.42;
    });

    const f = frame(p);
    root.position.set(f.x, f.y, 0);
    root.scale.setScalar(f.s);
    const sculpt = 1 - unfold;
    tilt.rotation.set(
      mix(0, 0.34, sculpt) + py * 0.1,
      mix(0, 0.62, sculpt) + px * 0.1 + Math.sin(time * 0.2) * 0.05 * idle,
      mix(0, -0.12, sculpt),
    );
    key.position.x = -3.5 + Math.sin(time * 0.15) * 0.6;
    renderer.render(scene, camera);
  }

  /** Screen position (canvas px) of the highlighted sentence, for the DOM lift. */
  function anchor(): Anchor | null {
    const o = sheets[focus]?.overlay;
    if (!o) return null;
    o.getWorldPosition(v);
    v.project(camera);
    const x = ((v.x + 1) / 2) * w;
    const y = ((1 - v.y) / 2) * h;
    const geo = o.geometry as PlaneGeometry;
    const edge = new Vector3(geo.parameters.width / 2, 0, 0);
    o.localToWorld(edge);
    edge.project(camera);
    const ex = ((edge.x + 1) / 2) * w;
    return { x, y, w: Math.abs(ex - x) * 2 };
  }

  function setMobile(m: boolean) {
    mobile = m;
    resize();
    render(0, lastP);
  }

  function dispose() {
    sheets.forEach((s) => {
      s.geom.dispose();
      s.front.map?.dispose();
      s.front.dispose();
      if (s.overlay) {
        s.overlay.geometry.dispose();
        (s.overlay.material as MeshBasicMaterial).dispose();
      }
    });
    back.dispose();
    renderer.dispose();
  }

  return { render, resize, anchor, setMobile, dispose };
}

export type PaperScene = ReturnType<typeof createPaperScene>;
