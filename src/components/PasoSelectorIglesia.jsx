import React, { useState } from 'react'
import { IGLESIAS } from '../data/ministerios'

export function PasoSelectorIglesia({ iglesiaSeleccionada, totalArticulos, onSeleccionarIglesia }) {
  const [iglesiaPendiente, setIglesiaPendiente] = useState(null)

  const handleElegir = (iglesia) => {
    const cambiaConCarrito =
      totalArticulos > 0 && iglesiaSeleccionada && iglesiaSeleccionada.id !== iglesia.id
    if (cambiaConCarrito) {
      setIglesiaPendiente(iglesia)
      return
    }
    onSeleccionarIglesia(iglesia, false)
  }

  const handleConfirmarCambio = () => {
    if (!iglesiaPendiente) return
    const destino = iglesiaPendiente
    setIglesiaPendiente(null)
    onSeleccionarIglesia(destino, true)
  }

  return (
    <div className="max-w-xl mx-auto space-y-7 animate-fade-in pt-4 sm:pt-8">
      <div className="text-center space-y-2.5">
        <span className="eyebrow inline-flex items-center px-3 py-1 rounded-full bg-[#f2f5eb] text-[#49582b] border border-[#cbd9b0]">
          Registro de Uniformes
        </span>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#49582b] tracking-tight">
          Selecciona la iglesia a la que asistes
        </h1>
        <p className="text-sm text-[#5c554e] font-sans">
          Elige tu congregación para ver el catálogo de uniformes disponible.
        </p>
      </div>

      <div className="flex flex-col gap-4">
        {IGLESIAS.map((iglesia) => {
          const isSelected = iglesiaSeleccionada?.id === iglesia.id
          return (
            <button
              key={iglesia.id}
              type="button"
              onClick={() => handleElegir(iglesia)}
              className={`w-full flex items-center justify-between p-5 sm:p-6 rounded-2xl border-2 transition-all duration-200 text-left shadow-[0_2px_8px_rgba(0,0,0,0.03)] hover:shadow-[0_10px_24px_-8px_rgba(73,88,43,0.18)] active:scale-[0.99] cursor-pointer group relative overflow-hidden ${
                isSelected
                  ? 'bg-white border-[#49582b] ring-2 ring-[#49582b]/25 ring-offset-1'
                  : 'bg-white/95 border-stone-200/90 hover:border-[#49582b]/60 hover:bg-[#f9fbf5]'
              }`}
            >
              <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-[#49582b] transition-all group-hover:w-2" />

              <div className="flex items-center gap-4 min-w-0 pl-1.5">
                <span className="w-14 h-14 rounded-xl bg-[#faf7f2] border border-stone-200/80 p-1.5 flex items-center justify-center shrink-0 shadow-sm transition-transform group-hover:scale-105">
                  <img
                    src={iglesia.logo}
                    alt={`Logo ${iglesia.nombre}`}
                    className="w-full h-full object-contain"
                  />
                </span>

                <div className="min-w-0 space-y-1">
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#24201c] tracking-tight leading-snug">
                    {iglesia.nombre}
                  </h2>
                  <p className="font-sans text-xs text-[#5c554e]">
                    {iglesia.descripcion}
                  </p>
                </div>
              </div>

              <span className="text-2xl font-bold text-[#49582b] opacity-60 group-hover:opacity-100 group-hover:translate-x-1 transition-all pl-2 shrink-0">
                ›
              </span>
            </button>
          )
        })}
      </div>

      {iglesiaPendiente && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-cambio-iglesia"
        >
          <div className="w-full max-w-md bg-white rounded-3xl border border-stone-200 shadow-2xl p-6 space-y-4">
            <div className="space-y-1.5">
              <h2 id="titulo-cambio-iglesia" className="font-display text-xl font-bold text-[#49582b]">
                ¿Cambiar de iglesia?
              </h2>
              <p className="text-sm text-[#5c554e] font-sans leading-relaxed">
                Tienes <strong>{totalArticulos} {totalArticulos === 1 ? 'prenda' : 'prendas'}</strong> en tu pedido de{' '}
                <strong>{iglesiaSeleccionada.nombre}</strong>. Si cambias a{' '}
                <strong>{iglesiaPendiente.nombre}</strong>, tu carrito actual se vaciará para evitar mezclar iglesias en un mismo pedido.
              </p>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIglesiaPendiente(null)}
                className="flex-1 py-2.5 px-4 rounded-full border border-stone-300 bg-white hover:bg-[#faf7f2] text-[#24201c] font-sans font-semibold text-sm transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarCambio}
                className="flex-1 py-2.5 px-4 rounded-full bg-[#49582b] hover:bg-[#35401f] text-white font-sans font-bold text-sm transition-all shadow-sm cursor-pointer"
              >
                Sí, cambiar iglesia
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
