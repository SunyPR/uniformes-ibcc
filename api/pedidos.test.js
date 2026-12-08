import { describe, it, expect, vi, afterEach } from 'vitest'
import handler, {
  validarYCalcularPedido,
  generarFolioOficial,
  filasParaGoogleSheets,
  ejecutarConReintentos
} from './pedidos.js'

describe('Backend Transaccional y Reglas de Negocio - api/pedidos.js', () => {
  const payloadBaseValido = {
    idempotencyKey: 'test-uuid-12345-67890', // gitleaks:allow (valor ficticio de prueba)
    cliente: {
      nombre: 'Carlos Mendoza',
      telefono: '9991234567',
      metodoPago: 'Efectivo',
      notas: 'Entregar en reunión de líderes'
    },
    prendas: [
      {
        ministerioId: 'ninos',
        ministerioNombre: 'Ministerio de Niños',
        marca: 'PREZENZA',
        colorId: 'verde_limon',
        colorNombre: 'Verde Limón',
        corte: 'Caballero',
        talla: 'M',
        cantidad: 1,
        precioUnitario: 290,
        subtotal: 290
      }
    ],
    totalPiezas: 1,
    totalPagar: 290
  }

  it('valida exitosamente un pedido con datos y precios correctos', () => {
    const res = validarYCalcularPedido(payloadBaseValido)
    expect(res.valido).toBe(true)
    expect(res.totalPiezasCalculado).toBe(1)
    expect(res.totalPagarCalculado).toBe(290)
  })

  it('valida correctamente el recargo de +$30 ($320) para tallas 2XL y 3XL', () => {
    const payloadConPlus = {
      ...payloadBaseValido,
      prendas: [
        {
          ministerioId: 'ninos',
          ministerioNombre: 'Ministerio de Niños',
          marca: 'PREZENZA',
          colorId: 'verde_limon',
          colorNombre: 'Verde Limón',
          corte: 'Caballero',
          talla: '2XL',
          cantidad: 2,
          precioUnitario: 320,
          subtotal: 640
        }
      ],
      totalPiezas: 2,
      totalPagar: 640
    }

    const res = validarYCalcularPedido(payloadConPlus)
    expect(res.valido).toBe(true)
    expect(res.totalPagarCalculado).toBe(640)
  })

  it('acepta tallas 4XL y 5XL a $320 y rechaza $290 (Server-Side Price Integrity)', () => {
    const prenda = (talla, precio) => ({
      ...payloadBaseValido,
      prendas: [
        {
          ministerioId: 'ninos',
          ministerioNombre: 'Ministerio de Niños',
          marca: 'PREZENZA',
          colorId: 'verde_limon',
          colorNombre: 'Verde Limón',
          corte: 'Caballero',
          talla,
          cantidad: 1,
          precioUnitario: precio,
          subtotal: precio
        }
      ],
      totalPiezas: 1,
      totalPagar: precio
    })
    expect(validarYCalcularPedido(prenda('4XL', 320)).valido).toBe(true)
    expect(validarYCalcularPedido(prenda('5XL', 320)).valido).toBe(true)
    expect(() => validarYCalcularPedido(prenda('4XL', 290))).toThrow(/Precio unitario manipulado/)
  })

  const pedidoUniversitarios = (corte, talla, precio) => ({
    ...payloadBaseValido,
    prendas: [
      {
        ministerioId: 'universitarios',
        ministerioNombre: 'Ministerio de Universitarios',
        marca: 'PREZENZA',
        colorId: 'rojo_vino',
        colorNombre: 'Rojo Vino',
        corte,
        talla,
        cantidad: 1,
        precioUnitario: precio,
        subtotal: precio
      }
    ],
    totalPiezas: 1,
    totalPagar: precio
  })

  it('valida límites inferiores y superiores (n-1, n, n+1) en Universitarios PREZENZA para Caballero y Dama', () => {
    for (const corte of ['Caballero', 'Dama']) {
      expect(() => validarYCalcularPedido(pedidoUniversitarios(corte, '2XCH', 290))).toThrow(/no está permitida/)
      expect(validarYCalcularPedido(pedidoUniversitarios(corte, 'XCH', 290)).valido).toBe(true)
      expect(validarYCalcularPedido(pedidoUniversitarios(corte, 'CH', 290)).valido).toBe(true)
      expect(validarYCalcularPedido(pedidoUniversitarios(corte, '4XL', 320)).valido).toBe(true)
      expect(validarYCalcularPedido(pedidoUniversitarios(corte, '5XL', 320)).valido).toBe(true)
      expect(() => validarYCalcularPedido(pedidoUniversitarios(corte, '6XL', 320))).toThrow(/no está permitida/)
    }
  })

  it('rechaza tajantemente si el cliente intenta pagar $290 por una talla 2XL o 3XL (Server-Side Price Integrity)', () => {
    const payloadAdulterado = {
      ...payloadBaseValido,
      prendas: [
        {
          ministerioId: 'media',
          ministerioNombre: 'Ministerio de Media',
          marca: 'PREZENZA',
          colorId: 'negro',
          colorNombre: 'Negro',
          corte: 'Caballero',
          talla: '3XL',
          cantidad: 1,
          precioUnitario: 290, // Intento de fraude: 3XL debe ser 320
          subtotal: 290
        }
      ],
      totalPiezas: 1,
      totalPagar: 290
    }

    expect(() => validarYCalcularPedido(payloadAdulterado)).toThrowError(
      /Precio unitario manipulado/
    )
  })

  it('valida frontera de precios L/XL ($290) vs 2XL/3XL ($320) en Universitarios PREZENZA Dama y Caballero', () => {
    for (const corte of ['Caballero', 'Dama']) {
      expect(validarYCalcularPedido(pedidoUniversitarios(corte, 'L', 290)).valido).toBe(true)
      expect(validarYCalcularPedido(pedidoUniversitarios(corte, 'XL', 290)).valido).toBe(true)
      expect(() => validarYCalcularPedido(pedidoUniversitarios(corte, 'XL', 320))).toThrow(/Precio unitario manipulado/)
      expect(validarYCalcularPedido(pedidoUniversitarios(corte, '2XL', 320)).valido).toBe(true)
      expect(() => validarYCalcularPedido(pedidoUniversitarios(corte, '2XL', 290))).toThrow(/Precio unitario manipulado/)
      expect(validarYCalcularPedido(pedidoUniversitarios(corte, '3XL', 320)).valido).toBe(true)
    }
  })

  it('rechaza marcas ajenas al catálogo (incluida INFINITY)', () => {
    const payloadMarcaAntigua = {
      ...payloadBaseValido,
      prendas: [
        {
          ...payloadBaseValido.prendas[0],
          ministerioId: 'universitarios',
          ministerioNombre: 'Ministerio de Universitarios',
          marca: 'INFINITY'
        }
      ]
    }

    expect(() => validarYCalcularPedido(payloadMarcaAntigua)).toThrow(/PREZENZA o BE FRESH/)
  })

  const pedidoCamisaUjieresNorte = (talla, precio, extras = {}) => ({
    ...payloadBaseValido,
    iglesiaId: 'ibmn',
    prendas: [
      {
        ministerioId: 'ujieres_merida_norte',
        ministerioNombre: 'Ministerio de Ujieres',
        marca: 'BE FRESH',
        colorId: 'blanco',
        colorNombre: 'Blanco',
        corte: 'Caballero',
        talla,
        cantidad: 1,
        precioUnitario: precio,
        subtotal: precio,
        ...extras
      }
    ],
    totalPiezas: 1,
    totalPagar: precio
  })

  it('valida límites de tallas y precios (n-1, n, n+1) para Camisa BE FRESH de Ujieres Mérida Norte', () => {
    expect(() => validarYCalcularPedido(pedidoCamisaUjieresNorte('2XCH', 499))).toThrow(/no está permitida/)
    expect(validarYCalcularPedido(pedidoCamisaUjieresNorte('XCH', 499)).valido).toBe(true)
    expect(validarYCalcularPedido(pedidoCamisaUjieresNorte('XL', 499)).valido).toBe(true)
    expect(() => validarYCalcularPedido(pedidoCamisaUjieresNorte('XL', 529))).toThrow(/Precio unitario manipulado/)
    expect(validarYCalcularPedido(pedidoCamisaUjieresNorte('2XL', 529)).valido).toBe(true)
    expect(() => validarYCalcularPedido(pedidoCamisaUjieresNorte('2XL', 499))).toThrow(/Precio unitario manipulado/)
    expect(validarYCalcularPedido(pedidoCamisaUjieresNorte('3XL', 529)).valido).toBe(true)
    expect(() => validarYCalcularPedido(pedidoCamisaUjieresNorte('3XL', 499))).toThrow(/Precio unitario manipulado/)
    expect(() => validarYCalcularPedido(pedidoCamisaUjieresNorte('4XL', 529))).toThrow(/no está permitida/)
  })

  it('rechaza corte Dama, marcas cruzadas y prendas de otra iglesia en Ujieres Mérida Norte', () => {
    expect(() =>
      validarYCalcularPedido(pedidoCamisaUjieresNorte('M', 499, { corte: 'Dama' }))
    ).toThrow(/solo cuenta con corte Caballero/)
    expect(() =>
      validarYCalcularPedido(pedidoCamisaUjieresNorte('M', 499, { marca: 'PREZENZA' }))
    ).toThrow(/no corresponde/)
    expect(() =>
      validarYCalcularPedido({ ...pedidoCamisaUjieresNorte('M', 499), iglesiaId: 'ibcc' })
    ).toThrow(/no pertenece a la iglesia seleccionada/)
    expect(() =>
      validarYCalcularPedido({ ...payloadBaseValido, iglesiaId: 'ibmn' })
    ).toThrow(/no pertenece a la iglesia seleccionada/)
  })

  it('registra la columna iglesia en Google Sheets solo en la primera fila del pedido', () => {
    const validadoNorte = validarYCalcularPedido(pedidoCamisaUjieresNorte('M', 499))
    expect(validadoNorte.datosNormalizados.iglesiaNombre).toBe('Iglesia Bautista Mérida Norte')
    const [filaNorte] = filasParaGoogleSheets(
      validadoNorte.datosNormalizados,
      'IBCC-2026-NORTE1',
      '2026-12-02T18:00:00Z'
    )
    expect(filaNorte.iglesia).toBe('Iglesia Bautista Mérida Norte')
    expect(filaNorte.color).toBe('Blanco')

    const validadoCaucel = validarYCalcularPedido({
      ...payloadBaseValido,
      prendas: [payloadBaseValido.prendas[0], { ...payloadBaseValido.prendas[0], talla: 'L' }],
      totalPiezas: 2,
      totalPagar: 580
    })
    const [primera, segunda] = filasParaGoogleSheets(
      validadoCaucel.datosNormalizados,
      'IBCC-2026-CAUCEL',
      '2026-12-02T18:00:00Z'
    )
    expect(primera.iglesia).toBe('Iglesia Bautista Ciudad Caucel')
    expect(segunda.iglesia).toBe('')
  })

  it('rechaza pedidos con corte Dama en Ministerio de Ujieres', () => {
    const payloadUjieresDama = {
      ...payloadBaseValido,
      prendas: [
        {
          ministerioId: 'ujieres',
          ministerioNombre: 'Ministerio de Ujieres',
          marca: 'PREZENZA',
          colorId: 'verde_botella',
          colorNombre: 'Verde Botella',
          corte: 'Dama',
          talla: 'M',
          cantidad: 1,
          precioUnitario: 290,
          subtotal: 290
        }
      ],
      totalPiezas: 1,
      totalPagar: 290
    }

    expect(() => validarYCalcularPedido(payloadUjieresDama)).toThrowError(
      /El Ministerio de Ujieres solo cuenta con corte Caballero/
    )
  })

  it('acepta pedidos con corte Caballero en color Menta de Ministerio de Niños', () => {
    const payloadNinosMentaCaballero = {
      ...payloadBaseValido,
      prendas: [
        {
          ministerioId: 'ninos',
          ministerioNombre: 'Ministerio de Niños',
          marca: 'PREZENZA',
          colorId: 'menta',
          colorNombre: 'Menta',
          corte: 'Caballero',
          talla: 'M',
          cantidad: 1,
          precioUnitario: 290,
          subtotal: 290
        }
      ],
      totalPiezas: 1,
      totalPagar: 290
    }

    const res = validarYCalcularPedido(payloadNinosMentaCaballero)
    expect(res.valido).toBe(true)
    expect(res.totalPiezasCalculado).toBe(1)
    expect(res.totalPagarCalculado).toBe(290)
  })

  it('rechaza teléfono que no tenga exactamente 10 dígitos numéricos', () => {
    const payloadTelCorto = {
      ...payloadBaseValido,
      cliente: {
        ...payloadBaseValido.cliente,
        telefono: '99912345' // 8 dígitos
      }
    }

    expect(() => validarYCalcularPedido(payloadTelCorto)).toThrowError(
      /El teléfono debe contener exactamente 10 dígitos/
    )
  })

  it('rechaza un método de pago que no sea Efectivo o Transferencia', () => {
    const payloadMetodoInvalido = {
      ...payloadBaseValido,
      cliente: {
        ...payloadBaseValido.cliente,
        metodoPago: 'Tarjeta'
      }
    }

    expect(() => validarYCalcularPedido(payloadMetodoInvalido)).toThrowError(
      /Efectivo|Transferencia/
    )
  })

  it('rechaza pedidos con carrito vacío', () => {
    const payloadVacio = {
      ...payloadBaseValido,
      prendas: [],
      totalPiezas: 0,
      totalPagar: 0
    }

    expect(() => validarYCalcularPedido(payloadVacio)).toThrowError(
      /El pedido debe contener al menos una prenda/
    )
  })

  it('genera folios IBCC-AAAA-XXXXXX sin caracteres que se confundan', () => {
    const folios = Array.from({ length: 2000 }, () => generarFolioOficial(new Date('2026-10-29T18:00:00Z')))
    for (const folio of folios) expect(folio).toMatch(/^IBCC-2026-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/)
    expect(new Set(folios).size).toBe(2000) // 2 000 folios sin una sola repetición
  })

  it.each([
    ['2026-12-31 23:59:59 en Mérida', '2027-01-01T05:59:59Z', 'IBCC-2026-'],
    ['2027-01-01 00:00:00 en Mérida', '2027-01-01T06:00:00Z', 'IBCC-2027-']
  ])('el año del folio es el de Mérida (%s)', (_caso, instante, prefijo) => {
    expect(generarFolioOficial(new Date(instante)).startsWith(prefijo)).toBe(true)
  })

  it('mapea correctamente las filas para Google Sheets desnormalizando prendas sin duplicar totales', () => {
    const payloadMulti = {
      ...payloadBaseValido,
      prendas: [
        {
          ministerioId: 'ninos',
          ministerioNombre: 'Ministerio de Niños',
          marca: 'PREZENZA',
          colorId: 'verde_limon',
          colorNombre: 'Verde Limón',
          corte: 'Caballero',
          talla: 'M',
          cantidad: 1,
          precioUnitario: 290,
          subtotal: 290
        },
        {
          ministerioId: 'media',
          ministerioNombre: 'Ministerio de Media',
          marca: 'PREZENZA',
          colorId: 'negro',
          colorNombre: 'Negro',
          corte: 'Dama',
          talla: '2XL',
          cantidad: 1,
          precioUnitario: 320,
          subtotal: 320
        }
      ],
      totalPiezas: 2,
      totalPagar: 610
    }

    const fechaISO = '2026-10-23T12:00:00.000Z'
    const folio = 'IBCC-2026-1001'
    const filas = filasParaGoogleSheets(payloadMulti, folio, fechaISO)

    expect(filas.length).toBe(2)

    // Fila 0: Contiene datos consolidados de cabecera
    expect(filas[0].folio).toBe('IBCC-2026-1001')
    expect(filas[0].fecha).toBe('2026-10-23 06:00:00') // 12:00 UTC = 06:00 en Mérida
    expect(filas[0].nombre_miembro).toBe('Carlos Mendoza')
    expect(filas[0].metodo_pago).toBe('Efectivo')
    expect(filas[0].total_pedido).toBe(610)
    expect(filas[0].total_piezas).toBe(2)
    expect(filas[0].talla).toBe('M')
    expect(filas[0].subtotal).toBe(290)

    // Fila 1: Prendas secundarias no repiten datos de cabecera para no duplicar sumatorias
    expect(filas[1].folio).toBe('')
    expect(filas[1].nombre_miembro).toBe('')
    expect(filas[1].metodo_pago).toBe('')
    expect(filas[1].total_pedido).toBe('')
    expect(filas[1].total_piezas).toBe('')
    expect(filas[1].talla).toBe('2XL')
    expect(filas[1].subtotal).toBe(320)
  })

  it('el handler serverless responde 405 si el método no es POST', async () => {
    let statusCode = 0
    let jsonResult = null
    const req = { method: 'GET' }
    const res = {
      setHeader: () => {},
      status: (code) => {
        statusCode = code
        return {
          json: (data) => {
            jsonResult = data
          }
        }
      }
    }

    await handler(req, res)
    expect(statusCode).toBe(405)
    expect(jsonResult.status).toBe('error')
  })

  it('el handler procesa un pedido válido en modo simulación y devuelve el folio', async () => {
    let statusCode = 0
    let jsonResult = null
    const req = {
      method: 'POST',
      body: payloadBaseValido
    }
    const res = {
      setHeader: () => {},
      status: (code) => {
        statusCode = code
        return {
          json: (data) => {
            jsonResult = data
          }
        }
      }
    }

    await handler(req, res)
    expect(statusCode).toBe(200)
    expect(jsonResult.status).toBe('success')
    expect(jsonResult.data.folio).toMatch(/^IBCC-\d{4}-[2-9A-HJKMNP-Z]{6}$/)
    expect(jsonResult.data.totalPagar).toBe(290)

    // Prueba de idempotencia: el mismo envío no debe duplicar, responde con bandera idempotent
    await handler(req, res)
    expect(statusCode).toBe(200)
    expect(jsonResult.idempotent).toBe(true)
    expect(jsonResult.data.folio).toBeDefined()
  }, 15000)

  it('ejecutarConReintentos reintenta automáticamente ante errores 429/cuota y se recupera con éxito', async () => {
    let llamados = 0
    const operacion = async () => {
      llamados++
      if (llamados < 3) {
        const err = new Error('Quota exceeded for quota metric')
        err.status = 429
        throw err
      }
      return 'EXITO_TRAS_REINTENTO'
    }

    const resultado = await ejecutarConReintentos(operacion, 3, 10)
    expect(resultado).toBe('EXITO_TRAS_REINTENTO')
    expect(llamados).toBe(3)
  })

  it('ejecutarConReintentos propaga el error si supera el límite máximo de reintentos', async () => {
    let llamados = 0
    const operacionFallida = async () => {
      llamados++
      const err = new Error('Rate limit 429 persistente')
      err.status = 429
      throw err
    }

    await expect(ejecutarConReintentos(operacionFallida, 2, 10)).rejects.toThrowError(
      /Rate limit 429 persistente/
    )
    expect(llamados).toBe(2)
  })
})

// Redes de seguridad halladas con Stryker (docs/AUDITORIA.md): si alguien borra o altera
// estas validaciones, estas pruebas fallan.
describe('Blindaje de totales, idempotencia y reintentos', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  // M x1 ($290) + 2XL x2 ($640) = 3 piezas, $930
  const pedidoDosPrendas = (cambios = {}) => {
    const prenda = {
      ministerioId: 'ninos',
      ministerioNombre: 'Ministerio de Niños',
      marca: 'PREZENZA',
      colorId: 'verde_limon',
      colorNombre: 'Verde Limón',
      corte: 'Caballero'
    }
    return {
      idempotencyKey: `clave-${crypto.randomUUID()}`,
      cliente: { nombre: 'Prueba Blindaje', telefono: '9990000000', metodoPago: 'Efectivo' },
      prendas: [
        { ...prenda, talla: 'M', cantidad: 1, precioUnitario: 290, subtotal: 290 },
        { ...prenda, talla: '2XL', cantidad: 2, precioUnitario: 320, subtotal: 640 }
      ],
      totalPiezas: 3,
      totalPagar: 930,
      ...cambios
    }
  }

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

  it('acepta los totales exactos (n)', () => {
    const resultado = validarYCalcularPedido(pedidoDosPrendas())
    expect(resultado.totalPagarCalculado).toBe(930)
    expect(resultado.totalPiezasCalculado).toBe(3)
  })

  it.each([929, 931])('rechaza un total a pagar de $%i (n±1)', (totalPagar) => {
    expect(() => validarYCalcularPedido(pedidoDosPrendas({ totalPagar }))).toThrowError(
      /Discrepancia en total a pagar/
    )
  })

  it.each([2, 4])('rechaza un total de %i piezas (n±1)', (totalPiezas) => {
    expect(() => validarYCalcularPedido(pedidoDosPrendas({ totalPiezas }))).toThrowError(
      /Discrepancia en total de piezas/
    )
  })

  it.each([639, 641])('rechaza un subtotal de $%i en la segunda prenda (n±1)', (subtotal) => {
    const pedido = pedidoDosPrendas()
    pedido.prendas[1].subtotal = subtotal
    pedido.totalPagar = 290 + subtotal
    expect(() => validarYCalcularPedido(pedido)).toThrowError(/Prenda #2: Subtotal incorrecto/)
  })

  it('rechaza Ujieres con corte Dama sin importar mayúsculas del corte', () => {
    const pedido = pedidoDosPrendas()
    pedido.prendas = [{ ...pedido.prendas[0], ministerioId: 'ujieres', corte: 'dama' }]
    pedido.totalPiezas = 1
    pedido.totalPagar = 290
    expect(() => validarYCalcularPedido(pedido)).toThrowError(/Ujieres solo cuenta con corte Caballero/)
  })

  it('acepta Ujieres con corte Caballero', () => {
    const pedido = pedidoDosPrendas()
    pedido.prendas = [{ ...pedido.prendas[0], ministerioId: 'ujieres', colorId: 'verde_botella', corte: 'Caballero' }]
    pedido.totalPiezas = 1
    pedido.totalPagar = 290
    expect(validarYCalcularPedido(pedido).totalPagarCalculado).toBe(290)
  })

  it('rechaza un ministerio que no existe en el catálogo', () => {
    const pedido = pedidoDosPrendas()
    pedido.prendas[0].ministerioId = 'inventado'
    expect(() => validarYCalcularPedido(pedido)).toThrowError(/ministerio "inventado" no existe/)
  })

  it('rechaza un color que no pertenece al ministerio', () => {
    const pedido = pedidoDosPrendas()
    pedido.prendas[0].colorId = 'negro' // existe, pero es de Media
    expect(() => validarYCalcularPedido(pedido)).toThrowError(/color "negro" no existe para Ministerio de Niños/)
  })

  it('guarda los nombres oficiales del catálogo, no los que manda el navegador', () => {
    const pedido = pedidoDosPrendas()
    pedido.prendas[0].ministerioNombre = '=HYPERLINK("http://malo")'
    pedido.prendas[0].colorNombre = 'Rosa fosforescente'
    const [prenda] = validarYCalcularPedido(pedido).datosNormalizados.prendas
    expect(prenda.ministerioNombre).toBe('Ministerio de Niños')
    expect(prenda.colorNombre).toBe('Verde Limón')
  })

  it.each([
    ['nombre', 149, true], ['nombre', 150, true], ['nombre', 151, false],
    ['notas', 249, true], ['notas', 250, true], ['notas', 251, false]
  ])('%s de %i caracteres: aceptado = %s', (campo, largo, aceptado) => {
    const pedido = pedidoDosPrendas()
    pedido.cliente[campo] = 'a'.repeat(largo)
    const validar = () => validarYCalcularPedido(pedido)
    if (aceptado) expect(validar).not.toThrow()
    else expect(validar).toThrowError(new RegExp(`cliente.${campo}: .*exceder`))
  })

  it.each([[49, true], [50, true], [51, false]])('%i piezas en un renglón: aceptado = %s', (cantidad, aceptado) => {
    const pedido = pedidoDosPrendas()
    pedido.prendas = [{ ...pedido.prendas[0], cantidad, subtotal: cantidad * 290 }]
    pedido.totalPiezas = cantidad
    pedido.totalPagar = cantidad * 290
    const validar = () => validarYCalcularPedido(pedido)
    if (aceptado) expect(validar).not.toThrow()
    else expect(validar).toThrowError(/Máximo 50 prendas por renglón/)
  })

  it.each([[29, true], [30, true], [31, false]])('%i renglones en un pedido: aceptado = %s', (renglones, aceptado) => {
    const pedido = pedidoDosPrendas()
    pedido.prendas = Array.from({ length: renglones }, () => ({ ...pedido.prendas[0] }))
    pedido.totalPiezas = renglones
    pedido.totalPagar = renglones * 290
    const validar = () => validarYCalcularPedido(pedido)
    if (aceptado) expect(validar).not.toThrow()
    else expect(validar).toThrowError(/Máximo 30 renglones por pedido/)
  })

  it('explica en español un corte o método de pago inválido', () => {
    const pedido = pedidoDosPrendas()
    pedido.prendas[0].corte = 'Unisex'
    pedido.cliente.metodoPago = 'Bitcoin'
    const validar = () => validarYCalcularPedido(pedido)
    expect(validar).toThrowError(/prendas\.0\.corte: El corte debe ser Caballero o Dama/)
    expect(validar).toThrowError(/cliente\.metodoPago: El método de pago debe ser Efectivo o Transferencia/)
  })

  it.each([
    ['vacío', undefined],
    ['texto', 'pedido'],
    ['número', 42]
  ])('responde 400 si el cuerpo es %s', async (_nombre, body) => {
    const respuesta = await llamarHandler(body)
    expect(respuesta.statusCode).toBe(400)
    expect(respuesta.json.message).toMatch(/vacío o inválido/)
  })

  it('un reenvío con la misma clave devuelve el mismo folio sin crear otro pedido', async () => {
    const pedido = pedidoDosPrendas()
    const primero = await llamarHandler(pedido)
    const segundo = await llamarHandler(pedido)
    expect(primero.json.idempotent).toBeUndefined()
    expect(segundo.json.idempotent).toBe(true)
    expect(segundo.json.data.folio).toBe(primero.json.data.folio)
  })

  it('dos clics simultáneos con la misma clave producen un solo folio', async () => {
    const pedido = pedidoDosPrendas()
    const [a, b] = await Promise.all([llamarHandler(pedido), llamarHandler(pedido)])
    expect(a.statusCode).toBe(200)
    expect(b.statusCode).toBe(200)
    expect(b.json.data.folio).toBe(a.json.data.folio)
    expect([a.json.idempotent, b.json.idempotent]).toContain(true)
  })

  it('un pedido rechazado libera su clave para que el corregido sí se registre', async () => {
    const corregido = pedidoDosPrendas()
    const rechazado = { ...corregido, totalPagar: 931 }
    expect((await llamarHandler(rechazado)).statusCode).toBe(400)
    const reintento = await llamarHandler(corregido)
    expect(reintento.statusCode).toBe(200)
    expect(reintento.json.idempotent).toBeUndefined()
  })

  it.each([
    ['de 101 caracteres', 'k'.repeat(101)],
    ['que no es texto', { malicioso: true }]
  ])('una clave %s se rechaza sin entrar a la caché', async (_caso, idempotencyKey) => {
    const pedido = pedidoDosPrendas({ idempotencyKey })
    const primero = await llamarHandler(pedido)
    const segundo = await llamarHandler(pedido)
    expect(primero.statusCode).toBe(400)
    expect(segundo.statusCode).toBe(400)
    expect(segundo.json.idempotent).toBeUndefined()
  })

  it('la caché guarda como máximo 5 000 claves y descarta la más antigua', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const pedidos = Array.from({ length: 5001 }, () => pedidoDosPrendas())
    for (const pedido of pedidos) await llamarHandler(pedido)
    // Primero la que sigue (consultar no agrega claves); reenviar la más antigua sí agrega una
    expect((await llamarHandler(pedidos[1])).json.idempotent).toBe(true)
    expect((await llamarHandler(pedidos[0])).json.idempotent).toBeUndefined() // la más antigua salió
  })

  it('la clave se conserva hasta las 24 h exactas y se libera 1 ms después', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const inicio = new Date('2026-10-29T12:00:00Z').getTime()
    const dia = 24 * 60 * 60 * 1000
    const pedido = pedidoDosPrendas()

    vi.setSystemTime(inicio)
    const original = await llamarHandler(pedido)

    vi.setSystemTime(inicio + dia)
    await llamarHandler(pedidoDosPrendas()) // otro pedido dispara la limpieza
    expect((await llamarHandler(pedido)).json.data.folio).toBe(original.json.data.folio)

    vi.setSystemTime(inicio + dia + 1)
    await llamarHandler(pedidoDosPrendas())
    expect((await llamarHandler(pedido)).json.idempotent).toBeUndefined()
  })

  it.each([
    ['estado 500', { status: 500 }],
    ['estado 502', { status: 502 }],
    ['estado 503', { status: 503 }],
    ['estado 504', { status: 504 }],
    ['estado en response', { response: { status: 429 } }],
    ['mensaje Quota', { message: 'Quota exceeded' }],
    ['mensaje de recurso agotado', { message: 'Resource has been exhausted' }],
    ['ECONNRESET', { message: 'socket ECONNRESET' }],
    ['ETIMEDOUT', { message: 'connect ETIMEDOUT' }]
  ])('reintenta un error recuperable (%s)', async (_nombre, datosError) => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    let llamados = 0
    const resultado = await ejecutarConReintentos(async () => {
      llamados++
      if (llamados === 1) throw Object.assign(new Error(datosError.message || 'falla'), datosError)
      return 'ok'
    }, 3, 0)
    expect(resultado).toBe('ok')
    expect(llamados).toBe(2)
  })

  it('no reintenta un error que no es recuperable', async () => {
    let llamados = 0
    const operacion = async () => {
      llamados++
      throw Object.assign(new Error('Solicitud inválida'), { status: 400 })
    }
    await expect(ejecutarConReintentos(operacion, 3, 0)).rejects.toThrowError(/Solicitud inválida/)
    expect(llamados).toBe(1)
  })
})
