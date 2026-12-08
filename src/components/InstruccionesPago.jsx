import React, { useState } from 'react'

function BotonCopiar({ valor }) {
  const [copiado, setCopiado] = useState(false)

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(valor)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      setCopiado(false)
    }
  }

  return (
    <button
      type="button"
      onClick={copiar}
      className="no-imprimir shrink-0 px-3 py-1 rounded-full border border-[#cbd9b0] bg-white text-[#49582b] text-[11px] font-bold hover:bg-[#f2f5eb] active:scale-95 cursor-pointer"
    >
      {copiado ? '¡Copiado!' : 'Copiar'}
    </button>
  )
}

export function InstruccionesPago({ instrucciones }) {
  return (
    <div className="p-5 bg-[#faf7f2] border-t border-stone-100 space-y-3 text-xs text-[#5c554e] font-sans">
      <h2 className="font-bold text-[#24201c] text-sm">{instrucciones.titulo}</h2>
      {instrucciones.intro && <p className="text-[#24201c] text-sm">{instrucciones.intro}</p>}

      {instrucciones.recordatorio && (
        <p className="no-imprimir text-[#24201c] text-sm font-bold">{instrucciones.recordatorio}</p>
      )}

      {instrucciones.accion && (
        <a
          href={instrucciones.accion.url}
          target="_blank"
          rel="noopener noreferrer"
          className="no-imprimir inline-flex items-center justify-center w-full sm:w-auto py-3 px-6 rounded-full bg-[#49582b] hover:bg-[#35401f] text-white font-bold text-sm transition-all active:scale-95"
        >
          {instrucciones.accion.texto}
        </a>
      )}

      {instrucciones.pasos.length > 0 && (
        <ol className="space-y-4">
          {instrucciones.pasos.map((paso, i) => (
            <li
              key={paso.id}
              className={`flex gap-3 ${paso.soloPantalla ? 'no-imprimir' : ''}`}
            >
              <span className="w-6 h-6 rounded-full bg-[#49582b] text-white flex items-center justify-center shrink-0 font-bold text-xs mt-0.5">
                {i + 1}
              </span>
              <div className="flex-1 min-w-0 space-y-2.5">
                <p className="text-[#24201c] text-sm">{paso.texto}</p>

                {paso.datos && (
                  <dl className="divide-y divide-stone-200 border border-stone-200 rounded-2xl bg-white overflow-hidden">
                    {paso.datos.map((d) => (
                      <div key={d.etiqueta} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <dt className="eyebrow text-[9px] text-[#5c554e]">{d.etiqueta}</dt>
                          <dd className={`text-[#24201c] font-bold break-words ${d.copiable ? 'font-mono text-sm tracking-wide' : 'text-sm'}`}>
                            {d.valor}
                          </dd>
                        </div>
                        {d.copiable && <BotonCopiar valor={d.valor} />}
                      </div>
                    ))}
                  </dl>
                )}

                {paso.notaPantalla && (
                  <p className="no-imprimir text-[#5c554e] text-xs">{paso.notaPantalla}</p>
                )}

                {paso.whatsappUrl && (
                  <a
                    href={paso.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="no-imprimir inline-flex items-center justify-center w-full sm:w-auto py-3 px-6 rounded-full bg-[#49582b] hover:bg-[#35401f] text-white font-bold text-sm transition-all active:scale-95"
                  >
                    Enviar por WhatsApp
                  </a>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
