/**
 * Servicio cliente para envío y persistencia de pedidos transaccionales.
 * Conecta con la API Serverless /api/pedidos garantizando idempotencia,
 * resiliencia ante cortes de red y cálculo estricto de precios.
 */

const ENDPOINT = '/api/pedidos'

export function generarUUID() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

/**
 * Envía el pedido al backend serverless con control de idempotencia y timeout.
 */
function construirPayload({ iglesiaId, cliente, carrito, totalPagar, totalPiezas, idempotencyKey }) {
  return {
    idempotencyKey: idempotencyKey || generarUUID(),
    ...(iglesiaId && { iglesiaId }),
    cliente: {
      nombre: cliente.nombre.trim(),
      telefono: cliente.telefono.trim(),
      metodoPago: cliente.metodoPago,
      notas: (cliente.notas || '').trim()
    },
    prendas: carrito.map((item) => ({
      ministerioId: item.ministerioId,
      ministerioNombre: item.ministerioNombre,
      marca: item.marca,
      colorId: item.colorId,
      colorNombre: item.colorNombre,
      corte: item.corte.toLowerCase() === 'dama' ? 'Dama' : 'Caballero',
      talla: item.talla,
      cantidad: Number(item.cantidad),
      precioUnitario: Number(item.precioUnitario),
      subtotal: Number(item.subtotal)
    })),
    totalPiezas: Number(totalPiezas),
    totalPagar: Number(totalPagar)
  }
}

export async function enviarPedido(pedido) {
  const payload = construirPayload(pedido)

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 12000) // 12s timeout

  let respuesta
  try {
    respuesta = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    })
  } catch (err) {
    clearTimeout(timeoutId)
    const mensaje = err.name === 'AbortError'
      ? 'El servidor tardó demasiado en responder y es posible que tu pedido sí se haya registrado. Espera un minuto antes de intentarlo de nuevo y no recargues la página.'
      : 'No se pudo conectar con el servidor de pedidos IBCC. Verifica tu conexión a internet.'
    throw new Error(mensaje, { cause: err })
  }

  clearTimeout(timeoutId)
  return leerRespuesta(respuesta, pedido)
}

function respuestaSimuladaLocal({ iglesiaId = 'ibcc', iglesiaNombre = 'Iglesia Bautista Ciudad Caucel', totalPagar, totalPiezas }) {
  console.warn(
    '[IBCC DEV] Endpoint /api/pedidos no disponible en servidor Vite local. Generando folio en modo local/offline.'
  )
  const ahora = new Date()
  const randomCode = Math.floor(1000 + Math.random() * 9000)
  return {
    folio: `IBCC-${ahora.getFullYear()}-LOCAL${randomCode}`, // nunca se parece a un folio real
    fecha: ahora.toISOString(),
    iglesiaId,
    iglesiaNombre,
    totalPagar,
    totalPiezas,
    offline: true
  }
}

async function leerRespuesta(respuesta, pedido) {
  const contentType = respuesta.headers.get('content-type') || ''
  const sinApi = respuesta.status === 404 || !contentType.includes('application/json')
  if (sinApi && !import.meta.env.DEV) {
    // En producción una página de error de Vercel (404, 413, 5xx en HTML) nunca es un pedido registrado
    throw new Error('No fue posible registrar tu pedido. Por favor intenta nuevamente en unos minutos.')
  }

  // Solo en desarrollo (`vite` sin `vercel dev`), /api/pedidos responde 404 o HTML
  if (sinApi) return respuestaSimuladaLocal(pedido)

  let resultado
  try {
    resultado = await respuesta.json()
  } catch {
    throw new Error('Respuesta inesperada del servidor. Por favor intenta nuevamente.')
  }

  if (!respuesta.ok || resultado.status !== 'success') {
    throw new Error(
      resultado.message || 'No fue posible registrar tu pedido. Por favor intenta nuevamente.'
    )
  }

  return resultado.data
}
