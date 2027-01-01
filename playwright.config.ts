import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'

const parallel = process.env.DEVPILOT_PARALLEL === '1'
const server = (port: number) => ({
  command: `python -m uvicorn server:app --port ${port}`,
  url: `http://127.0.0.1:${port}/`,
  timeout: 20000,
})
const lab = server(3277)
const lessons = server(3278)
const lessonFile = /lessons\.spec\.ts$/

export default defineConfig({
  testDir: 'e2e',
  use: {
    baseURL: lab.url,
    launchOptions: {
      executablePath:
        process.env.CHROMIUM_PATH ||
        (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
    },
    trace: 'retain-on-failure',
  },
  // The lab permits one MCP check per server. The lesson and delayed reset
  // cases must both reach a real server, even when they run at the same time.
  ...(parallel
    ? {
        fullyParallel: true,
        workers: 6,
        webServer: [lab, lessons],
        projects: [
          { name: 'lessons', testMatch: lessonFile, use: { baseURL: lessons.url } },
          { name: 'workspace', testIgnore: lessonFile },
        ],
      }
    : { webServer: lab }),
})
