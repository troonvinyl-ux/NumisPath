import { defineConfig, devices } from '@playwright/test';
import { fileURLToPath } from 'node:url';
const externalURL = process.env.NUMISPATH_BASE_URL;
export default defineConfig({
 testDir: './browser', testMatch: 'launch.spec.mjs', timeout: 60000,
 forbidOnly: !!process.env.CI, retries: process.env.CI ? 1 : 0,
 reporter: [['list'], ['html', { open: 'never' }]],
 use: { baseURL: externalURL || 'http://127.0.0.1:4173', trace: 'retain-on-failure' },
 webServer: externalURL ? undefined : {
  command: 'npx vite preview --host 127.0.0.1 --port 4173 --strictPort',
  cwd: fileURLToPath(new URL('../',import.meta.url)), stdout: 'pipe', stderr: 'pipe',
  url: 'http://127.0.0.1:4173', reuseExistingServer: !process.env.CI, timeout: 60000,
 },
 projects: [
  { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
  { name: 'mobile-chromium', use: { ...devices['Pixel 7'] } },
  { name: 'mobile-webkit', use: { ...devices['iPhone 13'] } },
 ],
});

