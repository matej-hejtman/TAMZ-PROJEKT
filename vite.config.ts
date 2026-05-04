/// <reference types="vitest" />

import legacy from '@vitejs/plugin-legacy'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

function readRequestBody(req: NodeJS.ReadableStream): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk) => chunks.push(Buffer.from(chunk)))
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

function devProxyPlugin(nvidiaApiKey?: string) {
  return {
    name: 'dev-proxy-plugin',
    configureServer(server: any) {
      server.middlewares.use('/api/pdf', async (req: any, res: any) => {
        const requestUrl = new URL(req.url, 'http://localhost')
        const target = requestUrl.searchParams.get('url')

        if (!target) {
          res.statusCode = 400
          res.end('Missing "url" query parameter')
          return
        }

        try {
          const upstream = await fetch(target)
          const contentType = upstream.headers.get('content-type') || 'application/pdf'

          if (!upstream.ok) {
            res.statusCode = upstream.status
            res.end(await upstream.text())
            return
          }

          res.setHeader('Content-Type', contentType)
          res.statusCode = 200
          const buffer = Buffer.from(await upstream.arrayBuffer())
          res.end(buffer)
        } catch (error) {
          res.statusCode = 502
          res.end(error instanceof Error ? error.message : 'PDF proxy failed')
        }
      })

      server.middlewares.use(async (req: any, res: any, next: any) => {
        if (!req.url?.startsWith('/api/nvidia/chat/completions')) {
          next()
          return
        }

        if (req.method !== 'POST') {
          res.statusCode = 405
          res.end('Method Not Allowed')
          return
        }

        if (!nvidiaApiKey) {
          res.statusCode = 500
          res.end('Missing NVIDIA API key in environment')
          return
        }

        try {
          const body = await readRequestBody(req)
          const upstream = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${nvidiaApiKey}`,
            },
            body,
          })

          res.statusCode = upstream.status
          res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json')
          res.end(Buffer.from(await upstream.arrayBuffer()))
        } catch (error) {
          res.statusCode = 502
          res.end(error instanceof Error ? error.message : 'NVIDIA proxy failed')
        }
      })
    },
  }
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [
      react(),
      legacy(),
      devProxyPlugin(env.VITE_NVIDIA_KEY),
    ],
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/setupTests.ts',
    },
  }
})
