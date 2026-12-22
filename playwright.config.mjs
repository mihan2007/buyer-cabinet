import { defineConfig } from '@playwright/test';

// e2e идут по статическому серверу; если сервер уже запущен, он используется повторно.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: process.env.BASE_URL ?? 'http://localhost:4173' },
  webServer: process.env.BASE_URL
    ? undefined
    : { command: 'npx --yes serve@14 . -l 4173', url: 'http://localhost:4173', reuseExistingServer: true, timeout: 60_000 },
});
