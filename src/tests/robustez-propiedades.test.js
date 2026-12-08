import { describe, it, expect, vi, afterEach } from 'vitest'
import fc from 'fast-check'
import handler, { validarYCalcularPedido, filasParaGoogleSheets, neutralizarFormula } from '../../api/pedidos.js'
import { IGLESIAS, MINISTERIOS, LIMITES, calcularPrecioUnitario, datosPrenda } from '../data/ministerios.js'

// Miles de pedidos generados al azar a partir del catálogo real. Si una propiedad falla,
// fast-check reduce el caso al pedido más pequeño que la rompe y lo muestra.
const CORRIDAS = 1000

const prendaValidaDeIglesia = (iglesiaId) =>
  fc
    .constantFrom(
      ...MINISTERIOS.filter((m) => m.iglesiaId === iglesiaId).flatMap((m) =>
        m.cortes.flatMap((corte) =>
          m.colores.filter((c) => c.cortes.includes(corte)).map((color) => ({ m, corte, color }))
        )
      )
    )
    .chain(({ m, corte, color }) => {
      const prenda = datosPrenda(m, color)
      return fc.record({
        talla: fc.constantFrom(...prenda.tallas[corte]),
        cantidad: fc.integer({ min: 1, max: LIMITES.cantidadPorRenglon }),
        corteEscrito: fc.constantFrom(corte, corte[0].toUpperCase() + corte.slice(1))
      }).map(({ talla, cantidad, corteEscrito }) => {
        const precioUnitario = calcularPrecioUnitario(talla, prenda.precioBase)
        return {
          ministerioId: m.id,
          ministerioNombre: m.nombre,
          marca: prenda.marca,
          colorId: color.id,
          colorNombre: color.nombre,
          corte: corteEscrito,
          talla,
          cantidad,
          precioUnitario,
          subtotal: cantidad * precioUnitario
        }
      })
    })

// Nombres con acentos, emojis, comillas y fórmulas: todo lo que una persona (o un atacante) podría escribir
const textoLibre = (min, max) =>
  fc
    .string({ unit: fc.constantFrom(...'aáéíóúñÑ Ü\'"=+-@<>&;😀🙏ÁÉ'.split(''), 'x', 'Z', '1'), minLength: min, maxLength: max })
    // Zod cuenta caracteres (puntos de código): un emoji es 1, aunque en JavaScript mida 2
    .filter((t) => [...t.trim()].length >= min && [...t].length <= max)

const pedidoValido = fc.constantFrom(...IGLESIAS.map((i) => i.id)).chain((iglesiaId) =>
  fc
    .record({
      prendas: fc.array(prendaValidaDeIglesia(iglesiaId), { minLength: 1, maxLength: LIMITES.renglones }),
      nombre: textoLibre(3, LIMITES.nombre),
      notas: fc.option(textoLibre(0, LIMITES.notas), { nil: undefined }),
      metodoPago: fc.constantFrom('Efectivo', 'Transferencia'),
      telefono: fc.stringMatching(/^\d{10}$/),
      idempotencyKey: fc.uuid()
    })
    .map(({ prendas, nombre, notas, metodoPago, telefono, idempotencyKey }) => ({
      idempotencyKey,
      iglesiaId,
      cliente: { nombre, telefono, metodoPago, ...(notas === undefined ? {} : { notas }) },
      prendas,
      totalPiezas: prendas.reduce((acc, p) => acc + p.cantidad, 0),
      totalPagar: prendas.reduce((acc, p) => acc + p.subtotal, 0)
    }))
)

const llamarHandler = async (body) => {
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

describe('Propiedades del cálculo de pedidos (fast-check)', () => {
  afterEach(() => vi.restoreAllMocks())

  it('todo pedido válido del catálogo se acepta con el total exacto', () => {
    fc.assert(
      fc.property(pedidoValido, (pedido) => {
        const resultado = validarYCalcularPedido(pedido)
        expect(resultado.totalPagarCalculado).toBe(pedido.totalPagar)
        expect(resultado.totalPiezasCalculado).toBe(pedido.totalPiezas)
      }),
      { numRuns: CORRIDAS }
    )
  })

  it('cambiar cualquier precio, subtotal, cantidad o total, aunque sea por $1, se rechaza', () => {
    const campo = fc.constantFrom('precioUnitario', 'subtotal', 'cantidad', 'totalPagar', 'totalPiezas')
    const diferencia = fc.integer({ min: -500, max: 500 }).filter((d) => d !== 0)
    fc.assert(
      fc.property(pedidoValido, campo, diferencia, fc.nat(), (pedido, nombreCampo, delta, indice) => {
        const alterado = structuredClone(pedido)
        if (nombreCampo === 'totalPagar' || nombreCampo === 'totalPiezas') {
          alterado[nombreCampo] += delta
        } else {
          alterado.prendas[indice % alterado.prendas.length][nombreCampo] += delta
        }
        expect(() => validarYCalcularPedido(alterado)).toThrow()
      }),
      { numRuns: CORRIDAS }
    )
  })

  it('lo que la persona escribe llega a la hoja sin recortes (salvo espacios del nombre) y nunca empieza como fórmula', () => {
    fc.assert(
      fc.property(pedidoValido, (pedido) => {
        const { datosNormalizados } = validarYCalcularPedido(pedido)
        const [primera] = filasParaGoogleSheets(datosNormalizados, 'IBCC-2026-0001', '2026-10-29T12:00:00Z')
        expect(primera.nombre_miembro).toBe(neutralizarFormula(pedido.cliente.nombre.trim()))
        expect(primera.notas).toBe(neutralizarFormula(pedido.cliente.notas ?? ''))
        expect(primera.nombre_miembro).not.toMatch(/^[=+\-@\t\r]/)
        expect(primera.notas).not.toMatch(/^[=+\-@\t\r]/)
      }),
      { numRuns: CORRIDAS }
    )
  })
})

describe('El servidor ante basura (fast-check)', () => {
  afterEach(() => vi.restoreAllMocks())

  it('cualquier cuerpo arbitrario recibe 400 en JSON: nunca 500, nunca un folio, nunca una excepción', async () => {
    await fc.assert(
      fc.asyncProperty(fc.anything(), async (cuerpo) => {
        const respuesta = await llamarHandler(cuerpo)
        expect(respuesta.statusCode).toBe(400)
        expect(respuesta.json.status).toBe('error')
        expect(respuesta.json.data).toBeUndefined()
      }),
      { numRuns: CORRIDAS }
    )
  })

  it('un pedido válido con un campo cualquiera reemplazado por basura nunca provoca un 500', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const rutas = ['idempotencyKey', 'cliente', 'cliente.nombre', 'cliente.telefono', 'cliente.metodoPago', 'cliente.notas',
      'prendas', 'prendas.0', 'prendas.0.ministerioId', 'prendas.0.colorId', 'prendas.0.corte', 'prendas.0.talla',
      'prendas.0.cantidad', 'prendas.0.precioUnitario', 'totalPiezas', 'totalPagar']
    await fc.assert(
      fc.asyncProperty(pedidoValido, fc.constantFrom(...rutas), fc.anything(), async (pedido, ruta, basura) => {
        const alterado = structuredClone(pedido)
        const partes = ruta.split('.')
        const padre = partes.slice(0, -1).reduce((obj, k) => obj[k], alterado)
        padre[partes.at(-1)] = basura
        const respuesta = await llamarHandler(alterado)
        expect([200, 400]).toContain(respuesta.statusCode)
        if (respuesta.statusCode === 200) expect(() => validarYCalcularPedido(alterado)).not.toThrow()
      }),
      { numRuns: CORRIDAS }
    )
  })
})
