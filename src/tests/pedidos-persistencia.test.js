import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Google Sheets simulado: ninguna prueba toca la hoja real (ver entorno-pruebas.test.js).
const hoja = {
  headerValues: ['fecha', 'folio'],
  loadHeaderRow: vi.fn(async () => {}),
  setHeaderRow: vi.fn(async () => {}),
  addRows: vi.fn(),
  getRows: vi.fn()
}
const hojaFallidos = { addRows: vi.fn() }
const libro = { pestanas: {}, addSheet: vi.fn() }

vi.mock('google-auth-library', () => ({ JWT: class {} }))
vi.mock('google-spreadsheet', () => ({
  GoogleSpreadsheet: class {
    async loadInfo() {}
    get sheetsByTitle() { return libro.pestanas }
    addSheet(props) { return libro.addSheet(props) }
  }
}))

// Carga el servidor desde cero en cada prueba: su caché de hoja e idempotencia no se comparte
let api
const cargarApi = async () => {
  vi.resetModules()
  api = await import('../../api/pedidos.js')
}

const pedido = (nombre = 'Prueba Persistencia') => ({
  idempotencyKey: `clave-${crypto.randomUUID()}`,
  cliente: { nombre, telefono: '9990000000', metodoPago: 'Transferencia' },
  prendas: [
    { ministerioId: 'media', ministerioNombre: 'Media', marca: 'PREZENZA', colorId: 'negro', colorNombre: 'Negro', corte: 'Dama', talla: 'XL', cantidad: 1, precioUnitario: 290, subtotal: 290 },
    { ministerioId: 'media', ministerioNombre: 'Media', marca: 'PREZENZA', colorId: 'negro', colorNombre: 'Negro', corte: 'Dama', talla: '2XL', cantidad: 1, precioUnitario: 320, subtotal: 320 }
  ],
  totalPiezas: 2,
  totalPagar: 610
})

const llamarHandler = async (body) => {
  const respuesta = {}
  await api.default({ method: 'POST', body }, {
    setHeader: () => {},
    status: (code) => {
      respuesta.statusCode = code
      return { json: (data) => { respuesta.json = data } }
    }
  })
  return respuesta
}

describe('Persistencia en Google Sheets (simulado)', () => {
  let errores

  beforeEach(async () => {
    vi.stubEnv('GOOGLE_SERVICE_ACCOUNT_EMAIL', 'prueba@ejemplo.iam.gserviceaccount.com')
    vi.stubEnv('GOOGLE_PRIVATE_KEY', '"clave-ficticia"') // gitleaks:allow (valor ficticio de prueba)
    vi.stubEnv('GOOGLE_SHEET_ID', 'hoja-ficticia')
    vi.spyOn(Math, 'random').mockReturnValue(0)
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    errores = vi.spyOn(console, 'error').mockImplementation(() => {})
    hoja.addRows.mockReset().mockResolvedValue(undefined)
    hoja.getRows.mockReset().mockResolvedValue([])
    hojaFallidos.addRows.mockReset().mockResolvedValue(undefined)
    libro.pestanas = { Pedidos: hoja, Fallidos: hojaFallidos }
    libro.addSheet.mockReset().mockResolvedValue(hojaFallidos)
    await cargarApi()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('escribe una fila por prenda, como texto (raw) y completa los encabezados que falten', async () => {
    const respuesta = await llamarHandler(pedido())
    expect(respuesta.statusCode).toBe(200)
    expect(hoja.addRows).toHaveBeenCalledTimes(1)
    const [filas, opciones] = hoja.addRows.mock.calls[0]
    expect(filas).toHaveLength(2)
    expect(opciones).toEqual({ raw: true })
    expect(hoja.setHeaderRow).toHaveBeenCalledWith(api.ENCABEZADOS_HOJA_PEDIDOS)
  })

  it('un nombre que parece fórmula llega a la hoja como texto, sin ejecutarse', async () => {
    await llamarHandler(pedido('=IMPORTXML("http://malo","//a")'))
    const [filas, opciones] = hoja.addRows.mock.calls[0]
    expect(filas[0].nombre_miembro).toBe('\'=IMPORTXML("http://malo","//a")') // con apóstrofo: tampoco se ejecuta al abrir el CSV en Excel
    expect(opciones.raw).toBe(true)
  })

  it('nombre y notas que empiezan con = + - @ tab o retorno llevan apóstrofo; los demás quedan igual', async () => {
    const { neutralizarFormula } = api
    for (const inicio of ['=', '+', '-', '@', '\t', '\r']) expect(neutralizarFormula(`${inicio}1+1`)).toBe(`'${inicio}1+1`)
    for (const texto of ['', 'Ana', 'a=b', 'Ana-María', 'ana@correo.com', "'ya", ' =1']) expect(neutralizarFormula(texto)).toBe(texto)
  })

  it('las notas con fórmula también se neutralizan en la hoja', async () => {
    const cuerpo = pedido()
    cuerpo.cliente.notas = '=HYPERLINK("http://malo","clic")'
    await llamarHandler(cuerpo)
    expect(hoja.addRows.mock.calls[0][0][0].notas).toBe('\'=HYPERLINK("http://malo","clic")')
  })

  it('reintenta una escritura con error 503 y registra el pedido', async () => {
    hoja.addRows.mockRejectedValueOnce(Object.assign(new Error('Service Unavailable'), { status: 503 }))
    const respuesta = await llamarHandler(pedido())
    expect(respuesta.statusCode).toBe(200)
    expect(hoja.addRows).toHaveBeenCalledTimes(2)
  })

  it('si la escritura falla responde 500, copia el pedido a Fallidos y libera la clave', async () => {
    hoja.addRows.mockRejectedValueOnce(Object.assign(new Error('Permiso denegado'), { status: 403 }))
    const mismoPedido = pedido()

    const fallido = await llamarHandler(mismoPedido)
    expect(fallido.statusCode).toBe(500)
    expect(fallido.json.status).toBe('error')
    expect(errores.mock.calls.some(([etiqueta]) => etiqueta === '[PEDIDO NO GUARDADO - RECUPERAR]')).toBe(true)
    const [filasFallidas, opciones] = hojaFallidos.addRows.mock.calls[0]
    expect(filasFallidas).toHaveLength(2)
    expect(filasFallidas[0].motivo_fallo).toBe('Permiso denegado')
    expect(filasFallidas[1].motivo_fallo).toBe('')
    expect(opciones).toEqual({ raw: true })

    const reintento = await llamarHandler(mismoPedido)
    expect(reintento.statusCode).toBe(200)
    expect(reintento.json.idempotent).toBeUndefined()
  })

  it('crea la pestaña Fallidos si todavía no existe', async () => {
    libro.pestanas = { Pedidos: hoja }
    hoja.addRows.mockRejectedValueOnce(Object.assign(new Error('Permiso denegado'), { status: 403 }))
    await llamarHandler(pedido())
    expect(libro.addSheet).toHaveBeenCalledWith({
      title: 'Fallidos',
      headerValues: [...api.ENCABEZADOS_HOJA_PEDIDOS, 'motivo_fallo']
    })
    expect(hojaFallidos.addRows).toHaveBeenCalledTimes(1)
  })

  it('el log del error no incluye la cabecera de autorización de Google', async () => {
    const credencial = 'Bearer ya29.token-ficticio-de-prueba' // gitleaks:allow (valor ficticio de prueba)
    hoja.addRows.mockRejectedValueOnce(
      Object.assign(new Error('Permiso denegado'), { status: 403, request: { headers: { Authorization: credencial } } })
    )
    await llamarHandler(pedido())
    expect(JSON.stringify(errores.mock.calls)).not.toContain(credencial)
  })

  it('falla en lugar de escribir en otra pestaña si "Pedidos" no existe', async () => {
    libro.pestanas = { Hoja1: hoja }
    const respuesta = await llamarHandler(pedido())
    expect(respuesta.statusCode).toBe(500)
    expect(hoja.addRows).not.toHaveBeenCalled()
  })

  it('si Google no responde en 8 s, responde 504 avisando que el pedido pudo registrarse', async () => {
    vi.useFakeTimers()
    hoja.addRows.mockImplementation(() => new Promise(() => {})) // Google colgado
    const enCurso = llamarHandler(pedido())
    await vi.advanceTimersByTimeAsync(7999)
    expect(hojaFallidos.addRows).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    const respuesta = await enCurso
    expect(respuesta.statusCode).toBe(504)
    expect(respuesta.json.message).toMatch(/es posible que sí se haya registrado/)
    expect(hojaFallidos.addRows).toHaveBeenCalledTimes(1)
  })

  it('en producción sin credenciales responde 503 y no finge el registro', async () => {
    vi.stubEnv('GOOGLE_SERVICE_ACCOUNT_EMAIL', '')
    vi.stubEnv('VERCEL_ENV', 'production')
    const respuesta = await llamarHandler(pedido())
    expect(respuesta.statusCode).toBe(503)
    expect(respuesta.json.status).toBe('error')
    expect(respuesta.json.data).toBeUndefined()
  })

  it('en vista previa sin credenciales sigue en modo simulación', async () => {
    vi.stubEnv('GOOGLE_SERVICE_ACCOUNT_EMAIL', '')
    vi.stubEnv('VERCEL_ENV', 'preview')
    const respuesta = await llamarHandler(pedido())
    expect(respuesta.statusCode).toBe(200)
    expect(hoja.addRows).not.toHaveBeenCalled()
  })

  it('si Google guardó pero la respuesta se cortó (ECONNRESET), no escribe el pedido dos veces', async () => {
    const guardadas = []
    hoja.getRows.mockImplementation(async () => guardadas.map((fila) => ({ get: (col) => fila[col] })))
    hoja.addRows.mockImplementationOnce(async (filas) => {
      guardadas.push(...filas) // Google sí guardó...
      throw Object.assign(new Error('socket hang up ECONNRESET'), { code: 'ECONNRESET' }) // ...pero la respuesta no llegó
    })
    const respuesta = await llamarHandler(pedido())
    expect(respuesta.statusCode).toBe(200)
    expect(hoja.addRows).toHaveBeenCalledTimes(1)
    expect(guardadas).toHaveLength(2) // las 2 prendas de un solo pedido, sin duplicar
  })

  it('si el corte de red ocurrió antes de guardar, el reintento sí escribe', async () => {
    hoja.addRows.mockRejectedValueOnce(Object.assign(new Error('connect ETIMEDOUT'), { code: 'ETIMEDOUT' }))
    const respuesta = await llamarHandler(pedido())
    expect(respuesta.statusCode).toBe(200)
    expect(hoja.getRows).toHaveBeenCalledTimes(2) // antes del primer intento y antes del reintento
    expect(hoja.addRows).toHaveBeenCalledTimes(2)
  })

  it('ante un error de cuota (429) reintenta sin gastar una lectura extra', async () => {
    hoja.addRows.mockRejectedValueOnce(Object.assign(new Error('Quota exceeded'), { status: 429 }))
    const respuesta = await llamarHandler(pedido())
    expect(respuesta.statusCode).toBe(200)
    expect(hoja.getRows).toHaveBeenCalledTimes(1) // solo la de antes del primer intento
    expect(hoja.addRows).toHaveBeenCalledTimes(2)
  })

  describe('pedido que otra instancia de Vercel ya guardó', () => {
    const filaGuardada = (clave) => ({ get: (col) => ({ idempotencia: clave, folio: 'IBCC-2026-AAAAAA' })[col] })

    it('devuelve el folio que ya está en la hoja y no escribe otra vez', async () => {
      const cuerpo = pedido()
      hoja.getRows.mockResolvedValue([filaGuardada(cuerpo.idempotencyKey)])
      const respuesta = await llamarHandler(cuerpo)
      expect(respuesta.statusCode).toBe(200)
      expect(respuesta.json.idempotent).toBe(true)
      expect(respuesta.json.data.folio).toBe('IBCC-2026-AAAAAA')
      expect(hoja.addRows).not.toHaveBeenCalled()
    })

    it('una clave distinta en la hoja no frena el pedido (n−1 y n+1)', async () => {
      hoja.getRows.mockResolvedValue([filaGuardada('otra-clave-distinta')])
      const respuesta = await llamarHandler(pedido())
      expect(respuesta.statusCode).toBe(200)
      expect(respuesta.json.idempotent).toBeUndefined()
      expect(respuesta.json.data.folio).not.toBe('IBCC-2026-AAAAAA')
      expect(hoja.addRows).toHaveBeenCalledTimes(1)
    })

    // Si no se puede comprobar si el pedido ya estaba, no se escribe: mejor que reintente a que quede duplicado
    const lecturaCaida = () => Object.assign(new Error('Service Unavailable'), { status: 503 })
    const conRelojSimulado = async (promesa) => {
      let listo = false
      const todo = promesa.then((r) => { listo = true; return r })
      while (!listo) await vi.advanceTimersByTimeAsync(250)
      return todo
    }

    it.each([
      [1, 'n−1: falla 1 vez y la segunda lectura sí responde'],
      [2, 'n: falla 2 veces y la tercera lectura sí responde']
    ])('la lectura previa se reintenta (%i fallas) y el pedido se registra una sola vez (%s)', async (fallas) => {
      vi.useFakeTimers()
      for (let i = 0; i < fallas; i++) hoja.getRows.mockRejectedValueOnce(lecturaCaida())
      const respuesta = await conRelojSimulado(llamarHandler(pedido()))
      expect(respuesta.statusCode).toBe(200)
      expect(hoja.getRows).toHaveBeenCalledTimes(fallas + 1)
      expect(hoja.addRows).toHaveBeenCalledTimes(1)
    })

    it('n+1: si la lectura falla 3 veces no escribe nada, avisa que pudo registrarse y la clave queda libre', async () => {
      vi.useFakeTimers()
      hoja.getRows.mockRejectedValue(lecturaCaida())
      const cuerpo = pedido()
      const fallido = await conRelojSimulado(llamarHandler(cuerpo))
      expect(fallido.statusCode).toBe(504)
      expect(fallido.json.message).toMatch(/es posible que sí se haya registrado/)
      expect(hoja.getRows).toHaveBeenCalledTimes(3)
      expect(hoja.addRows).not.toHaveBeenCalled()
      expect(hojaFallidos.addRows.mock.calls[0][0][0].motivo_fallo).toMatch(/puede estar también en Pedidos/)

      hoja.getRows.mockReset().mockResolvedValue([]) // Google se recupera y la persona le da Confirmar otra vez
      const reintento = await conRelojSimulado(llamarHandler(cuerpo))
      expect(reintento.statusCode).toBe(200)
      expect(hoja.addRows).toHaveBeenCalledTimes(1)
    })

    it('un error de permiso al leer (403) no se reintenta, tampoco escribe, y no hay duplicado al reintentar', async () => {
      hoja.getRows.mockRejectedValueOnce(Object.assign(new Error('lectura caída'), { status: 403 }))
      const cuerpo = pedido()
      expect((await llamarHandler(cuerpo)).statusCode).toBe(504)
      expect(hoja.getRows).toHaveBeenCalledTimes(1)
      expect(hoja.addRows).not.toHaveBeenCalled()
      expect((await llamarHandler(cuerpo)).statusCode).toBe(200)
      expect(hoja.addRows).toHaveBeenCalledTimes(1)
    })

    it('si el pedido ya estaba guardado y la lectura falla un momento, al reintentar devuelve el folio y no escribe', async () => {
      vi.useFakeTimers()
      const cuerpo = pedido()
      hoja.getRows.mockRejectedValueOnce(lecturaCaida()).mockResolvedValue([filaGuardada(cuerpo.idempotencyKey)])
      const respuesta = await conRelojSimulado(llamarHandler(cuerpo))
      expect(respuesta.json.data.folio).toBe('IBCC-2026-AAAAAA')
      expect(respuesta.json.idempotent).toBe(true)
      expect(hoja.addRows).not.toHaveBeenCalled()
    })

    it('si Google guardó pero se cortó la respuesta y la comprobación falla por cuota (429), no vuelve a escribir', async () => {
      vi.useFakeTimers()
      hoja.getRows.mockResolvedValueOnce([]).mockRejectedValue(Object.assign(new Error('Quota exceeded'), { status: 429 }))
      hoja.addRows.mockRejectedValueOnce(Object.assign(new Error('socket hang up ECONNRESET'), { code: 'ECONNRESET' }))
      const respuesta = await conRelojSimulado(llamarHandler(pedido()))
      expect(respuesta.statusCode).toBe(500)
      expect(hoja.addRows).toHaveBeenCalledTimes(1) // antes se escribía a ciegas y quedaba repetido
    })
  })

  describe('revisión de salud (GET /api/pedidos?salud)', () => {
    const revisar = async () => {
      const respuesta = {}
      await api.default({ method: 'GET', url: '/api/pedidos?salud' }, {
        setHeader: () => {},
        status: (code) => {
          respuesta.statusCode = code
          return { json: (data) => { respuesta.json = data } }
        }
      })
      return respuesta
    }

    it('con la hoja respondiendo da 200, lee el encabezado y no escribe nada', async () => {
      hoja.loadHeaderRow.mockClear()
      const respuesta = await revisar()
      expect(respuesta).toEqual({ statusCode: 200, json: { status: 'ok' } })
      expect(hoja.loadHeaderRow).toHaveBeenCalled()
      expect(hoja.addRows).not.toHaveBeenCalled()
    })

    it('si Google niega el permiso responde 503', async () => {
      hoja.loadHeaderRow.mockRejectedValueOnce(Object.assign(new Error('Permiso denegado'), { status: 403 }))
      expect((await revisar()).statusCode).toBe(503)
    })

    it('si alguien renombró la pestaña «Pedidos» responde 503', async () => {
      libro.pestanas = { 'Pedidos 2026': hoja }
      expect((await revisar()).statusCode).toBe(503)
    })

    it('en producción sin credenciales responde 503; en desarrollo dice que está en simulación', async () => {
      vi.stubEnv('GOOGLE_SHEET_ID', '')
      expect((await revisar()).json.status).toBe('simulacion')
      vi.stubEnv('VERCEL_ENV', 'production')
      expect((await revisar()).statusCode).toBe(503)
    })

    it('un GET sin ?salud sigue siendo 405', async () => {
      const respuesta = {}
      await api.default({ method: 'GET', url: '/api/pedidos' }, {
        setHeader: () => {},
        status: (code) => {
          respuesta.statusCode = code
          return { json: () => {} }
        }
      })
      expect(respuesta.statusCode).toBe(405)
    })
  })
})
