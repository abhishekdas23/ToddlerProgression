import { defineConfig } from '@playwright/test';

const localServerUrl = ['http://', '127.0.0.1:4173'].join('');

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 45000,
  retries: 1,
  use: {
    baseURL: localServerUrl,
    headless: true,
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'npx vite preview --host 127.0.0.1 --port 4173 --strictPort',
    url: localServerUrl,
    reuseExistingServer: !process.env.CI,
    timeout: 30000,
  },
  projects: [
    {
      name: 'tablet-landscape',
      use: {
        viewport: { width: 1280, height: 800 },
        hasTouch: true,
      },
    },
    {
      name: 'phone-landscape',
      use: {
        viewport: { width: 915, height: 412 },
        hasTouch: true,
      },
    },
  ],
});
