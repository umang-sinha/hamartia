import { defineConfig, devices } from '@playwright/test'

const url = 'http://localhost:4173'

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  workers: 2,
  reporter: 'list',
  // Tests the finished site, as visitors get it.
  webServer: { command: 'npm run build && npm run preview -- --port 4173 --strictPort', url },
  // The installed Chrome saves a download, here and on GitHub.
  // A service worker would answer requests that the tests want to see; one test allows it.
  use: {
    baseURL: url,
    channel: 'chrome',
    trace: 'retain-on-failure',
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'laptop', use: { viewport: { width: 1280, height: 720 } } },
    { name: 'phone', use: { ...devices['Pixel 7'], channel: 'chrome' } },
  ],
})
