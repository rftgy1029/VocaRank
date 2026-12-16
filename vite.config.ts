import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = env
  if (url || key) {
    if (
      !url ||
      !URL.canParse(url) ||
      !/^https?:$/.test(new URL(url).protocol) ||
      !key?.startsWith('sb_publishable_')
    ) {
      throw new Error(
        'Supabase URL과 공개 키(sb_publishable_…)를 모두 설정하거나 두 값을 모두 비워 주세요.',
      )
    }
  }
  return {
    plugins: [react()],
    base: './',
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'words', test: /\/data\/words\.json$/ },
              { name: 'supabase', test: /\/node_modules\/@supabase\// },
            ],
          },
        },
      },
    },
  }
})
