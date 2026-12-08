import React from 'react'

export function Navbar({ pasoActual, iglesia, totalArticulos, onAbrirCarrito, onReiniciar }) {
  const titulo = iglesia ? `Sistema de Uniformes de ${iglesia.siglas}` : 'Sistema de Uniformes'
  const subtitulo = iglesia ? iglesia.nombre : 'Iglesias Bautistas · Mérida, Yucatán'

  return (
    <header className="sticky top-0 z-30 bg-[#faf7f2]/92 backdrop-blur-md border-b border-[#49582b]/15 transition-colors">
      <div className="max-w-3xl mx-auto px-4 h-16 sm:h-18 flex items-center justify-between">
        {/* Título Oficial Institucional */}
        <button
          onClick={onReiniciar}
          className="text-left focus:outline-none focus:ring-2 focus:ring-[#49582b]/20 rounded-xl py-1 px-1 -ml-1 transition-all active:scale-98 group cursor-pointer"
          title="Ir al inicio - Sistema de Uniformes"
        >
          <span className="font-display font-bold text-lg sm:text-xl text-[#49582b] tracking-tight group-hover:text-[#35401f] transition-colors block leading-tight">
            {titulo}
          </span>
          <span className="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#758c48] font-bold block mt-0.5">
            {subtitulo}
          </span>
        </button>

        {/* Carrito / Pedido Flotante */}
        <div className="flex items-center gap-2">
          {pasoActual > 1 && pasoActual < 4 && (
            <button
              onClick={onAbrirCarrito}
              className="relative flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white hover:bg-[#f2f5eb] border border-[#49582b]/20 text-[#24201c] transition-all active:scale-95 shadow-[0_2px_8px_rgba(0,0,0,0.03)] cursor-pointer"
              aria-label="Ver pedido"
            >
              <svg className="w-4 h-4 text-[#49582b]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              </svg>
              <span className="text-xs font-semibold hidden sm:inline font-sans">Pedido</span>
              {totalArticulos > 0 && (
                <span className="min-w-5 h-5 px-1.5 flex items-center justify-center rounded-full bg-[#49582b] text-white font-bold text-xs shadow-sm font-sans">
                  {totalArticulos}
                </span>
              )}
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
