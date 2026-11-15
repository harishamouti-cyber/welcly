"use client";
// The four-chapter stage: a laptop (the owner), a phone (the customer) and
// the service bell, built in code. Screens are real DOM placed on the 3D
// surfaces. Every pose is a pure function of scroll progress `p` (0–1);
// the beat table lives in WELCLY-CHAPTERS-SPEC.md §3.
import { Canvas, useFrame } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Html,
  Lightformer,
  RoundedBox,
} from "@react-three/drei";
import { useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";

export const QUOTE = "We ship across the United Kingdom and to Canada.";
const Q1 = "Do you ship to Canada?";
const Q2 = "Can you engrave a mug?";

const KEYS = ["fly", "phoneScreen", "q1", "shop", "dash", "sweep", "mark", "hl", "slot", "answer", "log", "q2", "decline", "row"];
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const span = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const { lerp } = THREE.MathUtils;
const v2 = (x: number, y: number) => new THREE.Vector2(x, y);
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// Camera stops: close on the phone (I), wide (II), close on the phone (III), pulled back (end).
const CAM = {
  closeI: [v3(-0.45, 1.55, 7.6), v3(-0.45, 1.15, 1)],
  wide: [v3(-0.95, 2.2, 10.5), v3(-0.95, 0.8, 0)],
  closeIII: [v3(1.35, 1.55, 7.1), v3(1.35, 1.15, 0.5)],
  end: [v3(-0.95, 2.6, 11.5), v3(-0.95, 0.8, 0)],
} as const;

function Chars({ text }: { text: string }) {
  return (
    <>
      {[...text].map((c, i) => (
        <span className="ch-char" key={i}>
          {c}
        </span>
      ))}
    </>
  );
}

// Reveal the first `t` share of a bubble's characters; returns nothing.
function typeInto(el: HTMLElement | null, t: number) {
  if (!el) return;
  el.style.opacity = t > 0 ? "1" : "0";
  const chars = el.querySelectorAll<HTMLElement>(".ch-char");
  const shown = Math.ceil(t * chars.length);
  chars.forEach((c, i) => (c.style.opacity = i < shown ? "1" : "0"));
}

function fade(el: HTMLElement | null, t: number, y = 12) {
  if (!el) return;
  el.style.opacity = String(t);
  el.style.transform = `translateY(${(1 - t) * y}px)`;
}

function useBellShapes() {
  return useMemo(() => {
    const base = new THREE.LatheGeometry(
      [v2(0, 0), v2(1.28, 0), v2(1.34, 0.03), v2(1.34, 0.13), v2(1.27, 0.2), v2(0, 0.2)],
      96,
    );
    const domePts = [v2(1.13, 0.2), v2(1.16, 0.25), v2(1.12, 0.3)];
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * (Math.PI / 2) * 0.93;
      domePts.push(v2(1.07 * Math.cos(a), 0.3 + 0.74 * Math.sin(a)));
    }
    domePts.push(v2(0.1, 1.045), v2(0, 1.05));
    const dome = new THREE.LatheGeometry(domePts, 128);
    const button = new THREE.LatheGeometry(
      [v2(0, 0), v2(0.06, 0), v2(0.06, 0.2), v2(0.2, 0.22), v2(0.23, 0.27), v2(0.2, 0.34), v2(0.1, 0.38), v2(0, 0.39)],
      64,
    );
    return { base, dome, button };
  }, []);
}

function Stage({ progress }: { progress: RefObject<number> }) {
  const bellShapes = useBellShapes();
  const laptop = useRef<THREE.Group>(null);
  const browser = useRef<THREE.Group>(null);
  const lid = useRef<THREE.Group>(null);
  const phone = useRef<THREE.Group>(null);
  const bell = useRef<THREE.Group>(null);
  const plunger = useRef<THREE.Mesh>(null);
  const rings = useRef<THREE.Group>(null);
  const els = useRef<Record<string, HTMLElement | null> | null>(null);
  const cam = useRef({ pos: new THREE.Vector3(), look: new THREE.Vector3() });

  useFrame(({ camera, clock, gl, scene, size }) => {
    const p = progress.current;
    // Screens mount through portals a frame or two after the canvas; find
    // them (and the flying sentence) once they are all there.
    if (!els.current) {
      const root = gl.domElement.closest(".ch-pin");
      const found = Object.fromEntries(
        KEYS.map((k) => [k, root?.querySelector<HTMLElement>(`[data-ch="${k}"]`) ?? null]),
      );
      if (KEYS.every((k) => found[k])) els.current = found;
    }
    const d = els.current ?? {};
    const { pos, look } = cam.current;

    // Camera path. Narrower windows step the camera back so nothing clips.
    const kA = ease(span(p, 0.22, 0.32));
    const kB = ease(span(p, 0.63, 0.72)) * (1 - ease(span(p, 0.75, 0.82)));
    const kD = ease(span(p, 0.94, 1));
    pos.lerpVectors(CAM.closeI[0], CAM.wide[0], kA).lerp(CAM.closeIII[0], kB).lerp(CAM.end[0], kD);
    look.lerpVectors(CAM.closeI[1], CAM.wide[1], kA).lerp(CAM.closeIII[1], kB).lerp(CAM.end[1], kD);
    const back = Math.max(1, 1.6 / (size.width / size.height));
    camera.position.set(pos.x, pos.y, look.z + (pos.z - look.z) * back);
    camera.lookAt(look);
    scene.environmentRotation.y = p * Math.PI * 0.8 + clock.elapsedTime * 0.03;

    // I — the phone rises; II — it steps right and leans back.
    const phoneIn = ease(span(p, 0, 0.1));
    const aside = ease(span(p, 0.25, 0.32));
    const ph = phone.current;
    if (ph) {
      ph.visible = phoneIn > 0.001;
      ph.position.set(lerp(0.4, 2.2, aside), lerp(-0.6, 1.175, phoneIn) - aside * 0.04, lerp(1, 0.5, aside));
      ph.rotation.set(-0.18 * aside, lerp(-0.6, -0.2, phoneIn) - 0.15 * aside, 0);
      ph.scale.setScalar(lerp(0.7, 1, phoneIn));
    }
    fade(d.phoneScreen, span(p, 0.04, 0.1), 0);
    typeInto(d.q1, span(p, 0.08, 0.2));

    // II — the shop's own website rises as a browser window. It slides out
    // of frame for the phone close-up (III) and sinks away in IV.
    const winIn = ease(span(p, 0.25, 0.33));
    const winOut = ease(span(p, 0.84, 0.87));
    const bw = browser.current;
    if (bw) {
      bw.visible = winIn > 0.001 && winOut < 0.999;
      bw.position.set(
        -1 - 3.6 * kB,
        lerp(-0.4, 1.3, winIn) - winOut * 2.2 + Math.sin(clock.elapsedTime * 0.8) * 0.02,
        -0.2,
      );
      bw.scale.setScalar(lerp(0.7, 1, winIn) * lerp(1, 0.8, winOut));
    }
    fade(d.shop, span(p, 0.3, 0.34) * (1 - span(p, 0.84, 0.86)), 0);
    const sweep = Math.max(span(p, 0.36, 0.42), span(p, 0.8, 0.84));
    if (d.sweep) {
      const on = (p > 0.36 && p < 0.42) || (p > 0.8 && p < 0.84);
      d.sweep.style.opacity = on ? "1" : "0";
      d.sweep.style.transform = `translateX(${-120 + 560 * sweep}%)`;
    }
    if (d.mark)
      d.mark.style.transform = `scaleX(${span(p, 0.42, 0.5) * (1 - span(p, 0.64, 0.68))})`;

    // IV — the owner's laptop takes the window's place and opens on the dashboard.
    const lapIn = ease(span(p, 0.85, 0.89));
    const lp = laptop.current;
    if (lp) {
      lp.visible = lapIn > 0.001;
      lp.position.set(-1, lerp(-0.8, 0, lapIn), 0);
      lp.scale.setScalar(lerp(0.7, 1, lapIn));
    }
    if (lid.current) lid.current.rotation.x = -lerp(0, 1.83, ease(span(p, 0.86, 0.91)));
    fade(d.dash, span(p, 0.89, 0.91), 0);

    // III — the sentence leaves the shop's page and lands in the phone.
    const flyEl = d.fly;
    if (flyEl && d.hl && d.slot) {
      const inFlight = p > 0.5 && p < 0.62;
      // Hands over to the answer bubble for the last stretch of the flight.
      flyEl.style.opacity = inFlight ? String(1 - span(p, 0.58, 0.62)) : "0";
      if (inFlight) {
        const t = ease(span(p, 0.5, 0.62));
        const s = (flyEl.offsetParent as HTMLElement).getBoundingClientRect();
        // First-line boxes: the phone wraps the sentence, the page does not.
        const a = d.hl.getClientRects()[0];
        const b = d.slot.getClientRects()[0];
        const scale = lerp(a.height, b.height, t) / flyEl.offsetHeight;
        flyEl.style.transform = `translate(${lerp(a.left, b.left, t) - s.left}px, ${lerp(a.top, b.top, t) - s.top}px) scale(${scale})`;
      }
    }
    fade(d.answer, span(p, 0.6, 0.66));

    // IV — a question the pages cannot answer. The log scrolls up for it.
    if (d.log && d.q2)
      d.log.style.transform = `translateY(${-ease(span(p, 0.73, 0.78)) * Math.max(0, d.q2.offsetTop - 40)}px)`;
    typeInto(d.q2, span(p, 0.75, 0.8));
    fade(d.decline, span(p, 0.8, 0.86));
    fade(d.row, span(p, 0.91, 0.95), 16);

    // IV — the bell drops in beside the laptop and rings once.
    const bellIn = ease(span(p, 0.88, 0.91));
    const press = Math.sin(span(p, 0.91, 0.94) * Math.PI);
    const ring = span(p, 0.91, 0.97);
    const bl = bell.current;
    if (bl) {
      bl.visible = bellIn > 0.001;
      bl.position.set(0.95 + Math.sin(clock.elapsedTime * 70) * 0.01 * press, lerp(2.4, 0, bellIn), 1.3);
    }
    if (plunger.current) plunger.current.position.y = 1.03 - press * 0.13;
    rings.current?.children.forEach((child, i) => {
      const t = clamp01(ring * 1.6 - i * 0.22);
      const mesh = child as THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>;
      mesh.scale.setScalar(1 + t * 1.9);
      mesh.material.opacity = t > 0 && t < 1 ? (1 - t) * 0.35 : 0;
    });
    // Priority -1: pose the camera and objects before drei's <Html> reads
    // them, or the DOM screens trail the 3D bodies by a frame while moving.
  }, -1);

  return (
    <>
      {/* Laptop (the owner): 3.0 × 2.05 base, lid hinged at the back edge. */}
      <group ref={laptop} visible={false}>
        <RoundedBox args={[3, 0.08, 2.05]} radius={0.03} smoothness={4} position={[0, 0.04, 0]}>
          <meshPhysicalMaterial color="#d9d9d9" metalness={0.65} roughness={0.32} clearcoat={0.3} />
        </RoundedBox>
        <mesh position={[0, 0.081, -0.35]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.6, 0.95]} />
          <meshStandardMaterial color="#262626" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.081, 0.58]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.05, 0.62]} />
          <meshStandardMaterial color="#d9d9d9" metalness={0.4} roughness={0.55} />
        </mesh>
        <group ref={lid} position={[0, 0.08, -1]}>
          <RoundedBox args={[3, 0.05, 2]} radius={0.02} smoothness={4} position={[0, 0.025, 1]}>
            <meshPhysicalMaterial color="#d9d9d9" metalness={0.65} roughness={0.32} clearcoat={0.3} />
          </RoundedBox>
          <mesh position={[0, -0.002, 1]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[2.92, 1.92]} />
            <meshStandardMaterial color="#000000" roughness={0.25} />
          </mesh>
          <Html
            transform
            distanceFactor={2}
            position={[0, -0.004, 1.02]}
            rotation={[Math.PI / 2, 0, 0]}
            zIndexRange={[10, 0]}
            style={{ pointerEvents: "none" }}
          >
            <div className="ch-laptop-screen" aria-hidden="true">
              <div className="ch-screen" data-ch="dash" style={{ opacity: 0 }}>
                <div className="ch-bar">
                  <i />
                  <i />
                  <i />
                  <span>welcly.com/dashboard</span>
                </div>
                <div className="ch-dash-body">
                  <aside>
                    <b>Home</b>
                    <span>Conversations</span>
                    <span>Unanswered</span>
                    <span>Knowledge</span>
                    <span>Visitor emails</span>
                  </aside>
                  <div className="ch-dash-main">
                    <p className="ch-dash-k">This week</p>
                    <div className="ch-dash-nums">
                      <div>
                        <b>128</b>
                        <span>questions</span>
                      </div>
                      <div>
                        <b>94%</b>
                        <span>answered</span>
                      </div>
                      <div>
                        <b>6</b>
                        <span>emails</span>
                      </div>
                    </div>
                    <p className="ch-dash-k">Needs you</p>
                    <div className="ch-dash-row" data-ch="row" style={{ opacity: 0 }}>
                      <span className="status-dot" />
                      “{Q2}”<em>visitor@example.com · just now</em>
                    </div>
                    <div className="ch-dash-row old">
                      “Do you do gift wrap?”<em>yesterday</em>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Html>
        </group>
      </group>

      {/* Browser window: the shop's own site, 2.92 × 1.92, floating. */}
      <group ref={browser} visible={false} rotation={[0, 0.12, 0]}>
        <RoundedBox args={[2.92, 1.92, 0.06]} radius={0.05} smoothness={4}>
          <meshPhysicalMaterial color="#ffffff" roughness={0.4} clearcoat={0.4} />
        </RoundedBox>
        <Html transform distanceFactor={2} position={[0, 0, 0.032]} zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
          <div className="ch-laptop-screen" aria-hidden="true">
            <div className="ch-screen" data-ch="shop" style={{ opacity: 0 }}>
              <div className="ch-bar">
                <i />
                <i />
                <i />
                <span>stillroom.example/shipping</span>
              </div>
              <div className="ch-shop-body">
                <p className="ch-shop-brand">The Stillroom</p>
                <h4>Shipping</h4>
                <p>
                  <span className="ch-hl" data-ch="hl">
                    <span className="ch-hl-mark" data-ch="mark" />
                    {QUOTE}
                  </span>
                </p>
                <p>UK delivery costs £4.50 and is free on orders over £60.</p>
                <p>Delivery to Canada costs £12 and usually takes 7 to 10 working days.</p>
              </div>
              <span className="ch-sweep" data-ch="sweep" />
            </div>
          </div>
        </Html>
      </group>

      {/* Phone: 1.15 × 2.35, screen 210 × 440 CSS px. */}
      <group ref={phone} visible={false}>
        <RoundedBox args={[1.15, 2.35, 0.09]} radius={0.14} smoothness={6}>
          <meshPhysicalMaterial color="#000000" metalness={0.5} roughness={0.3} clearcoat={0.6} />
        </RoundedBox>
        <Html transform distanceFactor={2} position={[0, 0, 0.047]} zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
          <div className="ch-phone-screen" aria-hidden="true" data-ch="phoneScreen" style={{ opacity: 0 }}>
            <div className="ch-phone-head">
              <b>The Stillroom</b>
              <span>
                <span className="status-dot" /> Your shop clerk
              </span>
            </div>
            <div className="ch-phone-log">
              <div className="ch-phone-inner" data-ch="log">
                <p className="ch-b clerk">Hello, welcome to The Stillroom. What can I help you find?</p>
                <p className="ch-b visitor" data-ch="q1" style={{ opacity: 0 }}>
                  <Chars text={Q1} />
                </p>
                <div className="ch-b clerk" data-ch="answer" style={{ opacity: 0 }}>
                  <span data-ch="slot">{QUOTE}</span>
                  <small>Shipping · stillroom.example</small>
                </div>
                <p className="ch-b visitor" data-ch="q2" style={{ opacity: 0 }}>
                  <Chars text={Q2} />
                </p>
                <div className="ch-b clerk" data-ch="decline" style={{ opacity: 0 }}>
                  I don’t know from the shop’s pages. Leave your email and the shop can follow up.
                  <span className="ch-email">you@example.com</span>
                </div>
              </div>
            </div>
          </div>
        </Html>
      </group>

      {/* The bell, a third of its old size, beside the laptop. */}
      <group ref={bell} visible={false} scale={0.32}>
        <mesh geometry={bellShapes.base}>
          <meshPhysicalMaterial color="#262626" roughness={0.42} metalness={0.25} clearcoat={0.6} />
        </mesh>
        <mesh geometry={bellShapes.dome}>
          <meshPhysicalMaterial color="#c8a25c" roughness={0.16} metalness={1} clearcoat={0.35} />
        </mesh>
        <mesh ref={plunger} geometry={bellShapes.button} position={[0, 1.03, 0]}>
          <meshPhysicalMaterial color="#c8a25c" roughness={0.12} metalness={1} />
        </mesh>
        <group ref={rings} position={[0, 0.55, 0]} rotation={[Math.PI / 2, 0, 0]}>
          {[0, 1, 2].map((i) => (
            <mesh key={i} onUpdate={(m) => m.layers.set(1)}>
              <torusGeometry args={[1.25, 0.012, 8, 128]} />
              <meshBasicMaterial color="#000000" transparent opacity={0} depthWrite={false} />
            </mesh>
          ))}
        </group>
      </group>

      <ContactShadows position={[-0.2, 0, 0.4]} opacity={0.35} scale={12} blur={2.4} far={2.5} resolution={512} color="#000000" />
    </>
  );
}

export default function ChapterScene({
  progress,
}: {
  progress: RefObject<number>;
}) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [-0.31, 1.5, 6.5], fov: 30 }}
      onCreated={({ camera }) => camera.layers.enable(1)}
      gl={{ antialias: true, alpha: true }}
      style={{ position: "absolute", inset: 0 }}
    >
      <ambientLight intensity={0.4} />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={4} position={[0, 5, 1]} rotation={[Math.PI / 2, 0, 0]} scale={[8, 5, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={2.5} position={[-5, 1.5, 2]} rotation={[0, Math.PI / 2, 0]} scale={[6, 3, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={1.5} position={[5, 1, -1]} rotation={[0, -Math.PI / 2, 0]} scale={[5, 2, 1]} color="#ffffff" />
        <Lightformer form="ring" intensity={2} position={[0, 2, 6]} scale={3} color="#ffffff" />
        <Lightformer form="rect" intensity={0.6} position={[0, -3, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[10, 10, 1]} color="#d9d9d9" />
      </Environment>
      <Stage progress={progress} />
    </Canvas>
  );
}
