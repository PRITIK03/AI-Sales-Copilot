import { useEffect, useRef } from "react";
import {
  ArrowUpRight,
  FileSearch,
  Pause,
  Play,
  Radio,
  ScanLine,
  Send,
} from "lucide-react";
import { useStudioMotion } from "./StudioMotion";
import { RenderBudget, SCENE_BUDGETS } from "../lib/renderBudget";

// One procedural sculpture, no downloaded model or animation file. The visual
// is optional: the workspace and research lens also work without WebGL.
export default function SignalScene({
  lens = 0,
  onLensChange,
}: {
  lens?: number;
  onLensChange: (lens: number) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const { enabled, toggle } = useStudioMotion();
  const current = useRef({ enabled, lens });
  const sync = useRef(() => {});
  useEffect(() => {
    current.current = { enabled, lens };
    sync.current();
  }, [enabled, lens]);
  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let disposed = false;
    let cleanup = () => {};
    Promise.all([
      import("three"),
      import("three/addons/environments/RoomEnvironment.js"),
      import("../lib/signalGeometry"),
    ])
      .then(
        ([
          T,
          { RoomEnvironment },
          { createRibbonGeometry, createGemGeometry },
        ]) => {
          if (disposed) return;
          let renderer: InstanceType<typeof T.WebGLRenderer>;
          try {
            renderer = new T.WebGLRenderer({
              alpha: true,
              antialias: true,
              powerPreference: "default",
            });
          } catch {
            return;
          }
          renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
          renderer.setClearColor(0x000000, 0);
          renderer.toneMapping = T.ACESFilmicToneMapping;
          renderer.toneMappingExposure = 0.95;
          container.appendChild(renderer.domElement);
          const scene = new T.Scene();
          let environmentMap:
            | ReturnType<InstanceType<typeof T.PMREMGenerator>["fromScene"]>
            | undefined;
          let graphicsDisposed = false;
          const disposeGraphics = () => {
            if (graphicsDisposed) return;
            graphicsDisposed = true;
            renderer.setAnimationLoop(null);
            if (container.parentElement)
              container.parentElement.dataset.sceneActive = "false";
            const geometries = new Set<InstanceType<typeof T.BufferGeometry>>();
            const allMaterials = new Set<InstanceType<typeof T.Material>>();
            scene.traverse((object) => {
              const mesh = object as InstanceType<typeof T.Mesh>;
              if (mesh.geometry) geometries.add(mesh.geometry);
              const materials = mesh.material
                ? Array.isArray(mesh.material)
                  ? mesh.material
                  : [mesh.material]
                : [];
              materials.forEach((material) => allMaterials.add(material));
            });
            geometries.forEach((geometry) => geometry.dispose());
            allMaterials.forEach((material) => material.dispose());
            environmentMap?.dispose();
            renderer.dispose();
            renderer.domElement.remove();
            container.classList.remove("scene-ready");
          };
          cleanup = disposeGraphics;
          const camera = new T.PerspectiveCamera(34, 1, 0.1, 60);
          camera.position.set(0, 0, 8.6);
          const environment = new RoomEnvironment();
          const generator = new T.PMREMGenerator(renderer);
          try {
            environmentMap = generator.fromScene(environment, 0.06);
            scene.environment = environmentMap.texture;
            scene.environmentIntensity = 0.85;
          } finally {
            environment.dispose();
            generator.dispose();
          }
          scene.add(new T.AmbientLight(0xc6cdff, 0.6));
          const key = new T.DirectionalLight(0xffffff, 2.2);
          key.position.set(1, 4, 5);
          scene.add(key);
          const fill = new T.PointLight(0x8d8dff, 14);
          fill.position.set(-3, 0, 3);
          scene.add(fill);
          const rim = new T.PointLight(0xffb19b, 12);
          rim.position.set(3, -1, 2);
          scene.add(rim);
          const group = new T.Group();
          group.rotation.set(0.2, -0.3, -0.32);
          scene.add(group);
          const sculpture = new T.Mesh(
            createRibbonGeometry(),
            new T.MeshPhysicalMaterial({
              vertexColors: true,
              metalness: 0.38,
              roughness: 0.3,
              clearcoat: 0.5,
              clearcoatRoughness: 0.3,
              iridescence: 0.16,
              iridescenceIOR: 1.3,
              envMapIntensity: 0.75,
            }),
          );
          sculpture.rotation.y = 0.15;
          group.add(sculpture);
          const positions = [
            new T.Vector3(-2.08, 0.82, 0.2),
            new T.Vector3(1.95, 0.36, -0.1),
            new T.Vector3(0.82, -1.84, 0.4),
          ];
          const accents = [0x9af2d0, 0xffa281, 0xc1b2ff];
          const gemGeometry = createGemGeometry();
          const nodes = positions.map((position, i) => {
            const material = new T.MeshStandardMaterial({
              color: accents[i],
              metalness: 0.28,
              roughness: 0.32,
            });
            const node = new T.Mesh(gemGeometry, material);
            node.rotation.set(0.18, i, 0.12);
            node.position.copy(position);
            group.add(node);
            const curve = new T.QuadraticBezierCurve3(
              position,
              position
                .clone()
                .multiplyScalar(0.62)
                .add(new T.Vector3(0, 0.4, 0.7)),
              position.clone().multiplyScalar(0.37),
            );
            group.add(
              new T.Line(
                new T.BufferGeometry().setFromPoints(curve.getPoints(36)),
                new T.LineBasicMaterial({
                  color: accents[i],
                  opacity: 0.28,
                  transparent: true,
                  depthWrite: false,
                }),
              ),
            );
            const pulse = new T.Mesh(
              new T.SphereGeometry(0.028, 12, 8),
              new T.MeshBasicMaterial({ color: accents[i] }),
            );
            group.add(pulse);
            return { node, curve, pulse };
          });
          const orbit = new T.Mesh(
            new T.TorusGeometry(2.15, 0.009, 8, 192),
            new T.MeshBasicMaterial({
              color: 0xa89fe9,
              opacity: 0.24,
              transparent: true,
              depthWrite: false,
            }),
          );
          orbit.rotation.set(0.85, 0.25, -0.3);
          group.add(orbit);
          // An etched orbital dial and tiny travelling beads give the sculpture
          // scale. Shared geometry keeps the additional detail inexpensive.
          const dial = new T.Group();
          dial.rotation.set(-0.72, 0.4, 0.26);
          const ticks: number[] = [];
          for (let i = 0; i < 64; i++) {
            const angle = (i / 64) * Math.PI * 2;
            const inner = i % 8 === 0 ? 2.28 : 2.34;
            for (const radius of [inner, 2.39]) {
              ticks.push(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
            }
          }
          const tickGeometry = new T.BufferGeometry();
          tickGeometry.setAttribute(
            "position",
            new T.Float32BufferAttribute(ticks, 3),
          );
          dial.add(
            new T.LineSegments(
              tickGeometry,
              new T.LineBasicMaterial({
                color: 0x98dfd2,
                transparent: true,
                opacity: 0.34,
                depthWrite: false,
              }),
            ),
          );
          const arc = new T.Mesh(
            new T.TorusGeometry(2.18, 0.012, 8, 160, Math.PI * 1.2),
            new T.MeshBasicMaterial({
              color: 0xffb29b,
              transparent: true,
              opacity: 0.54,
              depthWrite: false,
            }),
          );
          dial.add(arc);
          const beadGeometry = new T.SphereGeometry(0.065, 24, 16);
          const beads = accents.map((color, index) => {
            const bead = new T.Mesh(
              beadGeometry,
              new T.MeshStandardMaterial({
                color,
                metalness: 0.35,
                roughness: 0.2,
              }),
            );
            const angle = (index / 3) * Math.PI * 2;
            bead.position.set(
              Math.cos(angle) * 2.18,
              Math.sin(angle) * 2.18,
              0,
            );
            dial.add(bead);
            return bead;
          });
          group.add(dial);
          const dust = new Float32Array(48 * 3);
          for (let i = 0; i < 48; i++) {
            const a = i * 2.39996,
              r = 2 + (i % 9) * 0.08;
            dust[i * 3] = Math.cos(a) * r;
            dust[i * 3 + 1] = Math.sin(a) * r;
            dust[i * 3 + 2] = Math.sin(i * 1.7) * 0.7 - 1;
          }
          const dustGeometry = new T.BufferGeometry();
          dustGeometry.setAttribute("position", new T.BufferAttribute(dust, 3));
          group.add(
            new T.Points(
              dustGeometry,
              new T.PointsMaterial({
                color: 0xd0d5ff,
                size: 0.018,
                transparent: true,
                opacity: 0.6,
                depthWrite: false,
              }),
            ),
          );
          let visible = true,
            time = 0,
            last = 0,
            lastDraw = 0,
            contextLost = false,
            scrolling = false;
          let scrollTimer: number | undefined;
          let lastTick = 0;
          const budget = new RenderBudget();
          const setResolution = () => {
            const { ratio, pixels } = SCENE_BUDGETS[budget.quality];
            const area = Math.max(
              1,
              container.clientWidth * container.clientHeight,
            );
            renderer.setPixelRatio(
              Math.min(devicePixelRatio, ratio, Math.sqrt(pixels / area)),
            );
            renderer.setSize(container.clientWidth, container.clientHeight);
            document.documentElement.dataset.visualQuality = budget.quality;
            if (container.parentElement)
              container.parentElement.dataset.sceneQuality = budget.quality;
          };
          const interactionHost =
            container.closest<HTMLElement>(".studio-hero") ?? container;
          const pointer = { x: 0, y: 0, active: false, settleUntil: 0 };
          let bounds: DOMRect | null = null;
          const draw = () => {
            if (!contextLost) renderer.render(scene, camera);
          };
          const setLens = (snap = false, delta = 1 / 30) => {
            nodes.forEach(({ node, curve, pulse }, i) => {
              const target = current.current.lens === i ? 1.4 : 0.85;
              node.scale.setScalar(
                snap
                  ? target
                  : T.MathUtils.damp(node.scale.x, target, 5, delta),
              );
              pulse.visible = current.current.lens === i;
              if (snap)
                curve.getPoint((time * 0.18 + i * 0.33) % 1, pulse.position);
            });
          };
          const frame = (now: number) => {
            if (lastTick && budget.sample(now - lastTick)) setResolution();
            lastTick = now;
            // Full-rate response while interacting, a lighter ambient loop at rest.
            const limits = SCENE_BUDGETS[budget.quality];
            const fps =
              pointer.active || now < pointer.settleUntil
                ? limits.activeFps
                : limits.idleFps;
            if (now - lastDraw < 1000 / fps - 1) return;
            const delta = last ? Math.min((now - last) / 1000, 0.06) : 0;
            last = now;
            lastDraw = now;
            time += delta;
            sculpture.rotation.z = Math.sin(time * 0.16) * 0.14;
            sculpture.rotation.y = 0.15 + Math.sin(time * 0.13) * 0.28;
            dial.rotation.z = 0.26 + time * 0.035;
            arc.rotation.z = time * 0.075;
            beads.forEach((bead, index) => {
              const angle = time * 0.12 + (index / 3) * Math.PI * 2;
              bead.position.set(
                Math.cos(angle) * 2.18,
                Math.sin(angle) * 2.18,
                0,
              );
            });
            group.rotation.y = T.MathUtils.damp(
              group.rotation.y,
              -0.3 + pointer.x * 0.5 + current.current.lens * 0.14,
              7,
              delta,
            );
            group.rotation.x = T.MathUtils.damp(
              group.rotation.x,
              0.2 + pointer.y * 0.32,
              7,
              delta,
            );
            group.rotation.z = T.MathUtils.damp(
              group.rotation.z,
              -0.32 - pointer.x * 0.08,
              6,
              delta,
            );
            group.position.x = T.MathUtils.damp(
              group.position.x,
              pointer.x * 0.14,
              6,
              delta,
            );
            group.position.y = T.MathUtils.damp(
              group.position.y,
              Math.sin(time * 0.65) * 0.06 - pointer.y * 0.1,
              6,
              delta,
            );
            fill.position.x = T.MathUtils.damp(
              fill.position.x,
              -3 + pointer.x * 1.1,
              6,
              delta,
            );
            rim.position.y = T.MathUtils.damp(
              rim.position.y,
              -1 - pointer.y * 0.7,
              6,
              delta,
            );
            nodes.forEach(({ node, curve, pulse }, i) => {
              node.rotation.y = time * 0.3 + i;
              curve.getPoint((time * 0.18 + i * 0.33) % 1, pulse.position);
            });
            setLens(false, delta);
            draw();
          };
          const synchronize = () => {
            if (disposed || contextLost) return;
            const animate =
              current.current.enabled &&
              visible &&
              !document.hidden &&
              !scrolling;
            if (container.parentElement)
              container.parentElement.dataset.sceneActive = String(animate);
            last = 0;
            lastDraw = 0;
            lastTick = 0;
            budget.resetWindow();
            bounds = null;
            renderer.setAnimationLoop(animate ? frame : null);
            if (!current.current.enabled) {
              pointer.x = pointer.y = 0;
              pointer.active = false;
              setLens(true);
              draw();
            }
          };
          sync.current = synchronize;
          const move = (event: PointerEvent) => {
            if (event.pointerType !== "mouse" || !current.current.enabled)
              return;
            bounds ??= interactionHost.getBoundingClientRect();
            pointer.x = T.MathUtils.clamp(
              ((event.clientX - bounds.left) / Math.max(1, bounds.width) -
                0.5) *
                2,
              -1,
              1,
            );
            pointer.y = T.MathUtils.clamp(
              ((event.clientY - bounds.top) / Math.max(1, bounds.height) -
                0.5) *
                2,
              -1,
              1,
            );
            pointer.active = true;
          };
          const leave = () => {
            pointer.x = 0;
            pointer.y = 0;
            pointer.active = false;
            pointer.settleUntil = performance.now() + 900;
            bounds = null;
          };
          const onScroll = () => {
            leave();
            // Never raise the render rate while the browser is scrolling.
            // Keep the last frame visible; resume only after scrolling settles.
            pointer.settleUntil = 0;
            if (!current.current.enabled) return;
            if (!scrolling) {
              scrolling = true;
              synchronize();
            }
            window.clearTimeout(scrollTimer);
            scrollTimer = window.setTimeout(() => {
              scrolling = false;
              synchronize();
            }, 180);
          };
          const resize = new ResizeObserver(() => {
            bounds = null;
            setResolution();
            camera.aspect =
              container.clientWidth / Math.max(1, container.clientHeight);
            camera.position.z = camera.aspect < 1 ? 9.6 : 8.6;
            camera.updateProjectionMatrix();
            draw();
          });
          resize.observe(container);
          const visibility = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            synchronize();
          });
          visibility.observe(container);
          const loseContext = () => {
            contextLost = true;
            if (container.parentElement)
              container.parentElement.dataset.sceneActive = "false";
            renderer.setAnimationLoop(null);
            container.classList.remove("scene-ready");
            renderer.domElement.style.visibility = "hidden";
          };
          renderer.domElement.addEventListener("webglcontextlost", loseContext);
          document.addEventListener("visibilitychange", synchronize);
          interactionHost.addEventListener("pointermove", move, {
            passive: true,
          });
          interactionHost.addEventListener("pointerleave", leave);
          interactionHost.addEventListener("pointercancel", leave);
          window.addEventListener("scroll", onScroll, { passive: true });
          window.addEventListener("blur", leave);
          container.classList.add("scene-ready");
          setLens(true);
          synchronize();
          cleanup = () => {
            renderer.setAnimationLoop(null);
            sync.current = () => {};
            resize.disconnect();
            visibility.disconnect();
            document.removeEventListener("visibilitychange", synchronize);
            interactionHost.removeEventListener("pointermove", move);
            interactionHost.removeEventListener("pointerleave", leave);
            interactionHost.removeEventListener("pointercancel", leave);
            window.removeEventListener("scroll", onScroll);
            window.clearTimeout(scrollTimer);
            delete document.documentElement.dataset.visualQuality;
            window.removeEventListener("blur", leave);
            renderer.domElement.removeEventListener(
              "webglcontextlost",
              loseContext,
            );
            disposeGraphics();
          };
        },
      )
      .catch(() => {
        cleanup();
        container.classList.remove("scene-ready");
      });
    return () => {
      disposed = true;
      cleanup();
    };
  }, []);
  return (
    <div className="signal-visual" data-lens={lens}>
      <div ref={host} className="scene" aria-hidden="true">
        <div className="scene-fallback">
          <i />
          <i />
          <i />
        </div>
      </div>
      <button
        type="button"
        onClick={() => onLensChange(0)}
        aria-label="Focus evidence"
        aria-pressed={lens === 0}
        className={
          "floating-label label-source " + (lens === 0 ? "is-lit" : "")
        }
      >
        <ScanLine size={13} />
        <span>
          Evidence<small>Start with the source</small>
        </span>
      </button>
      <button
        type="button"
        onClick={() => onLensChange(1)}
        aria-label="Focus opportunity"
        aria-pressed={lens === 1}
        className={
          "floating-label label-signal " + (lens === 1 ? "is-lit" : "")
        }
      >
        <Radio size={13} />
        <span>
          Opportunity<small>Find the connection</small>
        </span>
      </button>
      <button
        type="button"
        onClick={() => onLensChange(2)}
        aria-label="Focus outreach"
        aria-pressed={lens === 2}
        className={
          "floating-label label-context " + (lens === 2 ? "is-lit" : "")
        }
      >
        <Send size={13} />
        <span>
          Outreach<small>Make it personal</small>
        </span>
      </button>
      <div className="orbit-fragment fragment-source" aria-hidden="true">
        <FileSearch size={13} />
        <span>
          <i />
          <i />
          <i />
        </span>
      </div>
      <div className="orbit-fragment fragment-route" aria-hidden="true">
        <span className="fragment-dot" />
        <svg viewBox="0 0 60 22">
          <path d="M2 18C16 18 15 5 29 9S41 16 57 3" />
        </svg>
        <ArrowUpRight size={12} />
      </div>
      <button
        type="button"
        className="scene-control"
        onClick={toggle}
        aria-label={enabled ? "Pause 3D animation" : "Play 3D animation"}
      >
        {enabled ? <Pause size={12} /> : <Play size={12} />}
        <span>{enabled ? "Living signal" : "Still signal"}</span>
      </button>
    </div>
  );
}
