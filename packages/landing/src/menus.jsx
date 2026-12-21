import { brandName } from "@iter/brand/identity";
import { useState } from "react";
const lists = {
  Observability: [
    [
      "Org observability",
      "Where tokens go and what they return",
      "products/token-intelligence",
      "Subscription spend",
      "Cursor|$4,800",
      "Claude Code|$3,440",
      "Windsurf|$1,320",
      "Amazon Q|$600",
      "Total monthly|$10,160",
    ],
    [
      "Factory observability",
      "Each pipeline step and its return",
      "cost-per-pr",
      "Factory",
      "Build|$3,940",
      "Shipped|$2,860",
      "Unshipped|$1,080",
    ],
    [
      "Engineering observability",
      "Output, quality and return on spend",
      "products/engineering-intelligence",
      `${brandName} Index`,
      "Estimated expert hours|5.6×",
      "Merged PRs|7,782",
    ],
    ["Methodology", "How every number is measured", "methodology/ai-roi"],
  ],
  Optimization: [
    [
      `${brandName} Router`,
      "Picks the model for every prompt",
      "products/router",
      "Router picked",
      "Claude Haiku 5.5|$1.54",
      "Claude Opus 5.5|$10.80",
      "Savings|$9.26",
    ],
    [
      `${brandName} Code`,
      "One plan for your coding agents",
      "products/router/max",
      `${brandName} Code`,
      "GLM 5.3",
      "Kimi K3.1 Pro",
      "MiniMax M3",
      `${brandName} Router`,
    ],
    [
      "AI coaching",
      "How well engineers steer agents",
      "ai-skills",
      "Collaboration",
      "Payment retry|5.3 / 10",
      "Change|+0.2 pts",
    ],
    [
      "Checks",
      "Verifies every PR against your rules",
      "checks",
      "Missing live regions",
      "ui_agent|7 reviews",
      "Save status announced|1 fix",
    ],
    [
      "Router benchmarks",
      `${brandName} Router against other routers`,
      "router/benchmarks",
    ],
  ],
  Lab: [
    [
      "Expert hours",
      "Scores the effort in each pull request",
      "products/code-intelligence",
      "Average error vs expert estimate",
      "Expert hours model|±1.0 h",
      "Old model|±3.3 h",
    ],
    [
      "Routing model",
      "Reads every prompt",
      "products/router",
      "Model performance",
      "Daily turn scores|Nov 26–Dec 2",
      "Opus 5.5|91 turns",
      "GPT 6.2 Sol|87 turns",
    ],
    [
      "Wooly agent",
      "Ask across all of your data",
      "products/wooly",
      "Wooly",
      "How does AI-assisted output compare across teams?",
    ],
    [
      "Open source",
      "Code you can audit and run yourself",
      "https://github.com/weave-os/router",
      "Open source",
      "Connect the client you use",
      "npx @weave-os/router",
    ],
    [`${brandName} Research`, "Reports on AI and engineering", "research"],
  ],
  Enterprise: [
    ["Managed", `${brandName} hosts and runs it`, "enterprise"],
    ["On-prem", "Runs in your environment", "enterprise"],
    ["Customer stories", "Bytes AI, Telnyx and more", "customers"],
    ["Case studies", "Customers from each industry", "customers#case-studies"],
    ["Industries", "Finance, federal, healthcare", "customers#industries"],
    ["Security", "SOC 2 Type II and HIPAA", "security"],
    [
      "Trust center",
      "Security reports and policies",
      "https://trust.weaveos.com/",
    ],
    ["Book a demo", "Walk through deployment and security", "demo"],
  ],
  Resources: [
    [
      "Blog",
      "Engineering, AI and how teams work",
      "blog",
      "When a coding agent’s model picker is enough",
      "Opus 5.5|91 turns",
      "GPT 6.2 Sol|87 turns",
    ],
    [
      `${brandName} Research`,
      "Reports on AI and engineering",
      "research",
      `${brandName} AI Impact Report`,
      "Engineers|22,623",
    ],
    [
      "State of Engineering",
      "Where software development is heading",
      "state-of-engineering",
      "State of Engineering",
      "Monthly AI bill|$575 per employee",
    ],
    ["Company", "About, careers and partnerships", "company"],
  ],
};
const path = (p) => (p.startsWith("https:") ? p : "https://weaveos.com/" + p);
export function Menu({ label }) {
  const [idx, set] = useState(0),
    list = lists[label],
    last = list.at(-1),
    current = list[idx];
  function row([name, sub, url], i) {
    return (
      <a
        key={name}
        href={path(url)}
        onMouseEnter={() => set(i)}
        onFocus={() => set(i)}
        data-hot={idx === i}
      >
        {name}
        <span>{sub}</span>
      </a>
    );
  }
  return (
    <div
      className={"dropdown " + (label === "Enterprise" ? "enterpriseMenu" : "")}
    >
      {label === "Enterprise" ? (
        ["Deployment", "Customers", "Security"].map((name, i) => (
          <div key={name}>
            <span>{name}</span>
            {list
              .slice([0, 2, 5][i], [2, 5, 7][i])
              .map((l, j) => row(l, j + [0, 2, 5][i]))}
          </div>
        ))
      ) : (
        <>
          <div>
            <span className="mobile">
              {
                {
                  Observability: "Token observability",
                  Optimization: "Token optimization",
                  Lab: "Lab",
                  Resources: "Learn",
                }[label]
              }
            </span>
            {list.slice(0, -1).map(row)}
          </div>
          <div className="menuPreview">
            <div key={idx}>
              <div>{current[3]}</div>
              <i />
              {current.slice(4).map((x) => (
                <div key={x}>
                  {x.split("|")[0]}
                  <b>{x.split("|")[1]}</b>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
      <a className="menuBottom" href={path(last[2])}>
        {last[0]} <span>{last[1]}</span>
        <b>→</b>
      </a>
    </div>
  );
}
