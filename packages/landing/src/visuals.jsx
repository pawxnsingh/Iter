import { field } from "@iter/design-tokens/motion.mjs";
import { observeTheme, readColors } from "./theme.mjs";
import { paintChapter } from "./chapterField.mjs";
import { paintDots } from "./dotField.mjs";
import { useEffect, useRef } from "react";
export function Field({ footer = false, optimize = false } = {}) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current,
      ctx = el.getContext("2d");
    if (!ctx?.beginPath) return;
    let id,
      active = false,
      last = -100;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    function palette() {
      const group = footer ? "footer" : "chapter";
      return readColors(el, ["base", "mid", "peak"].map(level => group + "-" + level));
    }
    let colors = palette();
    function draw(t) {
      if (!active) return;
      if (!footer && !motion.matches) id = requestAnimationFrame(draw);
      if (t - last < field.frame) return;
      last = t;
      const w = el.clientWidth,
        h = el.clientHeight,
        d = Math.min(devicePixelRatio, 2);
      if (el.width !== Math.round(w * d) || el.height !== Math.round(h * d)) {
        el.width = w * d;
        el.height = h * d;
      }
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const { width, height } = el.getBoundingClientRect();
      const phase = motion.matches ? 0 : t / field.phase;
      if (footer) paintDots(ctx, width, height, colors);
      else paintChapter(ctx, width, height, phase, colors, optimize);
    }
    const observer = new IntersectionObserver(([e]) => {
      active = e.isIntersecting;
      cancelAnimationFrame(id);
      if (active) draw(performance.now());
    });
    observer.observe(el);
    function redraw() {
      cancelAnimationFrame(id);
      last = -100;
      draw(performance.now());
    }
    const size = new ResizeObserver(redraw);
    size.observe(el);
    const stopTheme = observeTheme(() => {
      colors = palette();
      redraw();
    });
    motion.addEventListener("change", redraw);
    return () => {
      active = false;
      observer.disconnect();
      size.disconnect();
      stopTheme();
      motion.removeEventListener("change", redraw);
      cancelAnimationFrame(id);
    };
  }, [footer, optimize]);
  return <canvas className="field" aria-hidden="true" ref={ref} />;
}
export function Chapter({ id }) {
  if (id === "observe")
    return (
      <section id={id}>
        <Field />
      </section>
    );
  return (
    <section id={id}>
      <Field optimize />
      <div className="wrap">
        <div className="opener">
          <div>
            Token optimization
            <h2>
              Optimize
              <br />
              every token
            </h2>
          </div>
          <p>
            The same work for less spend: the right model for every prompt, and
            clearer briefs from the people directing agents.
          </p>
        </div>
        <div className="chapterLinks">
          <a href="#routing">
            Routing
            <span>
              Each prompt goes to the cheapest model that gets it right.
            </span>
          </a>
          <a href="#ai-skills">
            AI skills<span>See where clearer prompts could save tokens.</span>
          </a>
        </div>
      </div>
    </section>
  );
}
