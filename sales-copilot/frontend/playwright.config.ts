import { defineConfig, devices } from "@playwright/test";
import { existsSync } from "node:fs";

const venvPython =
  process.platform === "win32"
    ? ".venv\\Scripts\\python.exe"
    : ".venv/bin/python";
const backendPython =
  !process.env.CI && existsSync("../backend/" + venvPython)
    ? venvPython
    : "python";

export default defineConfig({
  testDir: "./e2e",
  timeout: 30000,
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:5173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
      },
    },
    {
      name: "firefox",
      use: {
        ...devices["Desktop Firefox"],
        // Linux CI supplies Xvfb so Firefox can create a real WebGL context.
        // Local Windows/macOS tests keep their usual headless launch.
        headless: !(process.env.CI && process.platform === "linux"),
      },
    },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: [
    {
      command: "npm run dev -- --host 127.0.0.1 --strictPort",
      url: "http://127.0.0.1:5173",
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `"${backendPython}" -m uvicorn main:app --host 127.0.0.1 --port 8000`,
      cwd: "../backend",
      url: "http://127.0.0.1:8000/health",
      reuseExistingServer: !process.env.CI,
      env: {
        APP_ENV: "development",
        APP_API_KEY: "",
        OPENROUTER_API_KEY: "",
        TAVILY_API_KEY: "",
        NEWSAPI_KEY: "",
        LANGCHAIN_TRACING_V2: "false",
        LANGSMITH_TRACING: "false",
      },
    },
  ],
});
