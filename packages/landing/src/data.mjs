import { brandName } from "@iter/brand/identity";
// Only link to destinations available on this site.
const sections = new Map([
  ["products/token-intelligence", "#workstreams"],
  ["cost-per-pr", "#factory"],
  ["products/engineering-intelligence", "#human"],
  ["products/router", "#routing"],
  ["ai-skills", "#ai-skills"],
  ["customers", "#proof"],
  ["security", "#security"],
  ["enterprise", "#security"],
]);
export const landingHref = (path) =>
  path?.startsWith("#") || path?.startsWith("/") ? path : sections.get(path);

export const groups = {
  Observability: {
    "Org observability": "products/token-intelligence",
    "Factory observability": "cost-per-pr",
    "Engineering observability": "products/engineering-intelligence",
    "AI ROI": "methodology/ai-roi",
  },
  Optimization: {
    [`${brandName} Router`]: "products/router",
    [`${brandName} Code`]: "products/router/max",
    "AI coaching": "ai-skills",
    Checks: "checks",
  },
  Lab: {
    "Expert hours": "products/code-intelligence",
    "Wooly agent": "products/wooly",
    [`${brandName} Research`]: "research",
  },
  Enterprise: {
    Deployment: "enterprise",
    Customers: "customers",
    Security: "#security",
  },
  Resources: {
    Blog: "blog",
    "State of Engineering": "state-of-engineering",
    Integrations: "integrations",
    Company: "company",
  },
};
export const names = [
  "Reducto",
  "Sonatype",
  "Robinhood",
  "monday.com",
  "Mastra",
  "Spellbook",
  "PostHog",
  "Augment Code",
  "Telnyx",
  "Deepgram",
];
export const logos =
  "032cca528b95ca018ce299 dabfb5535bb4c8c80e3761 a4ea4f889892b281dddb40 b3f8a27e61d904c5a2f7e8 4f33c9b02da1eaa87dd7c7 6866aeb21a6318d1e7fdcb 063dd2a26675586fe31c84 af3f4dba327d525102d56c ca93bd9a9f4da403b58c0a 6c9ffda3e153c292ae14d1".split(
    " ",
  );
export const skills = [
  [
    "Planning",
    "Set the order of work before asking for a change.",
    "Trace a retry from the queue to the payment provider. Find where the second charge starts before editing anything.",
  ],
  [
    "Context management",
    "Give the agent the facts it won’t find in the file it is editing.",
    "The worker reuses the payment ID on retry. The provider’s idempotency key expires after 24 hours.",
  ],
  [
    "Parallelization",
    "Give independent tasks to different agents, with a clear handoff.",
    "Trace the retry in one session. In another, write a failing test against today’s payment API.",
  ],
  [
    "Collaboration",
    "Bring human knowledge into the exchange, then use what the agent finds.",
    "Support saw both charges after the first request timed out. Does that fit the sequence you found?",
  ],
  [
    "Leadership",
    "Make the trade-off when the agent has more than one plausible option.",
    "If the first charge has an unknown status, hold the retry. I’d rather delay the receipt than risk charging twice.",
  ],
  [
    "Verification",
    "Ask for evidence of what the agent says is true.",
    "Retry the payment twice at the same time. Show me how many charges were created.",
  ],
];
export const stories = [
  [
    "Remi",
    "Brant Choate",
    "VP of Engineering",
    "from-guesswork-to-growth-how-remi-gained-engineering-visibility-to-scale-with-confidence",
  ],
  ["Mycroft", "Jan Jedrasik", "Co-founder", "mycroft"],
  [
    "Bytes AI",
    "Muthana Alhadrab",
    "CTO",
    "bytes-ai",
  ],
  ["Telnyx", "David Casem", "Co-founder and CEO", "telnyx-article"],
  [
    "OpenZeppelin",
    "Daniel Carmo",
    "Director",
    "openzeppelin",
  ],
  [
    "StrongSuit",
    "Susheel Daswani",
    "Head of Engineering",
    "from-stack-ranking-to-smart-metrics-how-strongsuit-brought-objectivity-to-engineering-performance",
  ],
  [
    "Intellistack",
    "Chris Weber",
    "Engineering Director",
    "intellistack-scaling-ai-adoption-with-engineering-intelligence",
  ],
];
export const footerLists = {
  Observability: {
    ...groups.Observability,
    "Code output": "features/code-output-measurement",
    "AI code authorship": "features/ai-code-authorship",
    "Engineering benchmarks": "methodology/engineering-benchmarks",
  },
  Lab: {
    ...groups.Lab,
    [`${brandName} Index`]: "data",
    "AI model directory": "models",
    "Software capabilities": "reference",
  },
  Resources: {
    Blog: "blog",
    "State of Engineering": "state-of-engineering",
    "Buyer guides": "buyer-guides",
    Compare: "compare",
    "AI resources": "ai-resources",
    Glossary: "glossary",
  },
  Optimization: {
    ...groups.Optimization,
    "Router benchmarks": "router/benchmarks",
    "Router quickstart": "router/quickstart",
  },
  "Integrations and guides": {
    Integrations: "integrations",
    Cursor: "integrations/cursor",
    "GitHub Copilot": "integrations/github-copilot",
    "Claude Code analytics":
      "blog/claude-code-analytics-the-missing-piece-in-ai-development-roi",
    "Measuring AI usage": "blog/how-to-measure-internal-ai-usage",
    "Measuring AI impact": "blog/why-we-use-multiple-ai-code-review-tools",
  },
  Company: {
    Enterprise: "enterprise",
    Pricing: "pricing",
    Customers: "customers",
    About: "company",
    Careers: null,
    "Consulting partners": "partnerships",
    "Private equity": "partnerships/private-equity",
    "Inference partners": "partnerships/inference",
  },
};
export const languages = {
  English: "",
  Deutsch: "de",
  Português: "pt-br",
  한국어: "ko",
  简体中文: "zh-cn",
  Español: "es",
  Français: "fr",
  Русский: "ru",
  日本語: "ja",
  "Bahasa Indonesia": "id",
  हिन्दी: "hi",
  Polski: "pl",
  Türkçe: "tr",
  Italiano: "it",
  Українська: "uk",
  Nederlands: "nl",
};
export const summaries = [
  "“The biggest part is it just works. I hook it up to GitHub, and I can get reliable output without forcing a process.”",
  "Compare delivery speed and product priorities with the work the team actually shipped.",
  "See how the detail and specificity of a prompt relate to the resulting code.",
  "Follow the work of engineers and their coding agents through review.",
  "Identify bottlenecks and measure time spent resolving them.",
  "Compare engineering performance with a shared set of metrics.",
  "Follow AI adoption across engineering teams.",
];
