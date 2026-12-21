import { globe } from "@iter/design-tokens/motion.mjs";
import { observeTheme } from "./theme.mjs";
import { useRef, useEffect } from "react";
import { skills } from "./data.mjs";

const symbols = [
  "M3 4h1v5M3 9h2M9 6h12M9 12h12M9 18h12M2 15q3-2 3 0l-3 4h4",
  "M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
  "M6 5v14M6 10q12 0 12 8M6 10q12 0 12-6M4 4h4v3H4zM16 3h4v3h-4zM16 17h4v3h-4zM4 17h4v3H4z",
  "M3 20v-3q0-4 6-4t6 4v3M5 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0M16 4q6 4 0 7M17 14q5 1 4 6",
  "M5 21V4q4-3 8 0t8 0v10q-4 3-8 0t-8 0",
  "M4 12l5 5L21 5M20 13a9 9 0 1 1-5-9",
];
export function SkillIcon({ index, pin = false }) {
  if (index === 0) {
    return (
      <svg aria-hidden="true" viewBox="0 0 256 256" fill="currentColor">
        <path
          d={
            pin
              ? "M228,128a12,12,0,0,1-12,12H116a12,12,0,0,1,0-24H216A12,12,0,0,1,228,128ZM116,76H216a12,12,0,0,0,0-24H116a12,12,0,0,0,0,24ZM216,180H116a12,12,0,0,0,0,24H216a12,12,0,0,0,0-24ZM44,59.31V104a12,12,0,0,0,24,0V40A12,12,0,0,0,50.64,29.27l-16,8a12,12,0,0,0,9.36,22Zm39.73,96.86a27.7,27.7,0,0,0-11.2-18.63A28.89,28.89,0,0,0,32.9,143a27.71,27.71,0,0,0-4.17,7.54,12,12,0,0,0,22.55,8.21,4,4,0,0,1,.58-1,4.78,4.78,0,0,1,6.5-.82,3.82,3.82,0,0,1,1.61,2.6,3.63,3.63,0,0,1-.77,2.77l-.13.17L30.39,200.82A12,12,0,0,0,40,220H72a12,12,0,0,0,0-24H64l14.28-19.11A27.48,27.48,0,0,0,83.73,156.17Z"
              : "M224,128a8,8,0,0,1-8,8H104a8,8,0,0,1,0-16H216A8,8,0,0,1,224,128ZM104,72H216a8,8,0,0,0,0-16H104a8,8,0,0,0,0,16ZM216,184H104a8,8,0,0,0,0,16H216a8,8,0,0,0,0-16ZM43.58,55.16,48,52.94V104a8,8,0,0,0,16,0V40a8,8,0,0,0-11.58-7.16l-16,8a8,8,0,0,0,7.16,14.32ZM79.77,156.72a23.73,23.73,0,0,0-9.6-15.95,24.86,24.86,0,0,0-34.11,4.7,23.63,23.63,0,0,0-3.57,6.46,8,8,0,1,0,15,5.47,7.84,7.84,0,0,1,1.18-2.13,8.76,8.76,0,0,1,12-1.59A7.91,7.91,0,0,1,63.93,159a7.64,7.64,0,0,1-1.57,5.78,1,1,0,0,0-.08.11L33.59,203.21A8,8,0,0,0,40,216H72a8,8,0,0,0,0-16H56l19.08-25.53A23.47,23.47,0,0,0,79.77,156.72Z"
          }
        />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={symbols[index]} />
    </svg>
  );
}
// Spherical coordinates in degrees for the six coaching topics.
const topics = [
  [55, -36],
  [118, 14],
  [184, -20],
  [241, 28],
  [299, -31],
  [0, 12],
];
const rad = Math.PI / 180;
const tau = 2 * Math.PI;
const views = topics.map(([lon, lat]) => [-lon * rad, lat * rad]);
const anchors = views.map(([azimuth, elevation]) => [
  -Math.sin(azimuth) * Math.cos(elevation),
  Math.sin(elevation),
  Math.cos(azimuth) * Math.cos(elevation),
]);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const segments = 240;
const twists = [
  [0.15, -0.3, 0.72, 1.85],
  [0.7, 0.35, 0.62, -1.75],
  [2.25, -0.2, 0.72, 1.8],
  [2.8, 0.4, 0.62, -1.7],
  [4.35, -0.35, 0.72, 1.85],
  [4.9, 0.3, 0.62, -1.75],
];
function rotate([x, y, z], yaw, pitch) {
  const a = x * Math.cos(yaw) + z * Math.sin(yaw);
  const depth = z * Math.cos(yaw) - x * Math.sin(yaw);
  return [
    a,
    y * Math.cos(pitch) - depth * Math.sin(pitch),
    depth * Math.cos(pitch) + y * Math.sin(pitch),
  ];
}

// Twist each parallel around local centres, then tilt the polar axis.
function vertex(longitude, latitude) {
  for (const [x, y, spread, amount] of twists) {
    const u = wrap(longitude - x);
    const v = latitude - y;
    const rotation = amount * Math.exp(-(u * u + v * v) / (spread * spread));
    longitude = x + u * Math.cos(rotation) - v * Math.sin(rotation);
    latitude = y + u * Math.sin(rotation) + v * Math.cos(rotation);
  }
  const lat = Math.min(1.565, Math.max(-1.565, latitude));
  const u = Math.cos(lat) * Math.sin(longitude),
    v = Math.sin(lat);
  const sine = 0.9390993563190676,
    cosine = 0.34364574631604705;
  return new Float32Array([
    u * cosine - v * sine,
    u * sine + v * cosine,
    Math.cos(lat) * Math.cos(longitude),
  ]);
}
function sphere(count) {
  const lines = Array.from({ length: count }, (_, j) => {
    const latitude = (3.06 * (j + 0.5)) / count - 1.53;
    return Array.from({ length: segments + 1 }, (_, k) =>
      vertex((k / segments - 0.5) * tau, latitude),
    );
  });
  const targets = anchors.map(([x, y, z]) => {
    let score = -Infinity,
      nearest;
    lines.forEach((ring, row) =>
      ring.forEach(([a, b, c], col) => {
        const dot = a * x + b * y + c * z;
        if (dot > score) {
          nearest = [row, col % segments];
          score = dot;
        }
      }),
    );
    return nearest;
  });
  return { lines, targets };
}

// Material easing, with a short delay between neighbouring threads.
function interpolate(t) {
  if (t <= 0 || t >= 1) return Math.max(0, Math.min(1, t));
  let low = 0,
    high = 1;
  for (let i = 0; i < 18; i++) {
    const u = (low + high) / 2;
    if (u * (1.2 + u * (1.6 * u - 1.8)) < t) low = u;
    else high = u;
  }
  return low * low * (3 - 2 * low);
}

function projectMesh(
  ctx,
  model,
  focus,
  radius,
  angles,
  center,
  theme,
  hover,
  selected,
  pins,
) {
  const [x0, y0] = center;
  const [yaw, pitch] = angles;
  const ca = Math.cos(yaw),
    sa = Math.sin(yaw),
    cb = Math.cos(pitch),
    sb = Math.sin(pitch);
  const thin = new Path2D(),
    strong = new Path2D();
  model.lines.forEach((ring, j) => {
    let connected = false;
    const draw = (path, x, y, z) => {
      const d = z * ca - x * sa;
      if (d * cb + y * sb <= 0.28) {
        connected = false;
        return;
      }
      const left = x0 + radius * (x * ca + z * sa);
      const top = y0 + radius * (y * cb - d * sb);
      if (connected) path.lineTo(left, top);
      else path.moveTo(left, top);
      connected = true;
    };
    for (const point of ring) draw(thin, point[0], point[1], point[2]);
    const [row, col] = focus(j);
    const distance = (row - j) / 4;
    if (Math.abs(distance) >= 1) return;
    const extent = 16 * Math.sqrt(1 - distance * distance);
    connected = false;
    const sample = (t) => {
      const k = Math.floor(t),
        i = ((k % segments) + segments) % segments;
      const f = t - k;
      const a = ring[i],
        b = ring[i + 1];
      draw(
        strong,
        a[0] + (b[0] - a[0]) * f,
        a[1] + (b[1] - a[1]) * f,
        a[2] + (b[2] - a[2]) * f,
      );
    };
    sample(col - extent);
    for (let i = Math.floor(col - extent) + 1; i < col + extent; i++) sample(i);
    sample(col + extent);
  });
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.strokeStyle = theme.getPropertyValue("--ink").trim();
  ctx.lineWidth = 0.75;
  ctx.globalAlpha = 0.5;
  ctx.stroke(thin);
  ctx.lineWidth = Math.max(2.5, radius / 70);
  ctx.globalAlpha = 0.9;
  ctx.stroke(strong);
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.arc(x0, y0, radius - 0.5, 0, tau);
  ctx.stroke();
  const ink = ctx.strokeStyle;
  for (const [i, pin] of pins.entries()) {
    const [x, y, z] = rotate(anchors[i], yaw, pitch);
    const cx = x * radius,
      cy = y * radius;
    pin.style.left = "calc(50% + " + cx + "px)";
    pin.style.top = "calc(50% + " + cy + "px)";
    pin.style.visibility = z >= 0 || selected === i ? "visible" : "hidden";
    if (i === selected) continue;
    ctx.globalAlpha = z >= 0 ? 1 : 0.45;
    const size = hover === i ? 5 : 3.5;
    const circle = (r) => {
      ctx.beginPath();
      ctx.arc(x0 + cx, y0 + cy, r, 0, tau);
    };
    circle(size + 3);
    ctx.fillStyle = theme.getPropertyValue("--raised").trim();
    ctx.fill();
    circle(size);
    ctx.fillStyle = ctx.strokeStyle =
      hover === i ? ink : theme.getPropertyValue("--iter-globe-pin").trim();
    if (z >= 0) ctx.fill();
    else ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
export function Orb({ index, select }) {
  const canvas = useRef(),
    surface = useRef(),
    drag = useRef(null),
    frame = useRef();
  const angles = useRef(views[0]),
    moved = useRef(false),
    hover = useRef(-1);
  const model = useRef(),
    current = useRef(0),
    render = useRef(() => {}),
    focus = useRef(() => [0, 0]);
  useEffect(() => {
    const el = surface.current,
      paper = canvas.current,
      ctx = paper.getContext("2d");
    if (!ctx) return;
    const pins = el.querySelectorAll(".skillPin");
    const theme = getComputedStyle(el);
    function draw() {
      const width = el.clientWidth;
      if (!width) return;
      const stage = el.parentElement.clientWidth;
      const compact = window.innerWidth <= 760;
      const available = compact
        ? stage
        : el.parentElement.parentElement.clientWidth;
      const radius = Math.min(
        available * 0.33,
        compact ? 132 : 228.8,
        available > 800 ? (available + 24) / 4 - 32 : 150,
        width * 0.504,
      );
      const count = Math.max(8, Math.round((3.06 * radius) / 20));
      if (model.current?.lines.length !== count) {
        model.current = sphere(count);
        focus.current = () => model.current.targets[current.current];
      }
      const dpr = Math.min(2, devicePixelRatio);
      const side = paper.clientWidth;
      const pixels = Math.round(side * dpr);
      if (paper.width !== pixels) paper.width = paper.height = pixels;
      const x =
        side / 2 + (Math.round(available) % 2 && side % 2 === 0 ? -0.5 : 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, side, side);
      // Work in panel coordinates so anchors remain aligned on odd widths.
      const cx = available / 2,
        cy = compact ? 150 : 260;
      ctx.translate(x - cx, side / 2 - cy);
      projectMesh(
        ctx,
        model.current,
        focus.current,
        radius,
        angles.current,
        [cx, cy],
        theme,
        hover.current,
        current.current,
        pins,
      );
    }
    render.current = draw;
    const resize = new ResizeObserver(draw);
    resize.observe(el);
    resize.observe(el.parentElement);
    const stopTheme = observeTheme(draw);
    draw();
    return () => {
      resize.disconnect();
      stopTheme();
      cancelAnimationFrame(frame.current);
    };
  }, []);
  function settle(i) {
    cancelAnimationFrame(frame.current);
    current.current = i;
    if (!model.current) return;
    const start = performance.now(),
      from = angles.current;
    const delta = views[i].map((v, j) => wrap(v - from[j]));
    const dest = model.current.targets[i];
    const origin = focus.current(dest[0]);
    const span =
      (wrap(((dest[1] - origin[1]) * tau) / segments) * segments) / tau;
    const dir = Math.sign(dest[0] - origin[0]) || 1;
    const skip = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = globe.rowDelay * 8 + globe.sweep;
    function animate(t) {
      const elapsed = skip ? duration : t - start;
      angles.current = from.map(
        (a, k) => a + delta[k] * interpolate(elapsed / globe.rotate),
      );
      focus.current =
        elapsed >= duration
          ? () => dest
          : (row) => {
              const lag =
                globe.rowDelay * Math.min(8, Math.max(0, 4 + (origin[0] - row) * dir));
              const p = interpolate((elapsed - lag) / globe.sweep);
              return [
                origin[0] + (dest[0] - origin[0]) * p,
                origin[1] + span * p,
              ];
            };
      render.current();
      if (elapsed < duration) frame.current = requestAnimationFrame(animate);
    }
    animate(start);
  }
  useEffect(() => {
    settle(index);
  }, [index]);
  function lightPin(i) {
    hover.current = i;
    render.current();
  }
  function finish() {
    if (!drag.current) return;
    drag.current = null;
    if (!moved.current) {
      settle(index);
      return;
    }
    const depth = anchors.map((a) => rotate(a, ...angles.current)[2]);
    const best = depth.indexOf(Math.max(...depth));
    if (index === best) settle(index);
    else select(best);
  }
  return (
    <section
      ref={surface}
      className="orb"
      aria-label="Rotate to select a coaching skill"
      onKeyDown={(e) => {
        if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
          e.preventDefault();
          select((index + (e.key === "ArrowLeft" ? 5 : 1)) % 6);
        }
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        cancelAnimationFrame(frame.current);
        e.target.setPointerCapture(e.pointerId);
        drag.current = [e.clientX, e.clientY, ...angles.current];
        moved.current = false;
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        const [x, y, a, b] = drag.current,
          dx = e.clientX - x,
          dy = e.clientY - y;
        if (Math.hypot(dx, dy) < 4 && !moved.current) return;
        moved.current = true;
        angles.current = [
          a +
            (dx * Math.PI) /
              Math.min(380, surface.current.parentElement.clientWidth * 0.58),
          Math.max(-1.35, Math.min(1.35, b - dy * 0.007)),
        ];
        cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(() => render.current?.(true));
      }}
      onPointerUp={finish}
      onPointerCancel={() => {
        drag.current = null;
        settle(index);
      }}
    >
      <canvas ref={canvas} aria-hidden="true" />
      {skills.map(([name], i) => (
        <button
          type="button"
          key={name}
          className="skillPin"
          onPointerEnter={() => lightPin(i)}
          onPointerLeave={() => lightPin(-1)}
          onFocus={() => lightPin(i)}
          onBlur={() => lightPin(-1)}
          aria-label={name}
          aria-pressed={index === i}
          onClick={(e) => {
            if (!e.detail || !moved.current)
              select(i === index ? (i + 1) % 6 : i);
          }}
        >
          {i === index ? (
            <span>
              <SkillIcon index={index} pin />
            </span>
          ) : null}
        </button>
      ))}
    </section>
  );
}
