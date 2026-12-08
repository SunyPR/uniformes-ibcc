import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'fs'
import path from 'path'
import { pathToFileURL } from 'url'

// Plugin local para que `npm run dev` y `vite preview` ejecuten la API serverless /api/pedidos.
// Por defecto en modo simulación: valida y responde, pero no escribe en la hoja real.
// Solo `npm run dev:hoja-real` (IBCC_HOJA_REAL=1) carga .env.local y escribe en la hoja de producción.
function cargarEnvLocal() {
  const envPath = path.resolve(process.cwd(), '.env.local')
  if (!fs.existsSync(envPath)) return
  const envContent = fs.readFileSync(envPath, 'utf8')
  envContent.split('\n').forEach((line) => {
    const match = line.match(/^([A-Z_]+)=(.*)$/)
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].trim()
    }
  })
}

function registrarApi(middlewares) {
  middlewares.use(async (req, res, next) => {
    if (req.url === '/api/pedidos' || req.url?.startsWith('/api/pedidos?')) {
      let bodyData = ''
      req.on('data', (chunk) => {
        bodyData += chunk
      })
      req.on('end', async () => {
        try {
          req.body = bodyData ? JSON.parse(bodyData) : {}
        } catch {
          req.body = {}
        }

        // Adaptadores compatibles con la firma serverless de Vercel (res.status y res.json)
        res.status = (code) => {
          res.statusCode = code
          return res
        }
        res.json = (data) => {
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(data))
          return res
        }

        try {
          const apiPath = path.resolve(process.cwd(), 'api/pedidos.js')
          const fileUrl = pathToFileURL(apiPath).href
          const { default: handler } = await import(fileUrl)
          await handler(req, res)
        } catch (err) {
          console.error('[DEV API] Error al procesar /api/pedidos:', err)
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ status: 'error', message: err.message }))
        }
      })
      return
    }
    next()
  })
}

function vercelDevApiPlugin() {
  return {
    name: 'vercel-dev-api-plugin',
    configureServer(server) {
      // Vitest también levanta este servidor: las pruebas nunca deben recibir credenciales
      // reales ni escribir en la hoja de producción (modo simulación garantizado).
      if (process.env.VITEST) return
      if (process.env.IBCC_HOJA_REAL === '1') cargarEnvLocal()
      registrarApi(server.middlewares)
    },
    // `vite preview` nunca carga .env.local: Playwright y k6 lo usan sin tocar la hoja real
    configurePreviewServer(server) {
      registrarApi(server.middlewares)
    }
  }
}

// `vite preview` sirve las mismas cabeceras de seguridad que producción (fuente única: vercel.json)
const cabecerasDeProduccion = Object.fromEntries(
  JSON.parse(fs.readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')).headers[0].headers.map(
    ({ key, value }) => [key, value]
  )
)

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), vercelDevApiPlugin()],
  preview: { headers: cabecerasDeProduccion },
  test: {
    environment: 'node',
    include: ['src/**/*.test.js', 'api/**/*.test.js'],
    coverage: {
      reportsDirectory: 'reports/coverage',
      // Todo el código cuenta, aunque ninguna prueba lo importe (antes los componentes quedaban fuera)
      include: ['src/**/*.{js,jsx}', 'api/**/*.js'],
      exclude: ['**/*.test.js', 'src/main.jsx'],
      // Piso para el código que valida y guarda pedidos (medido el 29 oct 2026: 97 % líneas, 93 % ramas)
      thresholds: {
        'api/**/*.js': { lines: 95, branches: 90 },
        'src/services/**/*.js': { lines: 75, branches: 60 }
      },
    },
  },
})
