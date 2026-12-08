import { GoogleSpreadsheet } from 'google-spreadsheet'
import { JWT } from 'google-auth-library'
import { z } from 'zod'
import { randomInt } from 'node:crypto'
import {
  IGLESIAS,
  MINISTERIOS,
  LIMITES,
  MARCAS_VALIDAS,
  calcularPrecioUnitario,
  datosPrenda
} from '../src/data/ministerios.js'

const IGLESIAS_VALIDAS = IGLESIAS.map((i) => i.id)

// 1. Esquema Zod de validación estricta para prendas individuales.
// Nombres de ministerio y color llegan del navegador pero el servidor los reemplaza por los del catálogo.
export const ItemPrendaSchema = z.object({
  ministerioId: z.string().min(1, 'El ministerio es obligatorio').max(40),
  ministerioNombre: z.string().max(80).optional(),
  marca: z.enum(MARCAS_VALIDAS, { error: `La marca debe ser ${MARCAS_VALIDAS.join(' o ')}` }),
  colorId: z.string().min(1, 'El color es obligatorio').max(40),
  colorNombre: z.string().max(80).optional(),
  corte: z.enum(['Caballero', 'Dama', 'caballero', 'dama'], { error: 'El corte debe ser Caballero o Dama' }),
  talla: z.string().min(1, 'La talla es obligatoria').max(5),
  cantidad: z
    .number()
    .int('La cantidad debe ser entera')
    .min(1, 'La cantidad mínima es 1')
    .max(LIMITES.cantidadPorRenglon, `Máximo ${LIMITES.cantidadPorRenglon} prendas por renglón`),
  precioUnitario: z.number().positive('El precio unitario debe ser positivo'),
  subtotal: z.number().positive('El subtotal debe ser positivo')
})

// 2. Esquema Zod para el payload completo del pedido
export const PedidoPayloadSchema = z.object({
  idempotencyKey: z.string().min(10, 'La clave de idempotencia es obligatoria').max(100),
  iglesiaId: z.enum(IGLESIAS_VALIDAS, { error: 'La iglesia seleccionada no es válida' }).optional().default('ibcc'),
  cliente: z.object({
    nombre: z
      .string()
      .trim()
      .min(3, 'El nombre debe tener al menos 3 caracteres')
      .max(LIMITES.nombre, `El nombre no puede exceder ${LIMITES.nombre} caracteres`),
    telefono: z.string().trim().regex(/^\d{10}$/, 'El teléfono debe contener exactamente 10 dígitos numéricos'),
    metodoPago: z.enum(['Efectivo', 'Transferencia'], { error: 'El método de pago debe ser Efectivo o Transferencia' }),
    notas: z
      .string()
      .max(LIMITES.notas, `Las notas no pueden exceder ${LIMITES.notas} caracteres`)
      .optional()
      .default('')
  }),
  prendas: z
    .array(ItemPrendaSchema)
    .min(1, 'El pedido debe contener al menos una prenda')
    .max(LIMITES.renglones, `Máximo ${LIMITES.renglones} renglones por pedido`),
  totalPiezas: z.number().int().positive('El total de piezas debe ser un entero positivo'),
  totalPagar: z.number().positive('El total a pagar debe ser positivo')
})

const ETIQUETA_CORTE = { caballero: 'Caballero', dama: 'Dama' }

/**
 * Valida una prenda contra el catálogo (ministerio, corte, color, talla) y su precio.
 * Devuelve la prenda con los nombres oficiales del catálogo y su subtotal verificado.
 */
function validarPrenda(item, index, iglesiaId) {
  const prenda = `Prenda #${index + 1}`
  const ministerio = MINISTERIOS.find((m) => m.id === item.ministerioId)
  if (!ministerio) {
    throw new Error(`${prenda}: El ministerio "${item.ministerioId}" no existe en el catálogo.`)
  }
  if (ministerio.iglesiaId !== iglesiaId) {
    throw new Error(`${prenda}: El ${ministerio.nombre} no pertenece a la iglesia seleccionada.`)
  }

  const corte = item.corte.toLowerCase()
  if (!ministerio.cortes.includes(corte)) {
    const cortes = ministerio.cortes.map((c) => ETIQUETA_CORTE[c]).join(' y ')
    throw new Error(`${prenda}: El ${ministerio.nombre} solo cuenta con corte ${cortes}.`)
  }

  const color = ministerio.colores.find((c) => c.id === item.colorId && c.cortes.includes(corte))
  if (!color) {
    throw new Error(`${prenda}: El color "${item.colorId}" no existe para ${ministerio.nombre} en corte ${ETIQUETA_CORTE[corte]}.`)
  }

  const datos = datosPrenda(ministerio, color)
  if (item.marca !== datos.marca) {
    throw new Error(`${prenda}: La marca "${item.marca}" no corresponde a ${color.nombre} (esperada ${datos.marca}).`)
  }

  if (!datos.tallas[corte].includes(item.talla)) {
    throw new Error(
      `${prenda} (${item.marca} ${item.corte}): La talla "${item.talla}" no está permitida para este corte.`
    )
  }

  // Regla de Server-Side Price Integrity
  const precioUnitarioEsperado = calcularPrecioUnitario(item.talla, datos.precioBase)
  if (item.precioUnitario !== precioUnitarioEsperado) {
    throw new Error(
      `${prenda} (${item.talla}): Precio unitario manipulado. Esperado $${precioUnitarioEsperado}, recibido $${item.precioUnitario}.`
    )
  }

  const subtotalEsperado = item.cantidad * precioUnitarioEsperado
  if (item.subtotal !== subtotalEsperado) {
    throw new Error(
      `${prenda}: Subtotal incorrecto. Esperado $${subtotalEsperado}, recibido $${item.subtotal}.`
    )
  }

  return { ...item, ministerioNombre: ministerio.nombre, colorNombre: color.nombre }
}

/**
 * Valida la integridad matemática de los precios, tallas y subtotales en el servidor.
 * Protege contra manipulación del DOM o payloads adulterados.
 */
export function validarYCalcularPedido(payload) {
  // Validación de estructura con Zod
  const parseResult = PedidoPayloadSchema.safeParse(payload)
  if (!parseResult.success) {
    const errorMessages = parseResult.error.issues.map(
      (err) => `${err.path.join('.')}: ${err.message}`
    )
    throw new Error(`Datos inválidos: ${errorMessages.join(' | ')}`)
  }

  const datos = parseResult.data
  const iglesia = IGLESIAS.find((i) => i.id === datos.iglesiaId)
  const prendas = datos.prendas.map((item, index) => validarPrenda(item, index, datos.iglesiaId))
  const totalPiezasCalculado = prendas.reduce((acc, p) => acc + p.cantidad, 0)
  const totalPagarCalculado = prendas.reduce((acc, p) => acc + p.subtotal, 0)

  if (datos.totalPiezas !== totalPiezasCalculado) {
    throw new Error(
      `Discrepancia en total de piezas: Enviado ${datos.totalPiezas}, calculado ${totalPiezasCalculado}.`
    )
  }

  if (datos.totalPagar !== totalPagarCalculado) {
    throw new Error(
      `Discrepancia en total a pagar: Enviado $${datos.totalPagar}, calculado $${totalPagarCalculado}.`
    )
  }

  return {
    valido: true,
    datosNormalizados: { ...datos, iglesiaNombre: iglesia.nombre, prendas },
    totalPiezasCalculado,
    totalPagarCalculado
  }
}

// Fechas en hora de Mérida (UTC−6, sin horario de verano): «2026-10-29 17:38:05», como la lee tesorería
const formatoMerida = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Merida', dateStyle: 'short', timeStyle: 'medium' })
export const fechaEnMerida = (fecha) => formatoMerida.format(fecha)

// Sin 0/O ni 1/I/L: no se confunden al leerlos o dictarlos. 31^6 ≈ 887 millones de combinaciones
const ALFABETO_FOLIO = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'

/**
 * Folio oficial IBCC-AAAA-XXXXXX: el año es el de Mérida y los 6 caracteres salen al azar.
 * Con 210 pedidos, la probabilidad de repetir un folio es de 1 en unos 40 000.
 */
export function generarFolioOficial(fecha = new Date()) {
  const codigo = Array.from({ length: 6 }, () => ALFABETO_FOLIO[randomInt(ALFABETO_FOLIO.length)]).join('')
  return `IBCC-${fechaEnMerida(fecha).slice(0, 4)}-${codigo}`
}

/**
 * Genera un código SKU ofuscado determinista y no intuitivo para cada prenda.
 * Formato: IB-XXXX-YY (ej. IB-7K9M-24).
 * No revela el ministerio, color ni talla a simple vista al leerlo.
 */
export function generarCodigoPrenda({ ministerioId, colorId, corte, talla }) {
  // La sal «IBCC2026» queda fija a propósito: cambiarla cambiaría el código de los pedidos ya guardados
  const str = `${ministerioId}:${colorId}:${corte.toLowerCase()}:${talla}:IBCC2026`
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  const unsigned = (h >>> 0)
  const base36 = unsigned.toString(36).toUpperCase().padStart(6, '0')
  const bloque1 = base36.slice(-4)
  const checksum = String(10 + (unsigned % 90))
  return `IB-${bloque1}-${checksum}`
}

export const ENCABEZADOS_HOJA_PEDIDOS = [
  'fecha',
  'folio',
  'idempotencia',
  'codigo_prenda',
  'nombre_miembro',
  'telefono',
  'ministerio',
  'marca',
  'color',
  'corte',
  'talla',
  'cantidad',
  'precio_unitario',
  'subtotal',
  'total_pedido',
  'total_piezas',
  'estatus_pago',
  'metodo_pago',
  'notas',
  'iglesia'
]

// Excel ejecuta como fórmula lo que empieza con = + - @ (o tab/retorno) al abrir un CSV exportado: el apóstrofo lo evita
export const neutralizarFormula = (texto) => (/^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto)

/**
 * Mapea las prendas del pedido a filas de Google Sheets:
 * - Renglón 0: Información completa de cabecera (tesorería) + primera prenda (taller).
 * - Renglones 1+: Prendas subsiguientes con datos de cabecera en blanco para no duplicar sumas.
 */
export function filasParaGoogleSheets(datos, folio, fechaISO) {
  return datos.prendas.map((item, index) => {
    const codigoPrenda = generarCodigoPrenda(item)
    const filaPrenda = {
      codigo_prenda: codigoPrenda,
      ministerio: item.ministerioNombre,
      marca: item.marca,
      color: item.colorNombre,
      corte: item.corte.toLowerCase() === 'dama' ? 'Dama' : 'Caballero',
      talla: item.talla,
      cantidad: item.cantidad,
      precio_unitario: item.precioUnitario,
      subtotal: item.subtotal
    }

    if (index === 0) {
      return {
        fecha: fechaEnMerida(new Date(fechaISO)),
        folio: folio,
        idempotencia: datos.idempotencyKey,
        ...filaPrenda,
        nombre_miembro: neutralizarFormula(datos.cliente.nombre),
        telefono: datos.cliente.telefono,
        total_pedido: datos.totalPagar,
        total_piezas: datos.totalPiezas,
        estatus_pago: 'Pendiente',
        metodo_pago: datos.cliente.metodoPago,
        notas: neutralizarFormula(datos.cliente.notas || ''),
        iglesia: datos.iglesiaNombre || IGLESIAS[0].nombre
      }
    }

    return {
      fecha: '',
      folio: '',
      idempotencia: '',
      ...filaPrenda,
      nombre_miembro: '',
      telefono: '',
      total_pedido: '',
      total_piezas: '',
      estatus_pago: '',
      metodo_pago: '',
      notas: '',
      iglesia: ''
    }
  })
}

// Cache en memoria para claves de idempotencia (protege contra doble clic y ráfagas)
const idempotencyCache = new Map()
const MAX_CLAVES_EN_CACHE = 5000 // ~24 veces los 210 miembros: alcanza para un día de pedidos

// Limpiar cache periódicamente para prevenir memory leaks
function limpiarIdempotencyCache() {
  const limite = Date.now() - 24 * 60 * 60 * 1000
  for (const [key, val] of idempotencyCache.entries()) {
    if (val.timestamp < limite) {
      idempotencyCache.delete(key)
    }
  }
}

// ── BLINDAJE DE RESILIENCIA Y REINTENTOS CON EXPONENTIAL BACKOFF ──
let cachedHoja = null
let cachedDoc = null
let lastLoadedTime = 0
const CACHE_TTL_MS = 5 * 60 * 1000 // Cache de 5 minutos para evitar doc.loadInfo() innecesario
let writeQueue = Promise.resolve()

const ESTADOS_RECUPERABLES = [429, 500, 502, 503, 504]
const MENSAJES_RECUPERABLES = ['429', 'Quota', 'Resource has been exhausted', 'ECONNRESET', 'ETIMEDOUT']

// Google (ky) y Node reportan el código en lugares distintos
const estadoDe = (err) => err.status || err.response?.status || err.code

const ESPERA_MAXIMA_EN_COLA_MS = 5000

// Un 5xx o un corte de red pueden llegar después de que Google guardó; un 429 o error de cuota, no
const esFalloDudoso = (err) => esErrorRecuperable(err) && !esErrorDeCuota(err)

// Un 429 o un error de cuota significa que Google rechazó la escritura: no hace falta revisar
function esErrorDeCuota(err) {
  const mensaje = err.message || ''
  return estadoDe(err) === 429 || ['429', 'Quota', 'Resource has been exhausted'].some((m) => mensaje.includes(m))
}

// El pedido que ya está en la hoja con esta clave (su folio), o null
async function pedidoGuardado(hoja, clave) {
  const filas = await hoja.getRows()
  const fila = filas.find((f) => f.get('idempotencia') === clave)
  return fila ? { folio: fila.get('folio') } : null
}

function esErrorRecuperable(err) {
  const mensaje = err.message || ''
  return ESTADOS_RECUPERABLES.includes(estadoDe(err)) || MENSAJES_RECUPERABLES.some((m) => mensaje.includes(m))
}

export async function ejecutarConReintentos(operacion, maxIntentos = 3, baseDelayMs = 400) {
  let ultimoError
  for (let intento = 0; intento < maxIntentos; intento++) {
    try {
      return await operacion(ultimoError)
    } catch (err) {
      ultimoError = err
      if (!esErrorRecuperable(err) || intento === maxIntentos - 1) {
        throw err
      }

      // Jitter aleatorio para evitar colisiones sincronizadas
      const jitter = Math.floor(Math.random() * 250)
      const delay = baseDelayMs * Math.pow(2, intento) + jitter
      console.warn(
        `[BLINDAJE GOOGLE SHEETS] Reintento ${intento + 1}/${maxIntentos} por cuota o latencia (${err.message}). Esperando ${delay}ms...`
      )
      await new Promise((resolve) => setTimeout(resolve, delay))
    }
  }
  throw ultimoError
}

async function obtenerHojaCalculo() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL
  // Vercel y .env.local pueden entregar la llave entre comillas y con "\n" literales
  const privateKey = (process.env.GOOGLE_PRIVATE_KEY || '')
    .replace(/^(["'])([\s\S]*)\1$/, '$2')
    .replace(/\\n/g, '\n')
  const sheetId = process.env.GOOGLE_SHEET_ID

  if (!email || !privateKey || !sheetId) {
    return null // Retorna null para operar en modo desarrollo/simulación
  }

  // Reutilizar instancia en memoria si está dentro del TTL
  const now = Date.now()
  if (cachedHoja && now - lastLoadedTime < CACHE_TTL_MS) {
    return cachedHoja
  }

  return ejecutarConReintentos(async () => {
    const auth = new JWT({
      email,
      key: privateKey,
      scopes: ['https://www.googleapis.com/auth/spreadsheets']
    })

    const doc = new GoogleSpreadsheet(sheetId, auth)
    await doc.loadInfo()

    const tab = process.env.GOOGLE_SHEET_TAB || 'Pedidos'
    const hoja = doc.sheetsByTitle[tab]
    if (!hoja) {
      throw new Error(`La pestaña "${tab}" no existe en la hoja de cálculo.`)
    }

    await hoja.loadHeaderRow()
    const headers = hoja.headerValues || []
    const faltantes = ENCABEZADOS_HOJA_PEDIDOS.filter((h) => !headers.includes(h))
    if (faltantes.length > 0) {
      await hoja.setHeaderRow([...headers, ...faltantes])
    }

    cachedHoja = hoja
    cachedDoc = doc
    lastLoadedTime = Date.now()
    return hoja
  })
}

// Cola secuencial de escritura para prevenir colisiones simultáneas en Google Sheets
function encolarEscritura(hoja, filas) {
  const clave = filas[0].idempotencia
  const tarea = writeQueue.then(async () => {
    // Otra instancia de Vercel pudo guardarlo ya (su caché no es la de esta). Si no se puede comprobar,
    // no se escribe: es mejor que la persona reintente (504) a que el pedido quede duplicado
    const previo = await ejecutarConReintentos(() => pedidoGuardado(hoja, clave), 3, 250).catch((err) => {
      throw Object.assign(new Error(`No se pudo comprobar si el pedido ya estaba en la hoja (${err.message})`), { codigoHttp: 504 })
    })
    if (previo) return previo
    let escrituraDudosa = false
    try {
      return await ejecutarConReintentos(async () => {
        // Un corte de red o un 5xx pudo llegar después de que Google guardó: mientras no se compruebe, no se escribe otra vez
        // (aunque la comprobación misma falle: se reintenta la lectura, nunca se escribe a ciegas)
        const guardado = escrituraDudosa && (await pedidoGuardado(hoja, clave))
        if (guardado) return guardado
        try {
          // raw: guarda el texto tal cual; un nombre que empiece con "=" nunca se ejecuta como fórmula
          await hoja.addRows(filas, { raw: true })
        } catch (err) {
          escrituraDudosa = escrituraDudosa || esFalloDudoso(err)
          throw err
        }
        return null
      })
    } catch (err) {
      // También el último intento puede haber guardado antes de cortarse
      const guardado = esFalloDudoso(err) && (await pedidoGuardado(hoja, clave).catch(() => null))
      if (guardado) return guardado
      throw err
    }
  })
  // La cola sigue con el siguiente pedido aunque Google tarde con este: uno lento no detiene a todos
  writeQueue = Promise.race([tarea.catch(() => {}), new Promise((resolve) => setTimeout(resolve, ESPERA_MAXIMA_EN_COLA_MS))])
  return tarea
}

// Menor que el corte de 12 s del navegador: el servidor siempre alcanza a responder y dejar rastro
const PLAZO_GUARDADO_MS = 8000
const PLAZO_FALLIDOS_MS = 2000
const HOJA_FALLIDOS = 'Fallidos'

function conPlazo(promesa, ms, mensaje) {
  let temporizador
  const limite = new Promise((_, reject) => {
    temporizador = setTimeout(() => reject(Object.assign(new Error(mensaje), { codigoHttp: 504 })), ms)
  })
  return Promise.race([promesa, limite]).finally(() => clearTimeout(temporizador))
}

async function persistirFilas(filas, folio, payload) {
  const hoja = await obtenerHojaCalculo()
  if (hoja) return encolarEscritura(hoja, filas)
  if (process.env.VERCEL_ENV === 'production') {
    // Sin credenciales en producción nunca se finge un registro: el pedido se perdería
    throw Object.assign(new Error('Producción sin credenciales de Google Sheets.'), { codigoHttp: 503 })
  }
  console.warn(
    '[API PEDIDOS] Credenciales de Google Sheets no detectadas. Pedido registrado en modo simulación:',
    { folio, cliente: payload.cliente?.nombre, totalPagar: payload.totalPagar }
  )
}

// Copia del pedido fallido en la pestaña Fallidos para que tesorería lo recupere sin depender del log
async function registrarFallido(filas, motivo) {
  if (!cachedDoc) return
  try {
    await conPlazo(
      (async () => {
        const hoja =
          cachedDoc.sheetsByTitle[HOJA_FALLIDOS] ||
          (await cachedDoc.addSheet({ title: HOJA_FALLIDOS, headerValues: [...ENCABEZADOS_HOJA_PEDIDOS, 'motivo_fallo'] }))
        await hoja.addRows(filas.map((fila, i) => ({ ...fila, motivo_fallo: i === 0 ? motivo : '' })), { raw: true })
      })(),
      PLAZO_FALLIDOS_MS,
      'La pestaña Fallidos no respondió a tiempo'
    )
  } catch (err) {
    console.error('[FALLIDOS] No se pudo copiar el pedido a la pestaña Fallidos:', err.message)
  }
}

const MENSAJE_ERROR = {
  500: 'No fue posible registrar el pedido en el servidor. Por favor intenta nuevamente.',
  503: 'El sistema de pedidos no está disponible en este momento. Por favor avisa a tesorería.',
  504: 'El servidor tardó demasiado en guardar tu pedido y es posible que sí se haya registrado. Espera un minuto antes de intentarlo de nuevo.'
}

// Solo una clave de texto de largo razonable entra a la caché; lo demás lo rechaza Zod después
function claveDeIdempotencia(payload) {
  const clave = payload.idempotencyKey
  return typeof clave === 'string' && clave.length <= 100 ? clave : null
}

const SIGUE_EN_CURSO = Symbol('sigue en curso')

// Respuesta ya registrada, promesa en vuelo (null si la gemela falla) o null si hay que procesarla.
// Si la gemela sigue esperando a Google más allá del plazo, devuelve SIGUE_EN_CURSO: nunca se procesa dos veces.
function buscarRespuestaPrevia(clave) {
  const cached = clave && idempotencyCache.get(clave)
  if (!cached) return null
  if (cached.response) return cached.response
  return conPlazo(cached.promise, PLAZO_GUARDADO_MS, 'La gemela sigue en curso').catch((err) =>
    err.codigoHttp === 504 ? SIGUE_EN_CURSO : null
  )
}

// Ante un fallo deja rastro (log y pestaña Fallidos) y decide qué pasa con la clave
async function responderFallo(res, err, { idempotencyKey, enVuelo, guardado, respuestaFinal, filas, validacion }) {
  if (err.codigoHttp === 504) {
    // Google sigue trabajando: la clave queda en vuelo para que un reintento reciba el resultado real y no duplique
    guardado.then(
      () => guardarRespuesta(idempotencyKey, enVuelo, respuestaFinal),
      (errorFinal) => liberarClave(idempotencyKey, enVuelo, errorFinal)
    )
  } else {
    liberarClave(idempotencyKey, enVuelo, err)
  }
  // Solo mensaje y código: el error completo de Google incluye la cabecera Authorization
  console.error('Error al persistir pedido en Google Sheets:', { mensaje: err.message, estado: estadoDe(err) })
  // Respaldo: deja el pedido completo en el log y en la pestaña Fallidos para recuperarlo a mano
  const { folio, fecha } = respuestaFinal
  console.error('[PEDIDO NO GUARDADO - RECUPERAR]', JSON.stringify({ folio, fecha, pedido: validacion.datosNormalizados }))
  await registrarFallido(filas, err.codigoHttp === 504 ? `${err.message} (puede estar también en Pedidos)` : err.message)
  const codigoHttp = err.codigoHttp || 500
  return res.status(codigoHttp).json({ status: 'error', message: MENSAJE_ERROR[codigoHttp] })
}

// Registra una promesa en vuelo para neutralizar solicitudes idénticas que lleguen al mismo milisegundo
function registrarEnVuelo(clave) {
  const enVuelo = { resolver: () => {}, rechazar: () => {} }
  if (!clave) return enVuelo
  const promise = new Promise((resolve, reject) => {
    enVuelo.resolver = resolve
    enVuelo.rechazar = reject
  })
  promise.catch(() => {}) // evita unhandled rejection si nadie espera la promesa
  idempotencyCache.set(clave, { timestamp: Date.now(), promise, response: null })
  return enVuelo
}

function guardarRespuesta(clave, enVuelo, respuesta) {
  if (clave) {
    limpiarIdempotencyCache()
    idempotencyCache.set(clave, { timestamp: Date.now(), response: respuesta, promise: null })
    // El Map conserva el orden de inserción: se descarta la clave más antigua
    if (idempotencyCache.size > MAX_CLAVES_EN_CACHE) idempotencyCache.delete(idempotencyCache.keys().next().value)
  }
  enVuelo.resolver(respuesta)
}

function liberarClave(clave, enVuelo, error) {
  if (clave) idempotencyCache.delete(clave)
  enVuelo.rechazar(error)
}

// GET /api/pedidos?salud: confirma que la hoja responde sin escribir pedidos (lo usa la revisión diaria de GitHub)
async function revisarSalud(res) {
  try {
    const hoja = await obtenerHojaCalculo()
    if (!hoja) {
      const enProduccion = process.env.VERCEL_ENV === 'production'
      return res.status(enProduccion ? 503 : 200).json({ status: enProduccion ? 'error' : 'simulacion' })
    }
    // Lectura real del encabezado: la hoja en caché no prueba que Google siga respondiendo
    await conPlazo(hoja.loadHeaderRow(), PLAZO_GUARDADO_MS, 'Google Sheets no respondió a tiempo')
    return res.status(200).json({ status: 'ok' })
  } catch (err) {
    console.error('[SALUD] La hoja de pedidos no responde:', { mensaje: err.message, estado: estadoDe(err) })
    return res.status(503).json({ status: 'error' })
  }
}

function responderSinPost(req, res) {
  const esSalud = req.method === 'GET' && new URL(req.url || '/', 'http://local').searchParams.has('salud')
  if (esSalud) return revisarSalud(res)
  res.setHeader('Allow', 'POST')
  return res.status(405).json({
    status: 'error',
    message: 'Método no permitido. Solo se acepta POST.'
  })
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return responderSinPost(req, res)

  const payload = req.body

  if (!payload || typeof payload !== 'object') {
    return res.status(400).json({
      status: 'error',
      message: 'Cuerpo de la petición vacío o inválido.'
    })
  }

  // 1. Idempotencia: un reenvío o doble clic recibe la respuesta del primer intento
  const idempotencyKey = claveDeIdempotencia(payload)
  // Sin await si no hay clave previa: la promesa en vuelo debe registrarse antes de ceder el turno
  const previa = buscarRespuestaPrevia(idempotencyKey)
  const respuestaPrevia = previa && (await previa)
  if (respuestaPrevia === SIGUE_EN_CURSO) {
    return res.status(504).json({ status: 'error', message: MENSAJE_ERROR[504] })
  }
  if (respuestaPrevia) {
    return res.status(200).json({ status: 'success', idempotent: true, data: respuestaPrevia })
  }
  const enVuelo = registrarEnVuelo(idempotencyKey)

  // 2. Validación y Server-Side Price Integrity
  let validacion
  try {
    validacion = validarYCalcularPedido(payload)
  } catch (error) {
    liberarClave(idempotencyKey, enVuelo, error)
    return res.status(400).json({
      status: 'error',
      message: error.message
    })
  }

  const ahora = new Date()
  const fechaISO = ahora.toISOString()
  const folio = generarFolioOficial(ahora)
  const filas = filasParaGoogleSheets(validacion.datosNormalizados, folio, fechaISO)

  const respuestaFinal = {
    folio,
    fecha: fechaISO,
    iglesiaId: validacion.datosNormalizados.iglesiaId,
    iglesiaNombre: validacion.datosNormalizados.iglesiaNombre,
    totalPagar: validacion.totalPagarCalculado,
    totalPiezas: validacion.totalPiezasCalculado
  }

  // 3. Persistencia en Google Sheets (con fallback transparente en desarrollo)
  // Si otra instancia ya lo había guardado, este pedido conserva el folio que ya está en la hoja
  // shortcut: la fecha del comprobante es la de este reintento, no la de la hoja; el folio coincide, la hora difiere por segundos
  const guardado = persistirFilas(filas, folio, payload).then((previo) => {
    if (previo) respuestaFinal.folio = previo.folio
    return previo
  })
  guardado.catch(() => {}) // si se agota el plazo, su resultado lo atiende responderFallo
  try {
    const previo = await conPlazo(guardado, PLAZO_GUARDADO_MS, 'Google Sheets no respondió a tiempo')
    guardarRespuesta(idempotencyKey, enVuelo, respuestaFinal)
    return res.status(200).json({
      status: 'success',
      ...(previo && { idempotent: true }),
      data: respuestaFinal
    })
  } catch (err) {
    return responderFallo(res, err, { idempotencyKey, enVuelo, guardado, respuestaFinal, filas, validacion })
  }
}
