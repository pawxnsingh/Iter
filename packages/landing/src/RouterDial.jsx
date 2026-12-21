import { router } from "@iter/design-tokens/motion.mjs";
import { useRef, useState, useEffect, useCallback } from "react";
import { useVisible } from "./Activity";
export const turns = [
  ["Haiku 5.5", "Read schema.sql"],
  ["GPT-6.2 Sol", "Write the migration"],
  ["DeepSeek V4.1 Flash", "List what reads orders"],
  ["Opus 5.5", "Draft the migration plan"],
  ["GLM 5.3 Flash", "Run the test suite"],
  ["Gemini 4 Neon", "Review the diff"],
  ["Sonnet 5.5", "Fix the failing test"],
  ["GPT-6.2 Astra", "Trace how jobs get claimed"],
  ["Gemini 4 Hydrogen", "Write PLAN.md"],
  ["GLM 5.3", "Add a row lock"],
  ["Fable 5.2", "Find the race condition"],
  ["Gemini 4 Carbon", "Summarise the change"],
];
const order = [0, 2, 3, 1, 4, 6, 5, 8, 9, 7, 10, 11];
const wrap = (n) => ((n % 12) + 12) % 12;
const labelWidths = [86, 101, 158, 82, 117, 119, 95, 113, 147, 78, 85, 132];

// The labels travel on the outside of the arc. Make a tick about
// every ten CSS pixels, always placing one directly under each label.
function projection(width) {
  const radius = Math.max(1000, Math.round(width * 1.43));
  const pivot = radius + 76;
  const count = width < 768 ? 24 : 48;
  const pitch = 360 / count;
  const division = Math.round((radius * Math.PI * 2) / (count * 10));
  const radians = (Math.PI * 2) / (division * count);
  const end = radius - 76;
  const extent = Math.ceil(Math.asin(width / 2 / end) / radians) + 1;
  const height = Math.max(224, Math.round(136 + width * 0.09));
  return {
    width,
    height,
    radius,
    pivot,
    count,
    pitch,
    division,
    radians,
    extent,
  };
}
function ticks(frame, offset) {
  const { width, radius, pivot, division, radians, extent } = frame;
  let lines = "";
  const point = (r, angle) =>
    (width / 2 + Math.sin(angle) * r).toFixed(1) +
    " " +
    (pivot - Math.cos(angle) * r).toFixed(1);
  for (let i = -extent; i <= extent; i++) {
    const angle = i * radians;
    const q = i + offset * division;
    const nearest = Math.abs(q - Math.round(q / division) * division);
    const peak = 16 * Math.pow(Math.max(0, 1 - nearest / 3), 1.6);
    lines +=
      "M" + point(radius + peak, angle) + "L" + point(radius - 76, angle);
  }
  return lines;
}
// Fade the spokes radially, with extra length beneath the current model.
// The alpha field is constant during a drag and only depends on viewport size.
function radialFade({ width, height, pivot, radians }) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const ctx = c.getContext("2d");
  if (!ctx?.createImageData) return "";
  const pixels = ctx.createImageData(width, height);
  for (let x = 0; x < width; x++) {
    const u = Math.abs(x + 0.5 - width / 2);
    const opacity = 255 * Math.min(1, 1.45 - (2.5 * u) / width);
    for (let y = 0; y < height; y++) {
      const v = pivot - y - 0.5;
      const distance = pivot - Math.sqrt(u * u + v * v);
      const angle = Math.atan2(u, v);
      const limit =
        128 + 24 * Math.pow(Math.max(0, 1 - angle / (radians * 3)), 1.6);
      const index = (y * width + x) * 4;
      pixels.data[index] =
        pixels.data[index + 1] =
        pixels.data[index + 2] =
          255;
      pixels.data[index + 3] =
        opacity * Math.max(0, Math.min(1, (limit - distance) / 42));
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return c.toDataURL();
}
function Wheel({ offset, dragging, onRest }) {
  const svg = useRef(null),
    spokes = useRef(null),
    ring = useRef(null);
  const angle = useRef(offset);
  const [frame, setFrame] = useState(null);
  useEffect(() => {
    let width = 0;
    const observer = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width);
      if (!w || width === w) return;
      width = w;
      const p = projection(w);
      setFrame({ ...p, fade: radialFade(p) });
    });
    observer.observe(svg.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!frame) return;
    const initial = angle.current;
    const duration =
      dragging ||
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      initial === offset
        ? 0
        : router.settle + router.perStep * Math.abs(initial - offset);
    const start = performance.now();
    let request;
    function draw(now) {
      const t = duration
        ? Math.min(1, Math.max(0, (now - start) / duration))
        : 1;
      const eased = t < 0.5 ? 4 * t ** 3 : 1 - 4 * (1 - t) ** 3;
      const value = initial + (offset - initial) * eased;
      angle.current = value;
      ring.current.setAttribute(
        "transform",
        "rotate(" +
          -value * frame.pitch +
          " " +
          frame.width / 2 +
          " " +
          frame.pivot +
          ")",
      );
      spokes.current.setAttribute("d", ticks(frame, value));
      if (t < 1) request = requestAnimationFrame(draw);
      else if (!dragging) onRest(offset);
    }
    draw(start);
    return () => cancelAnimationFrame(request);
  }, [offset, frame, dragging, onRest]);
  return (
    <svg
      ref={svg}
      className="routingWheel"
      aria-hidden="true"
      viewBox={frame ? "0 0 " + frame.width + " " + frame.height : undefined}
    >
      {frame && (
        <>
          <defs>
            <mask
              id="routingFade"
              maskUnits="userSpaceOnUse"
              x={0}
              y={0}
              width={frame.width}
              height={frame.height}
            >
              <image
                href={frame.fade}
                width={frame.width}
                height={frame.height}
              />
            </mask>
          </defs>
          <g mask={frame.fade ? "url(#routingFade)" : undefined}>
            <path
              ref={spokes}
              stroke="currentColor"
              fill="none"
              strokeLinecap="round"
              strokeWidth={frame.count === 24 ? 1.25 : 1.5}
            />
          </g>
          <g ref={ring}>
            {Array.from({ length: frame.count }, (_, i) => {
              const index = i % turns.length;
              const w = labelWidths[index],
                x = frame.width / 2;
              return (
                <g
                  className="wheelLabel"
                  key={i}
                  transform={
                    "rotate(" +
                    i * frame.pitch +
                    " " +
                    x +
                    " " +
                    frame.pivot +
                    ")"
                  }
                  data-on={wrap(Math.round(offset)) === index}
                >
                  <rect x={x - w / 2} width={w} y={20} height={32} rx={16} />
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    x={x}
                    y={36}
                  >
                    {turns[index][0]}
                  </text>
                </g>
              );
            })}
          </g>
        </>
      )}
    </svg>
  );
}
export function RouterDial() {
  const root = useRef(),
    drag = useRef(),
    visible = useVisible(root);
  const [position, rotate] = useState(0),
    [manual, move] = useState(null),
    [focus, hold] = useState(false),
    [settled, setSettled] = useState(0);
  const current = wrap(position),
    turn = order.indexOf(current);
  const advance = useCallback((direction) => {
    const delta = wrap(order[wrap(turn + direction)] - current);
    rotate(position + (delta > 6 ? delta - 12 : delta));
  }, [turn, current, position]);
  useEffect(() => {
    if (
      !visible ||
      settled !== position ||
      focus ||
      manual !== null ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const timer = setTimeout(() => advance(1), router.hold);
    return () => clearTimeout(timer);
  }, [advance, position, focus, manual, visible, settled]);
  function finish(e) {
    if (!drag.current) return;
    const { x, pitch } = drag.current;
    const dx = x - e.clientX;
    const step =
      Math.abs(dx) < 6
        ? Math.round(
            (e.clientX -
              root.current.getBoundingClientRect().left -
              root.current.clientWidth / 2) /
              ((projection(root.current.clientWidth).radius * 2 * Math.PI) /
                projection(root.current.clientWidth).count),
          )
        : Math.round(dx / pitch) || Math.sign(dx);
    rotate(position + step);
    drag.current = null;
    move(null);
  }
  return (
    <div
      ref={root}
      className="route"
      tabIndex={0}
      role="group"
      aria-label="Model routing by turn"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          advance(e.key === "ArrowRight" ? 1 : -1);
        }
      }}
      onFocus={() => hold(true)}
      onBlur={() => hold(false)}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const { radius, count } = projection(root.current.clientWidth);
        drag.current = { x: e.clientX, pitch: (2 * Math.PI * radius) / count };
        move(0);
      }}
      onPointerMove={(e) => {
        if (drag.current)
          move((drag.current.x - e.clientX) / drag.current.pitch);
      }}
      onPointerUp={finish}
      onPointerCancel={() => {
        move(null);
        drag.current = null;
      }}
    >
      <Wheel
        offset={position + (manual || 0)}
        dragging={manual !== null}
        onRest={setSettled}
      />
      <b
        key={current}
        aria-live="polite"
        aria-label={turns[current].join(" — ")}
      >
        {Array.from(turns[current][1], (c, i) => (
          <span
            style={{
              animationDelay:
                Math.round(router.labelDelay + (i * router.labelSpread) / turns[current][1].length) + "ms",
            }}
            key={i}
          >
            {c === " " ? "\u00a0" : c}
          </span>
        ))}
      </b>
      <small>Turn {String(turn + 1).padStart(2, "0")}</small>
    </div>
  );
}
