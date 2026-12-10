import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

const buildVersion = () => process.env.WORKERS_CI_COMMIT_SHA?.slice(0, 7) || 'dev'

function appVersion() {
  const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }
  return `${version}+${buildVersion()}`
}

export default defineConfig({
  base: '/app/',
  define: { __APP_VERSION__: JSON.stringify(appVersion()) },
  plugins: [react(), tailwindcss()],
  // 127.0.0.1, not localhost: Node may look up localhost as IPv6 (::1), and wrangler only listens on IPv4
  server: { proxy: { '/api': `http://127.0.0.1:${process.env.API_PORT ?? '8787'}` } },
})
