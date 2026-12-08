import React, { useState } from 'react'
import { instruccionesPago } from '../utils/instruccionesPago'
import { InstruccionesPago } from './InstruccionesPago'

const IGLESIA_POR_DEFECTO = {
  nombre: 'Iglesia Bautista Ciudad Caucel',
  siglas: 'IBCC',
  logo: '/logo_ibcc.webp'
}

export function PasoComprobante({
  iglesia,
  pedido,
  cliente,
  carrito,
  onNuevoPedido
}) {
  const [descargando, setDescargando] = useState(false)
  const [errorPdf, setErrorPdf] = useState(null)

  const iglesiaActiva = iglesia ?? IGLESIA_POR_DEFECTO
  const iglesiaNombre = pedido.iglesiaNombre ?? iglesiaActiva.nombre

  // Los totales son los que confirmó el servidor, no la suma del carrito en el navegador
  const { totalPiezas, totalPagar } = pedido
  const instrucciones = instruccionesPago({
    metodoPago: cliente.metodoPago,
    nombre: cliente.nombre,
    folio: pedido.folio,
    totalPagar
  })

  const handleDescargarPDF = async () => {
    try {
      setDescargando(true)
      setErrorPdf(null)
      // jsPDF pesa ~200 KB: se descarga solo al pedir el PDF, no en la primera carga de la página
      const { generarTicketPDF } = await import('../utils/generarTicketPDF')
      generarTicketPDF({
        iglesiaNombre,
        pedido,
        cliente,
        carrito,
        totalPagar,
        totalPiezas
      })
    } catch (err) {
      console.error('Error al generar PDF:', err)
      setErrorPdf(
        'No fue posible descargar el archivo PDF en este navegador. Puedes pulsar el botón "Imprimir" o guardar una captura de este comprobante.'
      )
    } finally {
      setDescargando(false)
    }
  }

  const handleImprimir = () => {
    window.print()
  }

  return (
    <div className="max-w-xl mx-auto space-y-6 animate-fade-in pb-16 font-sans">
      {/* Alerta de Éxito */}
      <div className="no-imprimir p-4 rounded-2xl bg-[#f2f5eb] border border-[#cbd9b0] text-[#49582b] flex items-start gap-3 shadow-sm">
        <div className="w-8 h-8 rounded-full bg-[#49582b] text-white flex items-center justify-center shrink-0 font-bold mt-0.5 text-sm">
          ✓
        </div>
        <div>
          <h2 className="font-display font-semibold text-base sm:text-lg">¡Pedido Registrado Exitosamente!</h2>
          <p className="text-xs text-[#5c554e] mt-0.5 font-sans">
            Descarga tu ticket o consérvalo para acudir al módulo de Tesorería.
          </p>
        </div>
      </div>

      {/* Tarjeta Oficial de Comprobante (Área de Impresión) */}
      <div className="area-impresion bg-white rounded-3xl border border-stone-200 shadow-md overflow-hidden">
        {/* Cabecera Verde Oficial */}
        <div className="bg-[#49582b] text-white p-5 sm:p-6 text-center space-y-1">
          <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-sm p-1.5 flex items-center justify-center mx-auto mb-2 border border-white/20 shadow-sm">
            <img
              src={iglesiaActiva.logo}
              alt={`Logo ${iglesiaActiva.siglas}`}
              className="w-full h-full object-contain"
            />
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight uppercase">
            {iglesiaNombre}
          </h1>
          <p className="eyebrow text-xs text-[#cbd9b0] font-semibold tracking-wider">
            Comprobante de Uniformes {new Date(pedido.fecha).getFullYear()}
          </p>
          <p className="text-[11px] text-white/80 font-sans">Mérida, Yucatán</p>
        </div>

        {/* Caja de Folio Minimalista */}
        <div className="p-5 border-b border-stone-100 bg-[#faf7f2] text-center space-y-1">
          <span className="eyebrow text-[10px] text-[#5c554e] block">
            Folio de Pedido
          </span>
          <div className="font-display text-2xl sm:text-3xl font-bold text-[#49582b] tracking-wider">
            {pedido.folio}
          </div>
          <span className="inline-block text-[10px] font-sans font-semibold text-[#49582b] bg-[#f2f5eb] px-3 py-0.5 rounded-full border border-[#cbd9b0]">
            Pendiente de Liquidación
          </span>
        </div>

        {/* Datos del Solicitante */}
        <div className="p-5 border-b border-stone-100 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-sans">
          <div className="space-y-1">
            <span className="eyebrow text-[9px] text-[#5c554e] block">
              Solicitante
            </span>
            <p className="font-bold text-[#24201c] text-sm">{cliente.nombre}</p>
            <p className="text-[#5c554e]">Iglesia: <strong className="text-[#24201c]">{iglesiaNombre}</strong></p>
            <p className="text-[#5c554e] font-mono">Tel: +52 {cliente.telefono}</p>
            <p className="text-[#5c554e]">Método de pago: <strong className="text-[#24201c]">{cliente.metodoPago}</strong></p>
            {cliente.notas && (
              <p className="text-[#5c554e] italic mt-1">Notas: "{cliente.notas}"</p>
            )}
          </div>

          <div className="space-y-1 sm:text-right">
            <span className="eyebrow text-[9px] text-[#5c554e] block">
              Fecha de Registro
            </span>
            <p className="font-semibold text-[#24201c]">
              {new Date(pedido.fecha).toLocaleDateString('es-MX', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
              })}
            </p>
            <p className="text-[#5c554e]">
              {new Date(pedido.fecha).toLocaleTimeString('es-MX', {
                hour: '2-digit',
                minute: '2-digit'
              })}
            </p>
          </div>
        </div>

        {/* Desglose de Prendas */}
        <div className="p-5 space-y-3 font-sans">
          <span className="eyebrow text-[9px] text-[#5c554e] block">
            Detalle de Prendas
          </span>

          <div className="divide-y divide-stone-100 border border-stone-200 rounded-2xl overflow-hidden text-xs">
            {carrito.map((item, idx) => (
              <div key={idx} className="p-3.5 flex items-center justify-between gap-3 bg-white">
                <div>
                  <h2 className="font-bold text-[#24201c] text-sm">
                    {item.cantidad}x {item.tipoPrenda || 'Polo'} {item.ministerioNombre}
                  </h2>
                  <p className="text-[#5c554e] text-xs">
                    Color {item.colorNombre} · {item.corte} · Talla <strong className="text-[#24201c]">{item.talla}</strong>
                  </p>
                </div>
                <div className="text-right">
                  <span className="font-bold text-[#24201c] text-sm">${item.subtotal} MXN</span>
                  <p className="text-[10px] text-[#5c554e]">(${item.precioUnitario} c/u)</p>
                </div>
              </div>
            ))}
          </div>

          {/* Total Editorial */}
          <div className="p-4 rounded-2xl bg-[#faf7f2] border border-stone-200 flex items-center justify-between">
            <div>
              <span className="text-xs text-[#5c554e] font-semibold">Total a Liquidar</span>
              <p className="text-[11px] text-[#5c554e]">{totalPiezas} {totalPiezas === 1 ? 'prenda' : 'prendas en total'}</p>
            </div>
            <div className="text-right">
              <span className="font-display text-2xl font-bold text-[#49582b]">${totalPagar}</span>
              <span className="font-sans text-xs font-bold text-[#5c554e]"> MXN</span>
            </div>
          </div>
        </div>

        {/* Cómo pagar: según el método elegido */}
        <InstruccionesPago instrucciones={instrucciones} />
      </div>

      {/* Mensaje de error al generar PDF si ocurre */}
      {errorPdf && (
        <div className="no-imprimir p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-sans">
          {errorPdf}
        </div>
      )}

      {/* Botones de Acción Pill */}
      <div className="no-imprimir flex flex-col sm:flex-row gap-3 pt-2">
        <button
          onClick={handleDescargarPDF}
          disabled={descargando}
          className="flex-1 py-3.5 px-6 rounded-full bg-[#49582b] hover:bg-[#35401f] text-white font-bold text-sm transition-all shadow-[0_6px_18px_-6px_rgba(73,88,43,0.45)] hover:translate-y-[-1px] flex items-center justify-center gap-2 active:scale-95 cursor-pointer"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          {descargando ? 'Generando PDF...' : 'Descargar Ticket'}
        </button>

        <button
          onClick={handleImprimir}
          className="py-3 px-6 rounded-full border border-stone-300 bg-white hover:bg-[#faf7f2] text-[#24201c] font-semibold text-sm transition-all flex items-center justify-center gap-2 active:scale-95 cursor-pointer"
        >
          Imprimir
        </button>

        <button
          onClick={onNuevoPedido}
          className="py-3 px-6 rounded-full border border-stone-300 bg-white hover:bg-[#faf7f2] text-[#5c554e] font-semibold text-sm transition-all text-center active:scale-95 cursor-pointer"
        >
          Otro pedido
        </button>
      </div>
    </div>
  )
}
