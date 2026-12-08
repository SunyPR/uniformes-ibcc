import React from 'react'

export function CarritoDrawer({ isOpen, onClose, carrito, onEliminar, onContinuar }) {
  if (!isOpen) return null

  const totalPiezas = carrito.reduce((acc, it) => acc + it.cantidad, 0)
  const totalPagar = carrito.reduce((acc, it) => acc + it.subtotal, 0)

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm animate-fade-in">
      <div 
        className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col justify-between border-l border-slate-200"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-carrito"
      >
        {/* Header */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <div className="flex items-center gap-2">
            <h2 id="titulo-carrito" className="font-extrabold text-slate-900 text-lg">Tu Pedido</h2>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#f2f5eb] text-[#49582b] border border-[#cbd9b0]">
              {totalPiezas} {totalPiezas === 1 ? 'prenda' : 'prendas'}
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label="Cerrar pedido"
          >
            ✕
          </button>
        </div>

        {/* Lista de Items */}
        <div className="p-4 overflow-y-auto flex-1 divide-y divide-slate-100">
          {carrito.length === 0 ? (
            <div className="text-center py-16 space-y-2 text-slate-400">
              <div className="text-3xl">👕</div>
              <p className="text-sm font-semibold text-slate-600">No hay prendas agregadas</p>
              <p className="text-xs">Selecciona corte y talla para añadir prendas a tu pedido.</p>
            </div>
          ) : (
            carrito.map((item, idx) => (
              <div key={idx} className="py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#f8faf9] border border-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                    {item.imagen ? (
                      <img src={item.imagen} alt="" className="w-full h-full object-contain p-1" />
                    ) : (
                      <span className="text-xs font-bold text-slate-400">IB</span>
                    )}
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm leading-tight">
                      {item.tipoPrenda || 'Polo'} {item.ministerioNombre}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {item.colorNombre} · {item.corte} · Talla <strong className="text-slate-800">{item.talla}</strong>
                    </p>
                    <p className="text-xs font-bold text-[#49582b] mt-1">
                      {item.cantidad} x ${item.precioUnitario} = ${item.subtotal} MXN
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => onEliminar(idx)}
                  className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                  title="Eliminar prenda"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {carrito.length > 0 && (
          <div className="p-4 border-t border-slate-100 bg-white space-y-3">
            <div className="flex items-center justify-between text-base">
              <span className="font-bold text-slate-800">Total a liquidar:</span>
              <span className="font-black text-[#49582b] text-xl">
                ${totalPagar} <span className="text-xs font-semibold text-slate-500">MXN</span>
              </span>
            </div>

            <button
              onClick={onContinuar}
              className="w-full py-3.5 px-4 rounded-xl bg-[#49582b] hover:bg-[#35401f] text-white font-bold text-sm transition-all shadow-sm active:scale-[0.98] flex items-center justify-center gap-2"
            >
              Continuar con mis datos →
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
