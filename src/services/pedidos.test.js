import { describe, it, expect, vi, afterEach } from 'vitest'
import { enviarPedido } from './pedidos.js'

const pedido = {
  cliente: { nombre: '  Ana Pérez  ', telefono: '9990000000 ', metodoPago: 'Efectivo', notas: ' Sin prisa ' },
  carrito: [
    { ministerioId: 'media', ministerioNombre: 'Ministerio de Media', marca: 'PREZENZA', colorId: 'negro', colorNombre: 'Negro', corte: 'dama', talla: 'M', cantidad: 2, precioUnitario: 290, subtotal: 580 }
  ],
  totalPagar: 580,
  totalPiezas: 2,
  idempotencyKey: 'clave-fija-de-prueba'
}

const respuestaJson = (status, cuerpo) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } })

const simularFetch = (implementacion) => {
  const fetchFalso = vi.fn(implementacion)
  vi.stubGlobal('fetch', fetchFalso)
  return fetchFalso
}

describe('enviarPedido (navegador)', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('envía los datos limpios y devuelve lo que confirma el servidor', async () => {
    const confirmado = { folio: 'IBCC-2026-1234', fecha: '2026-10-29T12:00:00Z', totalPagar: 580, totalPiezas: 2 }
    const fetchFalso = simularFetch(async () => respuestaJson(200, { status: 'success', data: confirmado }))

    await expect(enviarPedido(pedido)).resolves.toEqual(confirmado)
    const enviado = JSON.parse(fetchFalso.mock.calls[0][1].body)
    expect(enviado.cliente).toEqual({ nombre: 'Ana Pérez', telefono: '9990000000', metodoPago: 'Efectivo', notas: 'Sin prisa' })
    expect(enviado.prendas[0].corte).toBe('Dama')
    expect(enviado.idempotencyKey).toBe('clave-fija-de-prueba')
  })

  it.each([
    ['502 de Vercel en HTML', () => new Response('<html>Bad Gateway</html>', { status: 502, headers: { 'content-type': 'text/html' } })],
    ['404', () => new Response('', { status: 404 })],
    ['413 sin JSON', () => new Response('Payload Too Large', { status: 413, headers: { 'content-type': 'text/plain' } })]
  ])('en producción, un %s es un error y nunca un folio inventado', async (_caso, crear) => {
    vi.stubEnv('DEV', false)
    simularFetch(async () => crear())
    await expect(enviarPedido(pedido)).rejects.toThrowError(/No fue posible registrar tu pedido/)
  })

  it('solo en desarrollo, sin API local, genera un folio marcado como offline', async () => {
    vi.stubEnv('DEV', true)
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    simularFetch(async () => new Response('', { status: 404 }))
    const resultado = await enviarPedido(pedido)
    expect(resultado.offline).toBe(true)
    expect(resultado.folio).toMatch(/^IBCC-\d{4}-LOCAL\d{4}$/)
  })

  it('muestra el mensaje de error que manda el servidor', async () => {
    simularFetch(async () => respuestaJson(400, { status: 'error', message: 'Prenda #1: Subtotal incorrecto.' }))
    await expect(enviarPedido(pedido)).rejects.toThrowError('Prenda #1: Subtotal incorrecto.')
  })

  it('a los 12 s cancela y avisa que el pedido pudo haberse registrado', async () => {
    vi.useFakeTimers()
    simularFetch((_url, { signal }) => new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })))
    }))
    const enCurso = enviarPedido(pedido)
    const verificacion = expect(enCurso).rejects.toThrowError(/es posible que tu pedido sí se haya registrado/)
    await vi.advanceTimersByTimeAsync(12000)
    await verificacion
  })

  it('sin conexión explica el problema y conserva la causa original', async () => {
    const falla = new TypeError('Failed to fetch')
    simularFetch(async () => { throw falla })
    const error = await enviarPedido(pedido).catch((e) => e)
    expect(error.message).toMatch(/No se pudo conectar/)
    expect(error.cause).toBe(falla)
  })
})
