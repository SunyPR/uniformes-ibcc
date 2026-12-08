import React, { useEffect, useState } from 'react'
import { GUIAS_MEDIDAS } from '../data/ministerios'

export function ModalGuiaMedidas({ isOpen, onClose, marca = 'PREZENZA', corte = 'caballero' }) {
  const [corteActivo, setCorteActivo] = useState(corte)

  useEffect(() => {
    if (isOpen) setCorteActivo(corte)
  }, [isOpen, corte])

  if (!isOpen) return null

  const guia = GUIAS_MEDIDAS[marca] || GUIAS_MEDIDAS.PREZENZA
  const tieneDama = Boolean(guia.dama)
  const datosCorte = guia[corteActivo] || guia.caballero

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#24201c]/60 backdrop-blur-sm animate-fade-in">
      <div 
        className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] flex flex-col shadow-2xl border border-stone-200 overflow-hidden"
        role="dialog"
        aria-modal="true"
      >
        {/* Encabezado Editorial */}
        <div className="p-5 border-b border-stone-100 flex items-center justify-between bg-[#faf7f2]/80">
          <div>
            <h3 className="font-display font-semibold text-[#49582b] text-xl">
              Guía de Medidas en cm
            </h3>
            <p className="font-sans text-xs text-[#5c554e] mt-0.5">{guia.descripcion}</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#5c554e] hover:text-[#24201c] hover:bg-white transition-colors cursor-pointer"
            aria-label="Cerrar modal"
          >
            ✕
          </button>
        </div>

        {/* Selector de Corte en Pills */}
        <div className="p-3.5 border-b border-stone-100 bg-[#faf7f2]/40 flex gap-2">
          <button
            onClick={() => setCorteActivo('caballero')}
            className={`flex-1 py-2 rounded-full text-xs sm:text-sm font-bold font-sans transition-all active:scale-98 cursor-pointer ${
              corteActivo === 'caballero'
                ? 'bg-[#49582b] text-white shadow-sm'
                : 'bg-white text-[#5c554e] border border-stone-200 hover:bg-[#faf7f2]'
            }`}
          >
            Caballero
          </button>
          {tieneDama && (
            <button
              onClick={() => setCorteActivo('dama')}
              className={`flex-1 py-2 rounded-full text-xs sm:text-sm font-bold font-sans transition-all active:scale-98 cursor-pointer ${
                corteActivo === 'dama'
                  ? 'bg-[#49582b] text-white shadow-sm'
                  : 'bg-white text-[#5c554e] border border-stone-200 hover:bg-[#faf7f2]'
              }`}
            >
              Dama
            </button>
          )}
        </div>

        {/* Tabla de Medidas */}
        <div className="p-5 overflow-y-auto flex-1 space-y-3 font-sans">
          <div className="overflow-x-auto rounded-2xl border border-stone-200/80">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#faf7f2] text-[#24201c] font-bold border-b border-stone-200">
                <tr>
                  {datosCorte.columnas.map((col, idx) => (
                    <th key={idx} className="py-2.5 px-3 whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {datosCorte.filas.map((fila, fIdx) => (
                  <tr key={fIdx} className={fila.recargo ? 'bg-[#f2f5eb]/60' : 'hover:bg-[#faf7f2]/50'}>
                    <td className="py-2.5 px-3 font-bold text-[#24201c] flex items-center gap-1.5">
                      <span>{fila.talla}</span>
                      {fila.recargo && (
                        <span className="text-[10px] font-extrabold bg-[#cbd9b0] text-[#49582b] px-1.5 py-0.5 rounded-full">
                          +$30
                        </span>
                      )}
                    </td>
                    {datosCorte.campos.map((campo) => (
                      <td key={campo} className="py-2.5 px-3 text-[#5c554e] whitespace-nowrap">
                        {fila[campo]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {datosCorte.nota && (
            <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200 text-[#5c554e] text-xs">
              ℹ️ {datosCorte.nota}
            </div>
          )}

          <div className="p-3.5 rounded-2xl bg-[#f2f5eb] border border-[#cbd9b0] text-[#49582b] text-xs space-y-1">
            <p className="font-bold">💡 Consejo para elegir tu talla:</p>
            <p className="text-[#5c554e]">
              Coloca una playera que te quede cómoda extendida sobre una mesa y mide el ancho de axila a axila (ancho pecho) para asegurar tu talla ideal.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-stone-100 bg-[#faf7f2]/60 flex justify-end">
          <button
            onClick={onClose}
            className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-[#49582b] hover:bg-[#35401f] text-white font-semibold font-sans text-xs sm:text-sm transition-all active:scale-95 cursor-pointer shadow-sm"
          >
            Volver a la playera
          </button>
        </div>
      </div>
    </div>
  )
}
