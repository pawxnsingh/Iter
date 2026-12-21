"use client";
import { feedback } from "@iter/design-tokens/motion.mjs";
import { partnerLogos, storyLogos } from "./media.mjs";
import { brandName } from "@iter/brand/identity";
import { playLogoCut } from "@iter/brand/logo/cut.mjs";
import { useEffect, useState, useRef, useSyncExternalStore } from "react";
import { ButtonLink, SegmentedControl } from "@iter/ui";
import { Menu } from "./menus";
import { Chapter, Field } from "./visuals";
import { Orb, SkillIcon } from "./Globe";
import { languages, footerLists, summaries } from "./data.mjs";
import Ribbon from "./Ribbon";
import { groups, names, logos, skills, stories } from "./data.mjs";
import { CostPlot, Icon, TileLines } from "./Details";
import { RouterDial } from "./RouterDial";
import { TokenStrip } from "./playback";
import { Spend } from "./Activity";
const base = "https://weaveos.com/",
  signup = "https://app.weaveos.com/sign-up",
  github = "https://github.com/weave-os/router";
const href = (p) =>
  p.startsWith("https:") || p.startsWith("#") ? p : base + p;
function Button({ to = "demo", children = "Book a demo", alt = false }) {
  return (
    <ButtonLink href={href(to)} variant={alt ? "neutral" : "primary"}
      className={alt ? "btn alt" : "btn"}>
      {children}
    </ButtonLink>
  );
}
function Actions() {
  return (
    <div className="actions">
      <Button />
      <Button to={signup} alt>
        Start for free
      </Button>
    </div>
  );
}
function Brand({ symbol = false }) {
  return (
    <a
      className="brand"
      href="#top"
      aria-label={`${brandName} home`}
      onPointerEnter={symbol ? undefined : playLogoCut}
      onFocus={symbol ? undefined : playLogoCut}
    >
      <span className={symbol ? "iter-mark" : "iter-lockup"} aria-hidden="true" />
    </a>
  );
}
function Links({ links, icons }) {
  return Object.entries(links).map(([key, path]) => (
    <a key={key} href={href(path)}>
      {icons && <Icon name={key.split(" ")[0]} />}
      {icons && key.startsWith("GitHub ") ? (
        <>
          GitHub <span>{key.slice(7)}</span>
        </>
      ) : (
        key
      )}
    </a>
  ));
}
function Navigation() {
  const [mobile, setMobile] = useState(false),
    [open, setOpen] = useState(""),
    [active, setActive] = useState("");
  const ref = useRef(null);
  useEffect(() => {
    if (!mobile) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobile]);
  useEffect(() => {
    function reset() {
      if (window.innerWidth > 1023) {
        setMobile(false);
        setOpen("");
      }
    }
    window.addEventListener("resize", reset);
    return () => window.removeEventListener("resize", reset);
  }, []);

  useEffect(() => {
    function close(e) {
      if (
        e.key === "Escape" ||
        (e.type === "pointerdown" && !ref.current.contains(e.target))
      ) {
        setOpen("");
        setMobile(false);
      }
    }
    function scroll() {
      let current = "";
      for (const id of [
        "observe",
        "org",
        "factory",
        "engineering",
        "optimize",
        "routing",
        "skills",
        "proof",
      ])
        if (document.getElementById(id).getBoundingClientRect().top < 150)
          current = id;
      setActive(current);
    }
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", close);
    return () => {
      window.removeEventListener("scroll", scroll);
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);
  const optimize = ["optimize", "routing", "skills"].includes(active);
  return (
    <header
      ref={ref}
      onMouseLeave={() => {
        if (!mobile) setOpen("");
      }}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) {
          setOpen("");
          setMobile(false);
        }
      }}
    >
      <div className="wrap bar">
        <Brand />
        <nav
          aria-label="Primary"
          className={mobile ? "expanded" : ""}
          data-sub={!!open}
        >
          {mobile && (
            <div className="phoneHead">
              {open ? (
                <button onClick={() => setOpen("")}>‹　Back</button>
              ) : (
                <Brand />
              )}
              <button
                aria-label="Close menu"
                onClick={() => {
                  setOpen("");
                  setMobile(false);
                }}
              >
                ×
              </button>
            </div>
          )}
          {Object.keys(groups).map((label) => (
            <div
              className="menuGroup"
              data-open={open === label}
              key={label}
              onMouseEnter={() => {
                if (!mobile && matchMedia("(hover:hover)").matches)
                  setOpen(label);
              }}
            >
              <button
                aria-expanded={open === label}
                onClick={(e) =>
                  setOpen(
                    open === label &&
                      (mobile ||
                        e.detail === 0 ||
                        !matchMedia("(hover:hover)").matches)
                      ? ""
                      : label,
                  )
                }
              >
                {label}
              </button>
              {open === label && <Menu label={label} />}
            </div>
          ))}
          <a onMouseEnter={() => setOpen("")} href={base + "pricing"}>
            Pricing
          </a>
          <a className="mobile" href={github}>
            GitHub <span>6.5k</span>
          </a>
          {mobile && (
            <div className="phoneFoot">
              <Button to={signup} alt>
                Sign in
              </Button>
              <Button />
            </div>
          )}
        </nav>
        <div
          className="right"
          onMouseEnter={() => {
            if (!mobile) setOpen("");
          }}
        >
          <a className="git" href={github}>
            GitHub <span>6.5k</span>
          </a>
          <a className="signin" href={signup}>
            Sign in
          </a>
          <Button />
          <button
            className="mobile"
            aria-label={mobile ? "Close menu" : "Open menu"}
            aria-expanded={mobile}
            onClick={() => {
              setMobile(!mobile);
              setOpen("");
            }}
          >
            {mobile ? "×" : <i className="hamburger" />}
          </button>
        </div>
      </div>
      {active && active !== "proof" && !mobile && (
        <div className="wrap rail">
          <b>{optimize ? "Optimize" : "Observe"}</b>
          {(optimize
            ? ["Routing", "Skills"]
            : ["Org", "Factory", "Engineering"]
          ).map((k) => (
            <a
              key={k}
              aria-current={
                active === k.toLowerCase() ||
                (active === "observe" && k === "Org")
                  ? "location"
                  : undefined
              }
              href={
                "#" +
                ({
                  Org: "workstreams",
                  Engineering: "human",
                  Skills: "ai-skills",
                }[k] || k.toLowerCase())
              }
            >
              {k === "Skills" ? "AI skills" : k}
            </a>
          ))}
        </div>
      )}
    </header>
  );
}
function Hero() {
  return (
    <section id="hero">
      <div className="wrap">
        <div className="label">
          {brandName} <span>AI observability for engineering</span>
        </div>
        <div className="headline">
          <h1>
            Observe and optimize
            <br />
            every token
          </h1>
          <p>
            <b>{brandName} shows what your AI spend bought,</b> then routes your
            prompts to the best model that gets them right.
          </p>
        </div>
        <Actions />
      </div>
      <Ribbon />
      <div className="wrap">
        <span>Built for engineering teams at</span>
        <div className="mask">
          <div className="ticker">
            {[0, 1].map((n) => (
              <div key={n} aria-hidden={!!n}>
                {logos.map((id, i) => (
                  <div key={id}>
                    {/* Local wordmarks retain their intrinsic dimensions in the scrolling rail. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={partnerLogos[id]}
                      alt={names[i]}
                      onError={(e) => {
                        e.currentTarget.hidden = true;
                        e.currentTarget.nextElementSibling.hidden = false;
                      }}
                    />
                    <strong hidden>{names[i]}</strong>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="stats">
          {[
            ["8M+", "Pull requests analyzed"],
            ["25k+", "Engineers"],
            ["50+", "AI tools"],
            ["1,000+", "Organizations benchmarked"],
          ].map(([v, l]) => (
            <div key={l}>
              <em>{v}</em>
              <span>{l}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
function Title({ tag, title, copy, url, action }) {
  return (
    <div className="title">
      <span>{tag}</span>
      <h2>{title}</h2>
      {copy && <p>{copy}</p>}
      <Button to={url}>{action}</Button>
      {tag === "Routing" && (
        <Button to={github} alt>
          {brandName} Router on GitHub
        </Button>
      )}
    </div>
  );
}
function Rows({ rows, icons }) {
  return rows.map(([k, v], i) => (
    <div className="line" key={k}>
      {icons && (
        <i>
          <Icon name={icons[i]} />
        </i>
      )}
      <b>{k}</b>
      <span>{v}</span>
    </div>
  ));
}
function Card({ title, children, skin = "" }) {
  return (
    <article className={skin}>
      {skin === "wine" && <div className="wineSurface" aria-hidden="true" />}
      <h3>{title}</h3>
      {children}
    </article>
  );
}
function Org() {
  const [task, set] = useState(2),
    tasks = [
      ["Idempotency keys", "Left unfinished", "9 turns"],
      ["Update runbook", "Planned", ""],
      ["Fix retry bug", "Waiting on you", "Turn 24"],
    ];
  return (
    <section className="part center" id="org">
      <span className="anchor" id="workstreams" />
      <Title
        tag="Org observability"
        title="Trace every token across your organization"
        copy="See what each turn costs in engineer-led sessions and autonomous factory runs."
        url="products/token-intelligence"
        action="Explore org observability"
      />
      <div className="mosaic">
        <Card title="From project to task">
          <div className="line">
            <b>
              <Icon name="folder" />
              Checkout reliability
            </b>
            <span>3 tasks</span>
          </div>
          {tasks.map(([name, status, n], i) => (
            <button
              className="task"
              aria-pressed={task === i}
              key={name}
              onClick={() => set(i)}
            >
              <i className="taskMarker">
                <Icon name={["branch", "notes", "list"][i]} />
              </i>
              {name}
              <span>
                {status} <small>{n}</small>
              </span>
            </button>
          ))}
        </Card>
        <Card title="Dive into every session" skin="wine">
          <p>
            {
              [
                "The key expired before the retry finished.",
                "The runbook update is queued.",
                "The agent needs a retry limit for the checkout worker.",
              ][task]
            }
          </p>
          <div className="console">
            <aside aria-hidden="true">
              <span className="railMark">
                <span className="iter-mark" aria-hidden="true" />
              </span>
              {["grid", "layer", "output", "team"].map((icon) => (
                <span key={icon}>
                  <Icon name={icon} />
                </span>
              ))}
            </aside>
            <div className="workspacePane">
              <div className="crumb">
                <Icon name="layer" />
                Workstreams
              </div>
              <div className="taskTree">
                <div>
                  <Icon name="layer" />
                  Checkout reliability <span>Project</span>
                </div>
                <div>
                  <Icon name="list" />
                  {tasks[task][0]} <span>Task</span>
                </div>
                <div>
                  <Icon name="code" />
                  Session{" "}
                  <span>
                    {task === 2 ? "Turns 1–24" : tasks[task][2] || "Planned"}
                  </span>
                </div>
                <div className="axis">
                  Phase{" "}
                  <div className="turnLabels">
                    <span>Turn 1</span>
                    <span>8</span>
                    <span>16</span>
                    <span>24</span>
                  </div>
                </div>
                {["Exploring", "Planning", "Building"].map((k, i) => (
                  <div className="phase" key={k}>
                    {k}
                    <div className="runTrack">
                      {task !== 1 && (
                        <i
                          style={{
                            gridColumnStart: [1, 5, 7][i],
                            gridColumnEnd: "span " + [4, 2, task ? 2 : 3][i],
                          }}
                        />
                      )}
                      {task === 2 && i === 2 && (
                        <>
                          <i className="latestRun" />
                          <i className="waitingTurn" />
                        </>
                      )}
                    </div>
                  </div>
                ))}
                <div className="sessionNote">
                  <span>
                    {["Turns 8–9", "Planned", "Turns 22–23 · 10:18"][task]}
                  </span>
                  {
                    [
                      "Investigated duplicate payment IDs.",
                      "No session yet.",
                      "Added a retry policy to the worker.",
                    ][task]
                  }
                </div>
              </div>
            </div>
          </div>
        </Card>
        <a className="tile blue" href={base + "products/token-intelligence"}>
          <TileLines />
        </a>
        <a className="tile olive" href={base + "cost-per-pr"}>
          <TileLines factory />
        </a>
        <Card title="AI adoption across your team">
          <p>17 of 18 engineers used AI at least moderately this week.</p>
          <div className="adoptionStack">
            <div>
              <div className="cohort">
                <i>
                  <Icon name="signal" />
                </i>
                Power users <span>78%</span>
              </div>
              <div className="adoptionBar">
                <i />
                <i />
                <i />
              </div>
              14 of 18 engineers
            </div>
            <div>
              <div className="cohort">
                <Icon name="moderate" />
                Moderate use <span>17%</span>
              </div>
            </div>
            <div>
              <div className="cohort">
                <Icon name="below" />
                Below moderate <span>6%</span>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </section>
  );
}
function Tabs({ labels, value, select, icons = false, cues = false }) {
  return (
    <SegmentedControl
      label={icons ? "Theme" : cues ? "Highlight a phrase" : "Select a skill"}
      className="tabs"
      value={value}
      onValueChange={select}
      options={labels.map((label, i) => ({
        label,
        iconOnly: icons,
        content: icons ? <Icon name={label} /> : cues ? (
          <><Icon name={i === 0 ? "decision" : "question"} />{label}</>
        ) : label,
      }))}
    />
  );
}
function Factory() {
  return (
    <section id="factory" className="part">
      <Title
        tag="Factory observability"
        title="See where your AI spend goes, from plan to merge"
        copy="Follow one initiative through five stages, from exploration to the work that shipped."
        url="cost-per-pr"
        action="Explore cost per PR"
      />
      <Spend />
      <div className="cards two">
        <Card title="PR autonomy">
          <p>
            Four in five merged agent PRs went through review without anyone
            stepping in.
          </p>
          <div className="autonomy">
            {["Autonomous", "Taken over", "Steered", "Reworked"].map((v, i) => (
              <div key={v}>
                {v}
                <span>
                  <i
                    style={{
                      background: ["var(--iter-metric-gain)", "var(--iter-chapter-peak)", "var(--iter-metric-volume)", "var(--iter-metric-other)"][
                        i
                      ],
                    }}
                  />
                  {[80, 14, 4, 2][i]}%
                </span>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Identify, iterate, deploy">
          <p>
            Find what reviewers keep flagging, refine the fix, and ship it as a
            rule every agent follows.
          </p>
          <div className="reviewLoop">
            <Rows
              icons={["flag", "refresh", "cube"]}
              rows={[
                ["Missing live regions", "7 reviews"],
                ["Save status announced", "1 fix"],
                ["Rule for every agent", "ui_agent"],
              ]}
            />
          </div>
        </Card>
      </div>
    </section>
  );
}
function Engineering() {
  return (
    <section className="part" id="engineering">
      <span className="anchor" id="human" />
      <Title
        tag="Engineering observability"
        title="See what shipped with AI"
        copy="Compare what your team shipped with what it spent on AI."
        action="Explore engineering observability"
        url="products/engineering-intelligence"
      />
      <div className="cards">
        <Card title="Where agent tokens go">
          <p>60% of tokens used Oct 5–Nov 12 were linked to a merged PR.</p>
          <div className="tokenBars">
            {["All sessions", "With a PR", "PR merged"].map((label, i) => (
              <div key={label}>
                <em>{["76.9", "59.8", "46.0"][i]}M</em>
                <span>{label}</span>
                <div
                  style={{
                    height: "calc(var(--iter-metric-height) * var(--fraction))",
                    "--fraction": [1, 0.7777171, 0.5980939][i],
                  }}
                />
              </div>
            ))}
          </div>
        </Card>
        <Card title="From session to pull request" skin="wine">
          <p>A 30-minute walkthrough with your own repos and agents.</p>
          <Button>
            Book a demo
            <Icon name="arrow" />
          </Button>
          <div className="codeViewport">
            <div className="codePanel">
              <div className="traceHeader">
                <Icon name="merge" />
                Round invoice totals
                <ins>
                  <Icon name="check" />
                  Merged
                </ins>
              </div>
              <p>
                <Icon name="code" />
                Agent session <span>$0.38</span>
              </p>
              <div className="fileName">invoice-total.test.ts</div>
              <pre>
                <span>
                  {
                    '  const invoice = makeInvoice({ items: [{ quantity: 1, unitPrice: 8.375 }], currency: "USD" });'
                  }
                </span>
                <span>{"  expect(formatInvoiceTotal(invoice))"}</span>
                <del>{'−   .toBe("$8.375");'}</del>
                <ins>{'+   .toBe("$8.38");'}</ins>
              </pre>
            </div>
          </div>
        </Card>
        <Card title="Change in engineer output">
          <p>6 of 7 people shipped more than the week before.</p>
          <div className="reading medianPanel">
            <div>
              <Icon name="team" />
              Median change <strong>+46%</strong>
            </div>
            <div className="range">
              <span>0%</span>
              <span>Median</span>
            </div>
            <div className="ends">
              −40% <b>+62%</b>
            </div>
            <div className="result">
              Middle five engineers <b>+34% to +59%</b>
            </div>
          </div>
        </Card>
        <Card title="Engineering output and quality">
          <p>Team output versus the previous 14 weeks.</p>
          <div className="reading outputPanel">
            <div>
              <Icon name="chart" />
              Code output <strong>+118%</strong>
              <b>41K points</b>
            </div>
            <div>
              <Icon name="merge" />
              Merged PRs <strong>+105%</strong>
              <b>7,782</b>
            </div>
            <div>
              <Icon name="pulse" />
              Bugs per 1K points <strong>24.2</strong>
            </div>
            <div className="result">
              Bug rate vs. prior 3 months <strong>−28%</strong>
            </div>
          </div>
        </Card>
        <Card title="AI cost per output" skin="wide">
          <p>AI spend per expert hour of AI-attributed code output.</p>
          <div className="reading costPanel">
            <div>
              <span className="cost">$2.08</span>per expert hour
              <strong>−12%</strong>
            </div>
            <CostPlot />
            <div className="ends">
              Oct 7<b>Dec 7</b>
            </div>
            <div className="result">
              Previous 2 months <b>$2.36</b>
            </div>
          </div>
        </Card>
      </div>
    </section>
  );
}
function InstallDial() {
  return (
    <svg
      className="miniDial"
      viewBox="0 0 400 112"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {Array.from({ length: 55 }, (_, i) => {
        const tick = i - 27;
        const angle = (tick * 24 * Math.PI) / (27 * 180);
        const reach =
          20 + 36 * Math.pow(Math.max(0, 1 - Math.abs(tick) / 6), 1.6);
        const point = (radius) =>
          [200 + radius * Math.sin(angle), 620 - radius * Math.cos(angle)]
            .map((value) => value.toFixed(1))
            .join(" ");
        return (
          <path
            key={i}
            d={`M${point(560)}L${point(560 + reach)}`}
            style={{
              "--strength": (1 - (0.55 * Math.abs(tick)) / 27).toFixed(2),
              animationDelay: -Math.abs(tick) * feedback.tick + "ms",
            }}
          />
        );
      })}
    </svg>
  );
}
function Routing() {
  const [copy, setCopy] = useState("Copy");
  return (
    <section className="part" id="routing">
      <Title
        tag="Routing"
        title="Match every prompt to the right model"
        copy={`${brandName} reads each turn your agent takes and sends it to the cheapest model that gets it right.`}
        action={`Explore ${brandName} Router`}
        url="products/router"
      />
      <RouterDial />
      <div className="cards">
        <Card title="Route each task to the best model">
          <p>Each turn goes to the model that can finish it.</p>
          <div className="routingFlow">
            <div className="routerTicket">
              <div className="prompt">
                <span>
                  <Icon name="chat" />
                  “push and post replies”
                </span>
              </div>
              <div className="routerReceipt">
                <div className="spread">
                  <Icon name="routing" />
                  Router picked <ins>$9.26 less</ins>
                </div>
                <Rows
                  rows={[
                    ["Claude Haiku 5.5", "$1.54"],
                    ["Claude Opus 5.5", "$10.80"],
                  ]}
                />
              </div>
            </div>
          </div>
        </Card>
        <Card title="It solved more tasks while spending less">
          <p>
            62.1% of Terminal‑Bench 4.0 tasks solved, against GPT‑6 Astra’s
            60.6%, with two attempts at each.
          </p>
          <div className="benchmark">
            <span>
              <Icon name="code" />
              Terminal-Bench 4.0
            </span>
            {[`${brandName} Router`, "GPT-6 Astra"].map((n, i) => (
              <div key={n}>
                <div className="spread">
                  {n}
                  <b>{41 - i} / 66</b>
                </div>
                <div className="squares">
                  {Array.from({ length: 66 }, (_, j) => (
                    <i key={j} data-solved={j < 41 - i} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
        <Card title="One command to install" skin="wine">
          <p>
            It sits in front of the agents you already use. Nothing else
            changes.
          </p>
          <InstallDial />
          <button
            className="command"
            aria-label="Copy install command"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText("npx @weave-os/router");
                setCopy("Copied ✓");
                setTimeout(() => setCopy("Copy"), feedback.clipboard);
              } catch {
                setCopy("Select the command above to copy");
              }
            }}
          >
            <span>$</span>
            <code>npx @weave-os/router</code>
            <span role="status">
              {copy === "Copy" ? <Icon name="copy" /> : copy}
            </span>
          </button>
        </Card>
      </div>
    </section>
  );
}
function Skills() {
  const [index, select] = useState(0),
    [phrase, pick] = useState(0);
  return (
    <section id="skills" className="part">
      <span className="anchor" id="ai-skills" />
      <div className="cards two">
        <Title
          tag="AI skills"
          title="See how engineers direct their agents, and where clearer prompts could save tokens"
          copy={
            <>
              <span>
                <b>Six skills, read from sessions</b>{brandName} reads agent sessions
                for planning, context, parallel work, collaboration, leadership
                and verification.
              </span>
              <span>
                <b>Fewer corrections, fewer tokens</b>Every correction is
                another agent turn, and every turn costs tokens.
              </span>
            </>
          }
          url="ai-skills"
          action="Explore AI skills"
        />
        <article>
          <Tabs
            labels={skills.map((s) => s[0])}
            value={index}
            select={select}
          />
          <div className="skillScene">
            <div>
              <i className="skillGlyph">
                <SkillIcon index={index} />
              </i>
              <h3>{skills[index][0]}</h3>
              <span>{skills[index][1]}</span>
            </div>
            <Orb index={index} select={select} />
            <div>
              <span className="promptAuthor">
                <Icon name="account" />
                Engineer’s prompt
              </span>
              <blockquote>{skills[index][2]}</blockquote>
              <span className="sessionTag">Session: payment retry</span>
            </div>
          </div>{" "}
        </article>
      </div>
      <div className="cards two">
        <Card title="Every prompt, rated">
          <p>Spot prompts that leave too much for the agent to decide.</p>
          <div className="promptDeck">
            {[
              "Look into the timeout customers are seeing at checkout and find out why their payments take so long.",
              "Check whether the first charge went through before the checkout worker sends the payment a second time.",
              "When checkout times out, retry the payment and update the tests so the customer can finish their order.",
              "Use the same payment ID for both workers and show me the trace when they try to retry the charge at once.",
              "Add a regression test for the duplicate charges we saw after customers retried a payment at checkout.",
            ].map((item, i) => (
              <div key={item}>
                <i>
                  {
                    <Icon
                      name={["flag", "check", "flag", "person", "flag"][i]}
                    />
                  }
                </i>
                <span>{item}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Rewriting a prompt" skin="rewrite">
          <p>Compare the two prompts and highlight what changed.</p>
          <div className="editor">
            <div>
              <Icon name="chatPair" />
              Session <span>/</span>
              <strong>Payment retry</strong>
            </div>
            <div className="original">
              <small>
                <Icon name="user" />
                Original prompt
              </small>
              When checkout times out, retry the payment and update the tests so
              the customer can finish their order.
            </div>
            <div className="revision">
              <small>
                <Icon name="sparkle" />
                Suggested rewrite
              </small>
              <blockquote>
                <mark className={phrase === 0 ? "selected" : ""}>
                  Keep automatic retries.
                </mark>{" "}
                If the charge succeeds but the response times out,{" "}
                <mark className={phrase === 1 ? "selected" : ""}>
                  could the retry charge the customer twice?
                </mark>{" "}
                Show me a test where both attempts use the same payment ID.
              </blockquote>
              <Tabs
                cues
                labels={["Add your own call", "Question the output"]}
                value={phrase}
                select={pick}
              />
            </div>
          </div>
        </Card>
      </div>
    </section>
  );
}
function Proof() {
  const [pause, set] = useState(false);
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => set(reduce.matches);
    update();
    reduce.addEventListener("change", update);
    return () => reduce.removeEventListener("change", update);
  }, []);
  return (
    <section id="proof" className="part">
      <Title
        tag="Customer stories"
        title={`What teams measured with ${brandName}`}
        action="Read customer stories"
        url="customers"
      />
      <div className="spread">
        <h3>From the teams building with {brandName}</h3>
        <button aria-pressed={pause} onClick={() => set(!pause)}>
          {pause ? "Play" : "Pause"}
        </button>
      </div>
      <div className="mask scrollable">
        <div className={"ticker stories" + (pause ? " paused" : "")}>
          {[-1, 0, 1].map((n) => (
            <div key={n} aria-hidden={!!n}>
              {stories.map(([company, name, role, path], i) => (
                <a
                  tabIndex={n ? -1 : 0}
                  key={name}
                  href={base + "blog/" + path}
                >
                  <h3>
                    {/* Local wordmarks retain their intrinsic dimensions in the scrolling rail. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      alt={company}
                      src={storyLogos[i]}
                    />
                  </h3>
                  <p>{summaries[i]}</p>
                  <b>{name}</b>
                  <span>
                    {role}, {company}
                    <svg
                      className="storyArrow"
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.25"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M3 8h10M9 4l4 4-4 4" />
                    </svg>
                  </span>
                </a>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
function readTheme() {
  try {
    const saved = localStorage.getItem("theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Private browsers can disable storage.
  }
  return "system";
}
function subscribeTheme(update) {
  window.addEventListener("storage", update);
  return () => window.removeEventListener("storage", update);
}
function Footer() {
  const saved = useSyncExternalStore(subscribeTheme, readTheme, () => "system");
  const [preference, set] = useState(null);
  const theme = preference ?? saved;
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.dataset.theme;
    root.dataset.theme = theme;
    return () => {
      if (previous) root.dataset.theme = previous;
      else delete root.dataset.theme;
    };
  }, [theme]);
  return (
    <footer className="wrap">
      <div className="footTop">
        <div>
          <Brand symbol />
          <Field footer />
        </div>
        <div>
          <Links
            links={{
              "Org observability": "products/token-intelligence",
              "Factory observability": "cost-per-pr",
              [`${brandName} Router`]: "products/router",
              [`${brandName} Code`]: "products/router/max",
              "AI skills": "ai-skills",
            }}
          />
        </div>
      </div>
      <div className="footMain">
        <div>
          <div className="social">
            <div>
              {brandName} follows your AI spend from the ticket to the merged pull
              request, shows what it bought, and spends it better.
            </div>
            <div>
              <Links
                icons
                links={{
                  LinkedIn: "https://linkedin.com/company/weave-dev/",
                  X: "https://x.com/workweave",
                  YouTube: "https://www.youtube.com/@weave-os",
                  "GitHub 6.5k": "https://github.com/weave-os",
                }}
              />
            </div>
          </div>
          <div className="stamp">
            <svg
              className="seal"
              viewBox="0 0 40 40"
              fill="currentColor"
              aria-hidden="true"
            >
              {Array.from({ length: 12 }, (_, i) => (
                <path
                  key={i}
                  d="M15 8L18 0H21L18 8Z M19 8L22 0H25L22 8Z"
                  transform={`rotate(${30 * i} 20 20) translate(19.99 3.96) scale(.72) translate(-19.99 -3.96)`}
                />
              ))}
            </svg>
            <span>Measured, routed and shipped</span>
            <span>by the team at</span>
            <span className="authors">
              <span>{brandName}</span>with
              <a href="https://assemblybyluca.com/">Assembly by Luca</a>
            </span>
            <span>From every session</span>
            <TokenStrip />
            <span>To every token</span>
          </div>
          <details className="langs">
            <summary aria-label="Choose a language: English">
              <Icon name="world" />
              <span>English</span>
              <Icon name="caret" />
            </summary>
            <div>
              <Links links={languages} />
            </div>
          </details>
        </div>
        <div className="footlinks">
          {Object.entries(footerLists).map(([k, v]) => (
            <div key={k}>
              <b>{k}</b>
              <Links links={v} />
            </div>
          ))}
        </div>
      </div>
      <div className="spread">
        <span>
          {brandName} <span>© 2026</span>
        </span>
        <div className="legal">
          <a href="https://trust.weaveos.com/">Security</a>
          <a href="https://trust.mycroft.io/weave/subprocessors">
            Subprocessors
          </a>
          <a href={base + "privacy"}>Privacy policy</a>
          <a href={base + "terms"}>Terms of service</a>
          <Tabs
            icons
            labels={["Light", "Dark", "System"]}
            value={["light", "dark", "system"].indexOf(theme)}
            select={(i) => {
              const t = ["light", "dark", "system"][i];
              set(t);
              try {
                localStorage.setItem("theme", t);
              } catch {}
            }}
          />
        </div>
      </div>
    </footer>
  );
}
export default function Landing() {
  return (
    <div id="top">
      <Navigation />
      <main>
        <Hero />
        <Chapter id="observe" word="Observe" />
        <div className="wrap">
          <Org />
          <Factory />
          <Engineering />
        </div>
        <Chapter id="optimize" word="Optimize" />
        <div className="wrap">
          <Routing />
          <Skills />
          <Proof />
          <section id="security" className="cards two">
            <Title
              tag="Enterprise ready"
              title="Built for teams that can’t afford compromise"
              copy="SOC 2 Type II certified. Regular third-party audits. SSO and role‑based access. Your data stays secure."
              action="Ask about Enterprise"
              url="enterprise"
            />
            <div className="badges">
              {["SOC 2", "GDPR", "HIPAA", "AICPA", "SSO", "SCIM"].map(
                (s, i) => (
                  <div key={s}>
                    <i>
                      <Icon
                        name={
                          [
                            "shield",
                            "lock",
                            "medical",
                            "certificate",
                            "key",
                            "team",
                          ][i]
                        }
                      />
                    </i>
                    <strong>
                      {s}
                      <br />
                      <span>
                        {
                          [
                            "Type II certified",
                            "Compliant",
                            "Compliant",
                            "Type II certified",
                            "SAML and OIDC",
                            "Provisioning",
                          ][i]
                        }
                      </span>
                    </strong>
                  </div>
                ),
              )}
            </div>
          </section>
          <section className="center" id="close">
            <div>
              <div>
                <Icon name="refresh" />
                Get started
              </div>
              <span>Live the same day · SOC 2 Type II</span>
            </div>
            <h2>
              The token observability
              <i aria-hidden="true">
                <i />
              </i>
              <br />
              <span>platform</span>
            </h2>
            <p>Book a demo, or start measuring for free.</p>
            <Actions />
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
