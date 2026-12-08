import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Google Sheets simulado con memoria: `hojaReal` es lo que quedaría escrito en la hoja.
let hojaReal
let hojaFallidos
let comportamiento // decide qué hace Google en cada escritura
let lecturaDeGoogle // decide qué hace Google en cada lectura (la comprobación anti-duplicados)
const activas = { ahora: 0, maximo: 0 }

const pestanaPedidos = {
  headerValues: [],
  loadHeaderRow: async () => {},
  setHeaderRow: async () => {},
  getRows: async () => {
    await lecturaDeGoogle()
    return hojaReal.map((fila) => ({ get: (col) => fila[col] }))
  },
  addRows: async (filas) => {
    activas.ahora++
    activas.maximo = Math.max(activas.maximo, activas.ahora)
    try {
      return await comportamiento(filas)
    } finally {
      activas.ahora--
    }
  }
}

vi.mock('google-auth-library', () => ({ JWT: class {} }))
vi.mock('google-spreadsheet', () => ({
  GoogleSpreadsheet: class {
    async loadInfo() {}
    get sheetsByTitle() {
      return { Pedidos: pestanaPedidos, Fallidos: { addRows: async (filas) => hojaFallidos.push(...filas) } }
    }
  }
}))

let handler
const pedido = (clave) => ({
  idempotencyKey: clave,
  cliente: { nombre: `Hermano ${clave}`, telefono: '9990000000', metodoPago: 'Efectivo' },
  prendas: [
    { ministerioId: 'miembros', marca: 'PREZENZA', colorId: 'verde_limon', corte: 'Caballero', talla: 'L', cantidad: 2, precioUnitario: 290, subtotal: 580 }
  ],
  totalPiezas: 2,
  totalPagar: 580
})

const llamar = async (body) => {
  const respuesta = {}
  await handler({ method: 'POST', body }, {
    setHeader: () => {},
    status: (code) => {
      respuesta.statusCode = code
      return { json: (data) => { respuesta.json = data } }
    }
  })
  return respuesta
}

// Avanza el reloj simulado hasta que todas las promesas terminen (reintentos, plazos, escrituras lentas)
const esperarTodo = async (promesas) => {
  let listo = false
  const todas = Promise.all(promesas).then((r) => { listo = true; return r })
  while (!listo) await vi.advanceTimersByTimeAsync(250)
  return todas
}

// Generador pseudoaleatorio con semilla: el caos es el mismo en cada corrida
const azar = (semilla) => () => {
  semilla = (semilla + 0x6d2b79f5) | 0
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const vecesEnHoja = (clave) => hojaReal.filter((fila) => fila.idempotencia === clave).length

describe('Robustez bajo concurrencia y fallas de Google', () => {
  beforeEach(async () => {
    hojaReal = []
    hojaFallidos = []
    lecturaDeGoogle = async () => {}
    activas.ahora = 0
    activas.maximo = 0
    vi.stubEnv('GOOGLE_SERVICE_ACCOUNT_EMAIL', 'prueba@ejemplo.iam.gserviceaccount.com')
    vi.stubEnv('GOOGLE_PRIVATE_KEY', 'clave-ficticia') // gitleaks:allow (valor ficticio de prueba)
    vi.stubEnv('GOOGLE_SHEET_ID', 'hoja-ficticia')
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.useFakeTimers()
    vi.resetModules()
    handler = (await import('../../api/pedidos.js')).default
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('300 peticiones simultáneas de 100 personas (cada una toca 3 veces) dejan exactamente 100 pedidos', async () => {
    comportamiento = async (filas) => {
      await new Promise((resolve) => setTimeout(resolve, 20)) // Google tarda un poco
      hojaReal.push(...filas)
    }
    const claves = Array.from({ length: 100 }, (_, i) => `persona-${String(i).padStart(3, '0')}-clave`)
    const respuestas = await esperarTodo(claves.flatMap((clave) => [llamar(pedido(clave)), llamar(pedido(clave)), llamar(pedido(clave))]))

    expect(respuestas.every((r) => r.statusCode === 200)).toBe(true)
    expect(hojaReal).toHaveLength(100)
    for (const clave of claves) expect(vecesEnHoja(clave)).toBe(1)
    expect(activas.maximo).toBe(1) // la cola nunca escribe dos pedidos a la vez
    for (let i = 0; i < 100; i++) {
      const [a, b, c] = respuestas.slice(i * 3, i * 3 + 3)
      expect(new Set([a.json.data.folio, b.json.data.folio, c.json.data.folio]).size).toBe(1)
    }
  })

  // 10 escenarios de caos distintos (semillas fijas: el mismo caos en cada corrida)
  it.each(Array.from({ length: 10 }, (_, i) => 2026 + i))('caos (semilla %i): 200 pedidos con Google fallando al azar, sin duplicados, sin «registrado» falso y sin perder ninguno', async (semilla) => {
    const r = azar(semilla)
    comportamiento = async (filas) => {
      const x = r()
      if (x < 0.15) throw Object.assign(new Error('Service Unavailable'), { status: 503 })
      if (x < 0.25) throw Object.assign(new Error('Quota exceeded'), { status: 429 })
      if (x < 0.3) throw Object.assign(new Error('Permiso denegado'), { status: 403 })
      if (x < 0.4) {
        hojaReal.push(...filas) // Google guardó...
        throw Object.assign(new Error('socket hang up ECONNRESET'), { code: 'ECONNRESET' }) // ...y se cortó la respuesta
      }
      if (x < 0.43) await new Promise((resolve) => setTimeout(resolve, 9_000)) // Google lentísimo
      hojaReal.push(...filas)
    }
    const claves = Array.from({ length: 200 }, (_, i) => `caos-${String(i).padStart(3, '0')}-clave`)
    const primeras = await esperarTodo(claves.map((clave) => llamar(pedido(clave))))
    await vi.advanceTimersByTimeAsync(120_000) // escrituras que siguen en la cola tras un 504

    // Un Google lento no debe detener a todos: la mayoría se registra al primer intento (antes: 8 de 200)
    expect(primeras.filter((resp) => resp.statusCode === 200).length).toBeGreaterThanOrEqual(150)
    // Toda respuesta es una respuesta conocida, en JSON
    for (const resp of primeras) {
      expect([200, 500, 504]).toContain(resp.statusCode)
      expect(['success', 'error']).toContain(resp.json.status)
    }
    // «Registrado» significa guardado exactamente una vez, con el mismo folio
    claves.forEach((clave, i) => {
      if (primeras[i].statusCode !== 200) return
      expect(vecesEnHoja(clave)).toBe(1)
      expect(hojaReal.find((f) => f.idempotencia === clave).folio).toBe(primeras[i].json.data.folio)
    })

    // Cada persona sin éxito reintenta una vez con la misma clave, como hace la app
    comportamiento = async (filas) => { hojaReal.push(...filas) }
    const reintentos = claves.filter((_, i) => primeras[i].statusCode !== 200)
    const segundas = await esperarTodo(reintentos.map((clave) => llamar(pedido(clave))))
    expect(segundas.every((resp) => resp.statusCode === 200)).toBe(true)

    // Al final: cada persona tiene su pedido una sola vez en la hoja
    for (const clave of claves) expect(vecesEnHoja(clave)).toBe(1)
    // Los que fallaron dejaron copia en Fallidos para tesorería
    expect(hojaFallidos.length).toBeGreaterThan(0)
  }, 60_000)

  // 80 escenarios donde Google también falla al LEER la hoja: sin poder comprobar, nunca se escribe a ciegas
  it.each(Array.from({ length: 80 }, (_, i) => 5000 + i))('caos de lectura (semilla %i): 60 pedidos, Google falla al leer y al escribir, jamás un pedido repetido', async (semilla) => {
    const r = azar(semilla)
    lecturaDeGoogle = async () => {
      const x = r()
      if (x < 0.2) throw Object.assign(new Error('Service Unavailable'), { status: 503 })
      if (x < 0.3) throw Object.assign(new Error('Quota exceeded'), { status: 429 })
      if (x < 0.35) throw Object.assign(new Error('Permiso denegado'), { status: 403 })
    }
    comportamiento = async (filas) => {
      const x = r()
      if (x < 0.1) throw Object.assign(new Error('Service Unavailable'), { status: 503 })
      if (x < 0.3) {
        hojaReal.push(...filas) // Google guardó...
        throw Object.assign(new Error('socket hang up ECONNRESET'), { code: 'ECONNRESET' }) // ...y se cortó la respuesta
      }
      hojaReal.push(...filas)
    }
    const claves = Array.from({ length: 60 }, (_, i) => `lectura-${String(i).padStart(3, '0')}-clave`)
    const primeras = await esperarTodo(claves.map((clave) => llamar(pedido(clave))))
    await vi.advanceTimersByTimeAsync(120_000)

    // En ningún momento un pedido aparece dos veces, falle lo que falle
    for (const clave of claves) expect(vecesEnHoja(clave)).toBeLessThanOrEqual(1)
    for (const resp of primeras) expect([200, 500, 504]).toContain(resp.statusCode)
    // «Registrado» significa guardado una vez, con el mismo folio
    claves.forEach((clave, i) => {
      if (primeras[i].statusCode !== 200) return
      expect(vecesEnHoja(clave)).toBe(1)
      expect(hojaReal.find((f) => f.idempotencia === clave).folio).toBe(primeras[i].json.data.folio)
    })

    // Cada persona sin éxito le da Confirmar otra vez con la misma clave, con Google ya sano
    lecturaDeGoogle = async () => {}
    comportamiento = async (filas) => { hojaReal.push(...filas) }
    const reintentos = claves.filter((_, i) => primeras[i].statusCode !== 200)
    const segundas = await esperarTodo(reintentos.map((clave) => llamar(pedido(clave))))
    expect(segundas.every((resp) => resp.statusCode === 200)).toBe(true)
    for (const clave of claves) expect(vecesEnHoja(clave)).toBe(1) // ninguno perdido y ninguno repetido
  }, 60_000)
})
