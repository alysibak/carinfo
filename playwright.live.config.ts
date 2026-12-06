import { defineConfig, devices } from '@playwright/test';

/**
 * The live site as visitors get it, opened in Safari's engine on an iPhone,
 * Chrome on an Android phone and Chrome on a computer. The watch
 * (.github/workflows/live-watch.yml) runs it after each production deploy
 * and every few hours. LIVE_URL names the site; no server is started here.
 */
const chromium = process.env.PLAYWRIGHT_CHROMIUM_PATH
  ? { launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } }
  : {};

export default defineConfig({
  testDir: 'e2e/live',
  timeout: 120_000,
  expect: { timeout: 30_000 },
  // Once more before calling it down: a phone network has bad seconds too.
  retries: 1,
  workers: 3,
  reporter: [['list']],
  use: {
    baseURL: process.env.LIVE_URL ?? 'https://carinfo-client.vercel.app',
    screenshot: 'only-on-failure',
    trace: 'off',
  },
  projects: [
    { name: 'iPhone Safari', use: { ...devices['iPhone 15'] } },
    { name: 'Android Chrome', use: { ...devices['Pixel 7'], ...chromium } },
    { name: 'Computer Chrome', use: { ...devices['Desktop Chrome'], ...chromium } },
  ],
});
