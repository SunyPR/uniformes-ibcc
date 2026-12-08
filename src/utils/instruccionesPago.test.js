import { describe, it, expect } from 'vitest'
import { instruccionesPago, urlWhatsAppComprobante, urlWhatsAppSeguimiento } from './instruccionesPago'

const base = { nombre: 'Juan Pérez', folio: 'IBCC-2026-1234', totalPagar: 290 }
const paso = (r, id) => r.pasos.find((p) => p.id === id)

describe('Instrucciones de pago', () => {
  it('Efectivo: indica al responsable de Tesorería y no muestra pasos ni datos bancarios', () => {
    const r = instruccionesPago({ ...base, metodoPago: 'Efectivo' })
    expect(r.intro).toBe(
      'Para realizar pago en efectivo acércate al responsable de Tesorería o mándale un mensaje para darle seguimiento a través del 999 000 0000.'
    )
    expect(r.pasos).toEqual([])
    expect(r.recordatorio).toBe('No olvides descargar tu ticket')
    expect(r.accion.texto).toBe('Dar seguimiento a mi pedido')
    expect(r.accion.url).toBe(urlWhatsAppSeguimiento(base))
  })

  it('el mensaje de seguimiento saluda a la hermana e incluye folio y nombre', () => {
    const url = urlWhatsAppSeguimiento(base)
    expect(url.startsWith('https://wa.me/5219990000000?text=')).toBe(true)
    const texto = decodeURIComponent(url.split('text=')[1])
    expect(texto).toBe(
      'Hola hermana, me comunico con usted para darle seguimiento a mi pedido IBCC-2026-1234 (Juan Pérez).'
    )
  })

  it('Transferencia no muestra el botón de seguimiento', () => {
    const r = instruccionesPago({ ...base, metodoPago: 'Transferencia' })
    expect(r.accion).toBeUndefined()
    expect(r.recordatorio).toBeUndefined()
  })

  it('Transferencia: 3 pasos en orden transferir → guardar comprobante → enviar', () => {
    const r = instruccionesPago({ ...base, metodoPago: 'Transferencia' })
    expect(r.pasos.map((p) => p.id)).toEqual(['transferir', 'guardar', 'enviar'])
    expect(paso(r, 'guardar').texto).toBe('Guarda tu comprobante de transferencia.')
    expect(r.pasos.every((p) => !p.soloPantalla)).toBe(true)
  })

  it('Transferencia: incluye CLABE, beneficiario, institución y concepto con el nombre', () => {
    const r = instruccionesPago({ ...base, metodoPago: 'Transferencia' })
    const por = Object.fromEntries(paso(r, 'transferir').datos.map((d) => [d.etiqueta, d.valor]))
    expect(por.CLABE).toBe('000000000000000000')
    expect(por.Beneficiario).toBe('Nombre del beneficiario')
    expect(por['Institución']).toBe('Mercado Pago W')
    expect(por.Concepto).toBe('Juan Pérez')
  })

  it('el último paso pide ticket y comprobante al número y trae enlace de WhatsApp', () => {
    const r = instruccionesPago({ ...base, metodoPago: 'Transferencia' })
    const enviar = paso(r, 'enviar')
    expect(enviar.texto).toBe('Envíanos tu ticket y comprobante al +52 999 000 0000.')
    expect(enviar.whatsappUrl).toBe(urlWhatsAppComprobante(base))
  })

  it('el enlace de WhatsApp apunta al número y lleva folio y nombre codificados', () => {
    const url = urlWhatsAppComprobante(base)
    expect(url.startsWith('https://wa.me/5219990000000?text=')).toBe(true)
    const texto = decodeURIComponent(url.split('text=')[1])
    expect(texto).toContain('Juan Pérez')
    expect(texto).toContain('IBCC-2026-1234')
  })
})
