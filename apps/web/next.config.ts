import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Avoid logging OAuth codes and state in development.
  logging: { incomingRequests: { ignore: [/^\/auth\/github\/callback/] } },
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
