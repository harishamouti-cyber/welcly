import {
  ACESFilmicToneMapping,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  PMREMGenerator,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Shape,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/**
 * "It quotes you": two sculpted quotation marks, cobalt glaze and brass.
 * Everything is a function of one scroll progress value plus an idle clock and the pointer.
 *   0.00  hero: the marks float apart, catching the light
 *   0.30  they turn to face you and open around the space where your sentence appears
 *   0.85  for a question no page answers, they close on nothing
 */

export type Anchor = { x: number; y: number; w: number };
type Framing = { x: number; y: number; s: number };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (p: number, a: number, b: number) => {
  const t = clamp01((p - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** One comma of a closing quote ("9" shape): a ball with a tail that curls down and left. */
function commaShape() {
  const s = new Shape();
  const r = 0.5;
  s.moveTo(-r, 0);
  s.absarc(0, 0, r, Math.PI, -0.32, true);
  s.bezierCurveTo(0.56, -0.62, 0.22, -1.08, -0.38, -1.3);
  s.bezierCurveTo(-0.02, -1.0, 0.1, -0.7, -0.05, -0.5);
  s.absarc(0, 0, r, -1.67, -Math.PI, true);
  return s;
}

const HALF_W = 1.15; // half width of one mark (two commas), local units

export function createQuoteScene(
  canvas: HTMLCanvasElement,
  opts: { mobile: boolean; framing?: Framing },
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
  renderer.toneMappingExposure = 1.05;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.6;
  room.dispose?.();

  const camera = new PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 7);
  const key = new DirectionalLight(0xffe2b8, 2.4);
  key.position.set(-3, 4, 5);
  scene.add(key);
  const rim = new DirectionalLight(0xa9b6dc, 1.4);
  rim.position.set(4, -1, -3);
  scene.add(rim);

  const geom = new ExtrudeGeometry(commaShape(), {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.07,
    bevelSegments: 10,
    curveSegments: 56,
  });
  geom.translate(0, 0.4, -0.17);
  geom.computeVertexNormals();

  const glaze = new MeshPhysicalMaterial({
    color: 0x2438a8,
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
  });
  const brass = new MeshPhysicalMaterial({ color: 0xd9a83b, metalness: 1, roughness: 0.26 });

  const makeMark = (mat: MeshPhysicalMaterial) => {
    const g = new Group();
    for (const x of [-0.6, 0.6]) {
      const m = new Mesh(geom, mat);
      m.position.x = x;
      g.add(m);
    }
    return g;
  };

  const root = new Group();
  const open = new Group(); // “ : the closing shape turned half round
  const close = new Group(); // ”
  const openInner = makeMark(glaze);
  openInner.rotation.z = Math.PI;
  open.add(openInner);
  close.add(makeMark(brass));
  root.add(open, close);
  scene.add(root);

  let mobile = opts.mobile;
  const frame = (p: number): Framing => {
    if (opts.framing) return opts.framing;
    const t = smooth(p, 0.06, 0.3);
    return mobile
      ? { x: 0, y: mix(-2.75, 0.3, t), s: mix(0.45, 0.3, t) }
      : { x: mix(1.55, -0.83, t), y: mix(-0.1, -0.3, t), s: mix(0.7, 0.35, t) };
  };

  const v = new Vector3();
  const v2 = new Vector3();
  let w = 1;
  let h = 1;
  let lastP = 0;

  const resize = () => {
    w = canvas.clientWidth || 1;
    h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = camera.aspect < 0.8 ? 7 / Math.max(0.62, camera.aspect / 0.8) : 7;
    camera.updateProjectionMatrix();
  };
  resize();


  function render(time: number, p: number, px = 0, py = 0) {
    lastP = p;
    const face = smooth(p, 0.2, 0.36); // turn to face the viewer and open
    const shut = smooth(p, 0.78, 0.9); // close on nothing
    const idle = 1 - 0.7 * face;
    // Quote pose: desktop hangs the marks either side of the line; mobile stacks them as a pull quote.
    const k = mix(1, 0.22, shut);
    const half = mobile ? 1.9 * k : HALF_W + mix(4.6, 0.5, shut) / 2;
    const lift = mobile ? 2.5 * k : 0.45;
    open.position.set(
      mix(-0.9, -half, face),
      mix(0.55, lift, face) + Math.sin(time * 0.6) * 0.06 * idle,
      mix(0.1, 0, face),
    );
    open.rotation.set(
      mix(0.35, 0.05, face) + Math.sin(time * 0.4) * 0.06 * idle,
      mix(-0.55, 0.12, face) + Math.sin(time * 0.3) * 0.1 * idle,
      mix(0.12, 0, face) - shut * 0.18,
    );
    close.position.set(
      mix(0.8, half, face),
      mix(-0.75, -lift, face) + Math.sin(time * 0.6 + 1.7) * 0.06 * idle,
      mix(0.6, 0, face),
    );
    close.rotation.set(
      mix(-0.25, -0.05, face) + Math.sin(time * 0.45 + 1) * 0.06 * idle,
      mix(0.6, -0.12, face) + Math.sin(time * 0.33 + 2) * 0.1 * idle,
      mix(-0.1, 0, face) + shut * 0.18,
    );

    const f = frame(p);
    root.position.set(f.x, f.y, 0);
    root.scale.setScalar(f.s);
    root.rotation.set(py * 0.08, px * 0.12, 0);
    key.position.x = -3 + Math.sin(time * 0.2) * 0.8;
    renderer.render(scene, camera);
  }

  const toScreen = (vec: Vector3) => {
    vec.project(camera);
    return { x: ((vec.x + 1) / 2) * w, y: ((1 - vec.y) / 2) * h };
  };

  /** Screen centre (canvas px) and width of the space between the two marks. */
  function anchor(): Anchor {
    root.updateMatrixWorld(true);
    v.set(HALF_W * 0.9, 0, 0);
    open.localToWorld(v);
    v2.set(-HALF_W * 0.9, 0, 0);
    close.localToWorld(v2);
    const a = toScreen(v);
    const b = toScreen(v2);
    // Mobile pull quote: text spans the full width between the outer edges of the marks.
    const span = Math.abs(b.x - a.x);
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, w: mobile ? (w - 40) / 0.84 : span };
  }

  function setMobile(m: boolean) {
    mobile = m;
    resize();
    render(0, lastP);
  }

  function dispose() {
    geom.dispose();
    glaze.dispose();
    brass.dispose();
    env.dispose();
    pmrem.dispose();
    renderer.dispose();
  }

  return { render, resize, anchor, setMobile, dispose };
}

export type QuoteScene = ReturnType<typeof createQuoteScene>;
