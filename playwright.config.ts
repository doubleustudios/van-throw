import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  timeout: 60_000,
  // GitHub's machines have no graphics card, so the game runs slowly there.
  expect: { timeout: 15_000 },
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: { screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  projects: [
    {
      name: 'computer',
      testIgnore: 'ipad.spec.ts',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } },
    },
    // Safari's own engine, with an iPad's screen and only touch.
    { name: 'ipad', testMatch: 'ipad.spec.ts', use: { ...devices['iPad (gen 7) landscape'] } },
  ],
});
