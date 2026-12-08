const DATOS_TRANSFERENCIA = {
  clabe: '000000000000000000',
  beneficiario: 'Nombre del beneficiario',
  institucion: 'Mercado Pago W'
}

const WHATSAPP_COMPROBANTES = {
  visible: '+52 999 000 0000',
  wa: '5219990000000'
}

const TEXTO_EFECTIVO =
  'Para realizar pago en efectivo acércate al responsable de Tesorería o mándale un mensaje para darle seguimiento a través del 999 000 0000.'

export function urlWhatsAppComprobante({ nombre, folio, totalPagar }) {
  const mensaje = `Hola, soy ${nombre}. Te envío mi ticket y comprobante de transferencia del pedido ${folio} por $${totalPagar} MXN.`
  return `https://wa.me/${WHATSAPP_COMPROBANTES.wa}?text=${encodeURIComponent(mensaje)}`
}

export function urlWhatsAppSeguimiento({ nombre, folio }) {
  const mensaje = `Hola hermana, me comunico con usted para darle seguimiento a mi pedido ${folio} (${nombre}).`
  return `https://wa.me/${WHATSAPP_COMPROBANTES.wa}?text=${encodeURIComponent(mensaje)}`
}

/**
 * Instrucciones de pago según el método elegido (igual para miembros y ministerios).
 * Misma fuente para la pantalla de comprobante y el PDF.
 * - `pasos`: lista numerada; `soloPantalla` marca pasos que no tienen sentido en el PDF.
 */
export function instruccionesPago({ metodoPago, nombre, folio, totalPagar }) {
  if (metodoPago === 'Transferencia') {
    return {
      metodo: 'Transferencia',
      titulo: 'Cómo pagar por transferencia',
      intro: null,
      pasos: [
        {
          id: 'transferir',
          texto: 'Haz tu transferencia con esta información:',
          datos: [
            { etiqueta: 'CLABE', valor: DATOS_TRANSFERENCIA.clabe, copiable: true },
            { etiqueta: 'Beneficiario', valor: DATOS_TRANSFERENCIA.beneficiario },
            { etiqueta: 'Institución', valor: DATOS_TRANSFERENCIA.institucion },
            { etiqueta: 'Concepto', valor: nombre }
          ]
        },
        {
          id: 'guardar',
          texto: 'Guarda tu comprobante de transferencia.'
        },
        {
          id: 'enviar',
          texto: `Envíanos tu ticket y comprobante al ${WHATSAPP_COMPROBANTES.visible}.`,
          // Solo en pantalla: en el PDF el ticket ya está descargado
          notaPantalla: 'Descarga tu ticket con el botón de abajo.',
          whatsappUrl: urlWhatsAppComprobante({ nombre, folio, totalPagar })
        }
      ]
    }
  }

  return {
    metodo: 'Efectivo',
    titulo: 'Cómo pagar en efectivo',
    intro: TEXTO_EFECTIVO,
    pasos: [],
    // Solo en pantalla: en el PDF el hermano ya descargó su ticket
    recordatorio: 'No olvides descargar tu ticket',
    accion: {
      texto: 'Dar seguimiento a mi pedido',
      url: urlWhatsAppSeguimiento({ nombre, folio })
    }
  }
}
