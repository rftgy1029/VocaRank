import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  workers: 2,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    locale: 'ko-KR',
    reducedMotion: 'reduce',
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort --bypass-lock --mode e2e',
      url: 'http://127.0.0.1:4173',
      env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' },
    },
    {
      command:
        'npm run dev -- --host 127.0.0.1 --port 4174 --strictPort --bypass-lock --mode cloudtest',
      url: 'http://127.0.0.1:4174',
      env: {
        VITE_SUPABASE_URL: 'https://vocarank.supabase.invalid',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_local_fixture',
        VITE_GOOGLE_AUTH: 'false',
      },
    },
  ],
})
