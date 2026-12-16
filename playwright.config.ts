import { defineConfig } from '@playwright/test'

const executablePath = process.env.CHROMIUM_PATH
// BASE_URL 을 주면 배포된 사이트를 그대로 검증한다(예: BASE_URL=https://dong3789.github.io/paw-diet/).
const baseURL = process.env.BASE_URL ?? 'http://127.0.0.1:4173'

export default defineConfig({
  testDir: './tests',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL,
    viewport: { width: 430, height: 932 },
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    launchOptions: {
      args: ['--no-sandbox'],
      ...(executablePath ? { executablePath } : {}),
    },
  },
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: 'npm run dev -- --port 4173 --strictPort --host 127.0.0.1',
        url: 'http://127.0.0.1:4173',
        reuseExistingServer: true,
        timeout: 120_000,
      },
})
