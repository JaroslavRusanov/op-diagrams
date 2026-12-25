import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vitest/config'

export function guardOrigins(req: { url?: string }, res: { statusCode: number; end: () => void }, next: () => void) {
  try {
    const path = decodeURIComponent((req.url ?? '').split('?')[0]).replaceAll('\\', '/')
    if (path.split('/').includes('origins')) {
      res.statusCode = 403
      res.end()
      return
    }
  } catch {
    res.statusCode = 400
    res.end()
    return
  }
  next()
}

function protectOrigins(): Plugin {
  return {
    name: 'protect-origins',
    configureServer(server) { server.middlewares.use(guardOrigins) },
    configurePreviewServer(server) { server.middlewares.use(guardOrigins) },
  }
}

export default defineConfig({
  plugins: [protectOrigins(), react()],
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/origins/**'] } },
  test: { setupFiles: ['./src/i18n/setup.ts'] },
})
