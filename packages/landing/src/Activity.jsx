import { factory } from "@iter/design-tokens/motion.mjs";
import { SegmentedControl } from "@iter/ui";
import { useEffect, useRef, useState } from "react";
import { usePlayback } from "./playback";
import { Icon } from "./Details";
import { stages, columns, phaseWidths } from "./motion.mjs";

export function useVisible(ref) {
  const [visible, show] = useState(false);
  useEffect(() => {
    let inView = false;
    const update = () => show(inView && !document.hidden);
    const ob = new IntersectionObserver(
      ([e]) => {
        inView = e.isIntersecting;
        update();
      },
      { threshold: 0.25 },
    );
    document.addEventListener("visibilitychange", update);
    ob.observe(ref.current);
    return () => {
      ob.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [ref]);
  return visible;
}
const views = [
  {
    labels: ["Spend that shipped", "Below the line: spend that didn’t ship"],
    colors: ["var(--iter-spend-shipped)", "var(--iter-spend-unshipped)"],
    summary: ["$6,770 spent", " · $1,800 didn’t ship"],
  },
  {
    intro: "Each session, by how much help it needed:",
    labels: ["Autonomous", "Steered", "Reworked", "Taken over"],
    colors: ["var(--iter-spend-baseline)", "var(--iter-spend-low)", "var(--iter-spend-mid)", "var(--iter-spend-high)"],
    summary: ["45% autonomous", " · 13% taken over"],
  },
  {
    intro: "Each session, by the model that ran it:",
    labels: ["Opus 5.5", "Sonnet 5.5", "Haiku 5.5"],
    colors: ["var(--iter-spend-volume)", "var(--iter-spend-partial)", "var(--iter-spend-remaining)"],
    summary: ["30% of spend on Opus 5.5", " · 44% Sonnet 5.5 · 26% Haiku 5.5"],
  },
];
const money = (x) => "$" + x.toLocaleString("en-US");
export function Spend() {
  const el = useRef(null);
  const [mode, view] = useState(0),
    [stage, expand] = useState(-1),
    [paused, pause] = useState(false),
    [hover, setHover] = useState(null);
  const reveal = factory.stagger + factory.bar;
  const clearAt = reveal + views.length * factory.hold;
  const resetAt = clearAt + factory.clear;
  const cycle = resetAt + factory.rest;
  const clock = useRef(0);
  const inspecting = useRef(false);
  function showBars(t) {
    const progress =
      t < reveal
        ? t
        : t < clearAt
          ? reveal
          : Math.max(0, reveal - ((t - clearAt) * reveal) / factory.clear);
    const chart = el.current;
    chart.style.setProperty("--time", progress);
    chart.dataset.clearing = String(t >= clearAt);
  }
  usePlayback(el, paused, (dt, still) => {
    if (still) {
      showBars(reveal);
      return;
    }
    const old = clock.current;
    const holding = inspecting.current || stage >= 0;
    if (holding && old >= reveal && old < clearAt) return;
    let time = (old + Math.min(dt, 50)) % cycle;
    if (holding && old < reveal) time = Math.min(reveal, time);
    clock.current = time;
    if (old <= reveal || time >= clearAt || time < old) showBars(time);
    const next = time >= resetAt ? 0 : Math.min(views.length - 1,
      Math.floor(Math.max(0, time - reveal) / factory.hold));
    if (next !== mode) view(next);
  });
  function selectView(i) {
    if (i === mode) return;
    clock.current = reveal + factory.hold * i;
    showBars(clock.current);
    view(i);
  }
  const focus = stage,
    data = columns(mode, focus),
    { intro, labels, colors, summary } = views[mode];
  const highlight = hover?.day && data[hover.day - 1];
  const key = (i) => <em style={{ backgroundColor: colors[i] }} />;
  function track(e, phase) {
    const { left, width } = el.current.getBoundingClientRect(),
      r = e.currentTarget.getBoundingClientRect();
    const days = data.filter((d) => d.group === phase);
    const day =
      days[
        Math.max(
          0,
          Math.min(
            days.length - 1,
            Math.floor(((e.clientX - r.x) * days.length) / r.width),
          ),
        )
      ].day;
    setHover({
      phase,
      day,
      x: Math.min(width - 155, Math.max(0, e.clientX - left - 75)),
    });
  }
  return (
    <article
      className="spending"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") inspecting.current = true;
      }}
      onPointerLeave={() => {
        inspecting.current = false;
      }}
      style={{
        "--tracks-mobile": phaseWidths
          .map((n, i) => "minmax(0," + (i === focus ? 1.45 : 1) + "fr)")
          .join(" "),
        "--tracks": phaseWidths
          .map((n, i) => "minmax(0," + (i === focus ? n * 3 : n) + "fr)")
          .join(" "),
      }}
    >
      <div className="spread">
        <SegmentedControl
          label="Factory view"
          className="tabs"
          options={["Token waste", "Autonomy", "Models"].map(label => ({ label }))}
          value={mode}
          onValueChange={selectView}
        />
        <button
          className="playButton"
          aria-label={paused ? "Play" : "Pause"}
          aria-pressed={paused}
          onClick={() => pause(!paused)}
        >
          {paused ? "▷" : <Icon name="pause" />}
        </button>
      </div>
      <div className="legend">
        <div>
          {intro}
          {labels.map((name, i) => (
            <span key={i}>
              {key(i)}
              {name}
            </span>
          ))}
        </div>
        <div aria-live="polite">
          {stage < 0 ? (
            <>
              <b>{summary[0]}</b>
              {summary[1]}
            </>
          ) : (
            <b>
              {stages[stage][0]} · {money(stages[stage][1])}
            </b>
          )}
        </div>
      </div>
      <div
        ref={el}
        style={{
          "--reveal": reveal,
          "--stagger": factory.stagger,
          "--bar-time": factory.bar,
        }}
        className={"dayChart mode" + mode}
        role="img"
        aria-label="Daily spend across five project stages"
        data-play={!paused}
        onPointerLeave={() => setHover(null)}
        onPointerCancel={() => setHover(null)}
      >
        {stages.map(([name], n) => (
          <div
            className="dayGroup"
            key={name}
            data-focus={(hover?.phase ?? focus) === n}
            onClick={() => expand(stage === n ? -1 : n)}
            onPointerMove={(e) => track(e, n)}
            onPointerDown={(e) => track(e, n)}
          >
            {data
              .filter((d) => d.group === n)
              .map((d) => (
                <div
                  key={d.day}
                  className="daySlot"
                  style={{
                    opacity:
                      highlight?.day === d.day
                        ? 1
                        : (hover?.phase ?? focus) < 0 ||
                            d.group === (hover?.phase ?? focus)
                          ? 0.99
                          : 0.48,
                  }}
                >
                  <div
                    className="dayBar"
                    style={{
                      "--delay": ((d.day - 1) * factory.stagger) / data.length,
                      transformOrigin:
                        "center " +
                        (100 * d.positive) / (d.positive + d.negative) +
                        "%",
                      top: 60 - d.positive * 0.3 + "%",
                      height: (d.positive + d.negative) * 0.3 + "%",
                    }}
                  >
                    {d.shares.map((p, i) =>
                      p > 0.004 ? (
                        <div
                          key={i}
                          style={{
                            height: p * 100 + "%",
                            backgroundColor: colors[i],
                          }}
                        />
                      ) : null,
                    )}
                  </div>
                </div>
              ))}
          </div>
        ))}
        {highlight && (
          <div
            className="dayTip"
            style={{
              left: hover.x,
              [highlight.positive > highlight.negative ? "bottom" : "top"]: 4,
            }}
          >
            <div>
              Day {highlight.day}
              <span>{money(highlight.price)}</span>
            </div>
            {highlight.shares.map((p, i) =>
              p > 0.005 ? (
                <div key={i}>
                  {key(i)}
                  {mode ? labels[i] : ["Shipped", "Didn’t ship"][i]}
                  <span>
                    {mode
                      ? Math.round(p * 100) + "%"
                      : money(highlight.dollars[i])}
                  </span>
                </div>
              ) : null,
            )}
          </div>
        )}
      </div>
      <div className="stages">
        {stages.map(([name, cost], i) => (
          <button
            key={name}
            aria-expanded={stage === i}
            aria-pressed={stage === i}
            onMouseEnter={() => setHover({ phase: i })}
            onMouseLeave={() => setHover(null)}
            onClick={() => expand(stage === i ? -1 : i)}
          >
            {name}
            <span>{money(cost)}</span>
          </button>
        ))}
      </div>
    </article>
  );
}
