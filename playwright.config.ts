import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  timeout: 30000,
  fullyParallel: false,
  use: {
    baseURL: process.env.E2E_URL ?? 'http://localhost:5173',
    trace: 'retain-on-failure',
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    },
  },
  reporter: [['list'], ['html', { open: 'never' }]],
  projects: [
    {
      name: 'chromium',
      testIgnore: '**/passkeys.spec.ts',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'passkeys',
      testMatch: '**/passkeys.spec.ts',
      dependencies: ['chromium'],
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: process.env.E2E_URL
    ? undefined
    : [
        {
          command: 'npm run dev -w server',
          url: 'http://localhost:4000/api/v1/health',
          reuseExistingServer: !process.env.CI,
          timeout: 60000,
        },
        {
          command: 'npm run dev -w client',
          url: 'http://localhost:5173',
          reuseExistingServer: !process.env.CI,
          timeout: 60000,
        },
      ],
});
