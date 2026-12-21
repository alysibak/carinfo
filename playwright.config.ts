import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  // The live site's watch has a config of its own: playwright.live.config.ts.
  testIgnore: 'live/**',
  // Signs in a test member where the server has accounts; see the file.
  globalSetup: './e2e/global-setup.ts',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
    storageState: 'e2e/.auth/member.json',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Point at a pre-installed browser when the environment provides one
        // whose version differs from @playwright/test's; CI installs its own.
        ...(process.env.PLAYWRIGHT_CHROMIUM_PATH
          ? { launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } }
          : {}),
      },
    },
  ],
  webServer: [
    {
      // A stand-in for NHTSA's VIN decoder, so the VIN test doesn't depend on
      // NHTSA's servers being up. See the file.
      command: 'node e2e/stubs/vpic.mjs',
      url: 'http://localhost:5055/health',
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'npm run start --workspace=server',
      env: {
        // One browser loads dozens of pages a minute here (the accessibility
        // sweep alone is 22), which the per-IP limits for real clients would 429.
        DISABLE_RATE_LIMIT: 'true',
        VPIC_URL: 'http://localhost:5055/api/vehicles',
      },
      url: 'http://localhost:5000/api/health',
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
    {
      command: 'npm run dev --workspace=client',
      url: 'http://localhost:3000',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
