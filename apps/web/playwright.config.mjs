import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4243";

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.mjs",
  outputDir: "./test-results",
  workers: 2,
  timeout: 45000,
  use: {
    baseURL,
    colorScheme: "dark",
    reducedMotion: "reduce",
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
  },
  webServer: {
    command: "node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 4243",
    url: baseURL,
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1265, height: 720 } } },
    { name: "phone", use: { viewport: { width: 390, height: 844 } } },
  ],
});
