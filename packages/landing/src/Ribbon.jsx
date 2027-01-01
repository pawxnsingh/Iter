"use client";

import "@iter/design-tokens/art.css";
import { ribbon } from "@iter/design-tokens/motion.mjs";
import { observeTheme, readColors } from "./theme.mjs";
import { vertexShader, fragmentShader } from "./glass.mjs";
import { useRef } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { pose, layout, yaw, tilt, clampUnit } from "./motion.mjs";
import styles from "./ribbon.module.css";
gsap.registerPlugin(useGSAP);

// Rounded corners in the face plane, with a finer bevel along the glass edge.
function bladeGeometry(T) {
  const bevel = 0.08,
    corner = 0.04;
  const halfWidth = 0.375 - bevel,
    halfLength = 132 / 54 - bevel;
  const face = new T.Shape();
  face.moveTo(-halfWidth + corner, -halfLength);
  for (const [x, y] of [
    [1, -1],
    [1, 1],
    [-1, 1],
    [-1, -1],
  ]) {
    const u = x * halfWidth,
      v = y * halfLength;
    if (x !== y) {
      face.lineTo(u - x * corner, v);
      face.quadraticCurveTo(u, v, u, v - y * corner);
    } else {
      face.lineTo(u, v - y * corner);
      face.quadraticCurveTo(u, v, u - x * corner, v);
    }
  }
  const depth = 0.54 - bevel * 2;
  return new T.ExtrudeGeometry(face, {
    depth,
    bevelSegments: 6,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 6,
  }).translate(0, 0, -depth / 2);
}
function glass(T, canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  const camera = new T.PerspectiveCamera(5, 1, 0.1, (4 * 6400) / 54);
  const distance = 6400 / 54;
  camera.position.set(0, distance * Math.sin(tilt), distance * Math.cos(tilt));
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const geometry = bladeGeometry(T);
  const lift = new T.InstancedBufferAttribute(new Float32Array(96), 1);
  geometry.setAttribute("lift", lift);
  const tint = new T.Color(),
    floorColor = new T.Color();
  const material = new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { tint: { value: tint }, floorColor: { value: floorColor } },
  });
  const scene = new T.Scene(),
    mesh = new T.InstancedMesh(geometry, material, 96);
  mesh.rotation.y = yaw;
  mesh.frustumCulled = false;
  scene.add(mesh);
  mesh.updateMatrixWorld();
  const bar = new T.Object3D(),
    a = new T.Vector3(),
    b = new T.Vector3();
  let frame;
  function orient(x, angle) {
    bar.position.x = x;
    bar.rotation.x = (angle * Math.PI) / 180;
    bar.updateMatrix();
  }
  return {
    begin(f, color) {
      if (frame !== f) {
        frame = f;
        renderer.setSize(f.width, f.height, false);
        camera.aspect = f.width / f.height;
        camera.fov = (360 / Math.PI) * Math.atan(f.height / (12800 * f.scale));
        camera.updateProjectionMatrix();
      }
      tint.set(color);
      floorColor.copy(tint).multiplyScalar(0.8);
      mesh.count = 0;
    },
    proximity(x, angle, pointer) {
      orient(x, angle);
      for (const p of [a, b]) {
        p.set(0, p === a ? -132 / 54 : 132 / 54, 0)
          .applyMatrix4(bar.matrix)
          .applyMatrix4(mesh.matrixWorld)
          .project(camera);
        p.x = ((1 + p.x) * frame.width) / 2;
        p.y = ((1 - p.y) * frame.height) / 2;
      }
      const dx = b.x - a.x,
        dy = b.y - a.y,
        u = pointer.x - a.x,
        v = pointer.y - a.y;
      const k = clampUnit((u * dx + v * dy) / (dx * dx + dy * dy + 0.001));
      return Math.exp(
        -((u - k * dx) ** 2 + (v - k * dy) ** 2) / frame.pitch ** 2,
      );
    },
    add(x, angle, push) {
      orient(x, angle);
      lift.setX(mesh.count, push);
      mesh.setMatrixAt(mesh.count++, bar.matrix);
    },
    finish() {
      mesh.instanceMatrix.needsUpdate = lift.needsUpdate = true;
      renderer.render(scene, camera);
    },
    dispose() {
      mesh.dispose();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}

export default function Ribbon({ className = styles.hero }) {
  const root = useRef(null);
  useGSAP(() => {
    const el = root.current,
      [canvas, backup] = el.children;
    const ctx = backup.getContext("2d"),
      reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const lift = new Float32Array(96);
    let frame,
      engine,
      dead = false,
      visible = true,
      pointer,
      travel = 0,
      scroll = 0,
      sequence = 0,
      lastX = 0,
      lastTime = 0,
      wave = -1,
      palette = 0;
    function resolvePalette() {
      const [accent, selection, success, highlight, shadow] = readColors(el, [
        "accent", "selection", "success", "glass-highlight", "glass-shadow",
      ]);
      // Canvas normalizes RGB and hex before Three.js consumes the sRGB color.
      const swatches = [accent, selection, success].map((value) => {
        ctx.fillStyle = value;
        return ctx.fillStyle;
      });
      return { swatches, highlight, shadow };
    }
    let paints = resolvePalette();
    const sweepSeconds = ribbon.sweep / 1000;
    const turnSeconds = ribbon.turn / 1000;
    const cycle = sweepSeconds + turnSeconds;
    const entry = { amount: 0 };
    gsap.to(entry, { amount: 1, delay: ribbon.delay / 1000, duration: ribbon.enter / 1000, ease: "none" });
    function draw(_, ms = 16) {
      if (!visible || dead || document.hidden) return;
      const dt = Math.min(0.05, ms / 1000),
        still = reduce.matches;
      const { width, height, count, pitch, scale } = frame;
      // Align the resting twist with the hero at narrow and wide widths.
      // Travel starts at that same pose, even when motion is toggled.
      const origin = 0.0237 + 0.228 * clampUnit((width - 390) / 875);
      if (!still) {
        travel = (travel + (ribbon.travelPxPerSecond * dt) / pitch) % count;
        scroll +=
          (window.scrollY / innerHeight - scroll) * (1 - Math.exp(-ribbon.scrollResponse * dt));
      }
      if (wave >= 0) {
        if (wave < cycle / 2 && wave + dt >= cycle / 2) palette = (palette + 1) % 3;
        wave += dt;
        if (wave >= cycle) wave = -1;
      }
      const color = paints.swatches[palette];
      if (el.dataset.color !== color) el.dataset.color = color;
      if (engine) engine.begin(frame, color);
      else ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < count; i++) {
        let { x, arrival, angle } = pose(
          i,
          frame,
          still ? 1 : entry.amount,
          (still ? 0 : travel) - origin,
          still ? 0 : scroll,
        );
        if (!arrival) continue;
        const target =
          pointer && engine && !still ? engine.proximity(x, angle, pointer) : 0;
        lift[i] += (target - lift[i]) * (1 - Math.exp(-ribbon.hoverResponse * dt));
        const phase = clampUnit(
          (wave - sweepSeconds * clampUnit(0.5 + (x * pitch) / width)) / turnSeconds,
        );
        if (!still)
          angle +=
            32 * lift[i] +
            360 * (phase < 0.5 ? 4 * phase ** 3 : 1 - 4 * (1 - phase) ** 3);
        if (engine) engine.add(x, angle, lift[i]);
        else {
          const twist = (angle * Math.PI) / 180 + tilt;
          const h = scale * (29 + 235 * Math.abs(Math.cos(twist)));
          ctx.save();
          ctx.translate(
            width / 2 + x * pitch,
            height / 2 - x * pitch * Math.tan(yaw) * Math.sin(tilt),
          );
          ctx.transform(
            1,
            -0.14,
            Math.sin(twist) * -0.46 * Math.sign(Math.cos(twist)),
            1,
            0,
            0,
          );
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.roundRect(-19 * scale, -h / 2, 38 * scale, h, 4 * scale);
          ctx.fill();
          const gradient = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
          gradient.addColorStop(0, paints.highlight);
          gradient.addColorStop(1, paints.shadow);
          ctx.fillStyle = gradient;
          ctx.fill();
          ctx.restore();
        }
      }
      engine?.finish();
      backup.hidden = !!engine;
    }
    function resize() {
      const d = Math.min(2, devicePixelRatio);
      frame = layout(el.clientWidth, el.clientHeight);
      backup.width = frame.width * d;
      backup.height = frame.height * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      draw();
    }
    function move(e) {
      // Offsets stay in stage coordinates when the stage is rotated.
      pointer = { x: e.offsetX, y: e.offsetY };
    }
    function leave() {
      pointer = null;
    }
    function tap(e) {
      const now = e.timeStamp,
        x = e.offsetX;
      sequence =
        now - lastTime <= ribbon.tapWindow && x - lastX > 0.6 * frame.pitch
          ? sequence + 1
          : 1;
      lastTime = now;
      lastX = x;
      if (sequence === 3 && wave < 0) {
        sequence = 0;
        if (reduce.matches) {
          palette = (palette + 1) % 3;
          draw();
        } else wave = 0;
      }
    }
    function lost() {
      engine?.dispose();
      engine = null;
      draw();
    }
    const events = new AbortController(),
      options = { signal: events.signal };
    el.addEventListener("pointermove", move, options);
    el.addEventListener("pointerleave", leave, options);
    el.addEventListener("pointerdown", tap, options);
    canvas.addEventListener("webglcontextlost", lost, options);
    const resizeObserver = new ResizeObserver(resize);
    const observer = new IntersectionObserver(([item]) => {
      visible = item.isIntersecting;
      schedule();
      draw();
    });
    resize();
    resizeObserver.observe(el);
    observer.observe(el);
    function tick(t, ms) {
      if (!reduce.matches) draw(t, ms);
    }
    function schedule() {
      gsap.ticker.remove(tick);
      if (visible && !reduce.matches) gsap.ticker.add(tick);
    }
    reduce.addEventListener(
      "change",
      () => {
        schedule();
        draw();
      },
      options,
    );
    const stopTheme = observeTheme(() => {
      paints = resolvePalette();
      draw();
    });
    schedule();
    import("three")
      .then((T) => {
        if (dead) return;
        engine = glass(T, canvas);
        draw();
      })
      .catch(lost);
    return () => {
      dead = true;
      events.abort();
      gsap.ticker.remove(tick);
      stopTheme();
      observer.disconnect();
      resizeObserver.disconnect();
      engine?.dispose();
    };
  }, []);
  return (
    <div className={`${styles.stage} ${className}`} ref={root} aria-hidden="true">
      <canvas />
      <canvas />
    </div>
  );
}
