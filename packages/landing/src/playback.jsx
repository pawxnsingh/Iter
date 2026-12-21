import { tokenStrip } from "@iter/design-tokens/motion.mjs";
import { useEffect, useRef, useState } from "react";

// Keep the animation clock local to each demo. Hidden time is never replayed.
export function usePlayback(element, paused, update) {
  const render = useRef(update);
  useEffect(() => {
    render.current = update;
  });
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame,
      previous,
      inView = false;
    function tick(now) {
      render.current(previous === undefined ? 0 : now - previous, false);
      previous = now;
      frame = requestAnimationFrame(tick);
    }
    function synchronize() {
      cancelAnimationFrame(frame);
      previous = undefined;
      if (motion.matches) render.current(0, true);
      else if (inView && !paused && !document.hidden)
        frame = requestAnimationFrame(tick);
    }
    const watch = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      synchronize();
    });
    watch.observe(element.current);
    document.addEventListener("visibilitychange", synchronize);
    motion.addEventListener("change", synchronize);
    synchronize();
    return () => {
      watch.disconnect();
      document.removeEventListener("visibilitychange", synchronize);
      motion.removeEventListener("change", synchronize);
      cancelAnimationFrame(frame);
    };
  }, [element, paused]);
}

const tokens = Array.from({ length: 9 }, (_, i) => i);
function tokenPose(index, time) {
  // Alternate sides on each pass, with a 600ms rest between sweeps.
  const fraction = Math.min(1, (time % tokenStrip.pass) / tokenStrip.sweep);
  const center = 4 - 6.8 * Math.cos(Math.PI * fraction);
  const angle = Math.PI / (1 + Math.exp(center - index));
  const cosine = Math.cos(angle);
  const radius =
    Math.abs(cosine) > 0.97 ? 6 : Math.max(1, Math.abs(cosine) * 6);
  return {
    rx: Math.round(radius * 100) / 100,
    fill: cosine < 0 === time < tokenStrip.pass ? "currentColor" : "var(--bg)",
  };
}
export function TokenStrip() {
  const strip = useRef(null);
  const time = useRef(0);
  const [paused, pause] = useState(false);
  usePlayback(strip, paused, (delta, still) => {
    time.current = still ? 0 : (time.current + delta) % (2 * tokenStrip.pass);
    for (const index of tokens) {
      const { rx, fill } = tokenPose(index, time.current);
      const token = strip.current.children[index];
      token.setAttribute("rx", rx);
      token.setAttribute("fill", fill);
    }
  });
  return (
    <button
      type="button"
      aria-pressed={paused}
      aria-label={(paused ? "Play" : "Pause") + " the token animation"}
      onClick={() => pause((value) => !value)}
    >
      <svg
        ref={strip}
        aria-hidden="true"
        width="126"
        height="14"
        viewBox="0 0 126 14"
        stroke="currentColor"
      >
        {tokens.map((i) => (
          <ellipse key={i} cx={7 + 14 * i} cy="7" ry="6" {...tokenPose(i, 0)} />
        ))}
      </svg>
    </button>
  );
}
