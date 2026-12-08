import React, { useState } from 'react'
import { LIMITES } from '../data/ministerios'

// Aviso amable cuando faltan 20 caracteres o menos para el máximo que acepta el servidor
function AvisoLargo({ largo, maximo }) {
  const restantes = maximo - largo
  if (restantes > 20) return null
  return (
    <p className="text-xs text-amber-800 mt-1 font-medium" aria-live="polite">
      {restantes === 0 ? `Llegaste al máximo de ${maximo} caracteres.` : `Te quedan ${restantes} caracteres.`}
    </p>
  )
}

export function PasoFormularioContacto({
  iglesia,
  carrito,
  onRegresar,
  onConfirmarPedido,
  isEnviando,
  errorEnvio
}) {
  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [metodoPago, setMetodoPago] = useState('')
  const [notas, setNotas] = useState('')
  const [errores, setErrores] = useState({})

  const totalPiezas = carrito.reduce((acc, it) => acc + it.cantidad, 0)
  const totalPagar = carrito.reduce((acc, it) => acc + it.subtotal, 0)

  const handleTelefonoChange = (e) => {
    const valor = e.target.value.replace(/\D/g, '').slice(0, 10)
    setTelefono(valor)
    if (errores.telefono && valor.length === 10) {
      setErrores((prev) => ({ ...prev, telefono: null }))
    }
  }

  const validar = () => {
    const nuevosErrores = {}
    // Cuenta como el servidor (Zod): un emoji es un solo carácter
    if ([...nombre.trim()].length < 3) {
      nuevosErrores.nombre = 'Ingresa tu nombre completo (mínimo 3 letras).'
    }
    if (!telefono || telefono.length !== 10) {
      nuevosErrores.telefono = 'Ingresa un número celular válido a 10 dígitos.'
    }
    if (metodoPago !== 'Efectivo' && metodoPago !== 'Transferencia') {
      nuevosErrores.metodoPago = 'Elige Efectivo o Transferencia.'
    }
    setErrores(nuevosErrores)
    return Object.keys(nuevosErrores).length === 0
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!validar()) return

    onConfirmarPedido({
      nombre: nombre.trim(),
      telefono,
      metodoPago,
      notas: notas.trim()
    })
  }

  return (
    <div className="max-w-xl mx-auto space-y-6 animate-fade-in pb-16">
      {/* Encabezado Editorial */}
      <div className="text-center space-y-2">
        <span className="eyebrow inline-flex items-center px-3 py-1 rounded-full bg-[#f2f5eb] text-[#49582b] border border-[#cbd9b0]">
          Paso 3 de 4
        </span>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#49582b] tracking-tight">
          Datos de Contacto
        </h1>
        <p className="text-sm text-[#5c554e] font-sans">
          Ingresa tus datos para registrar tu pedido y generar tu comprobante.
        </p>
      </div>

      <div className="bg-white p-5 sm:p-7 rounded-3xl border border-stone-200/80 shadow-[0_2px_8px_rgba(0,0,0,0.03)] space-y-6">
        {/* Resumen Compacto */}
        <div className="p-4 rounded-2xl bg-[#faf7f2] border border-stone-200/60 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold font-sans text-[#5c554e] uppercase tracking-wider">
            <span>Resumen del pedido</span>
            <span>{totalPiezas} {totalPiezas === 1 ? 'prenda' : 'prendas'}</span>
          </div>
          {iglesia && (
            <p className="text-xs font-sans text-[#49582b] font-semibold">
              Iglesia: {iglesia.nombre}
            </p>
          )}
          <div className="divide-y divide-stone-200/60 text-xs font-sans text-[#24201c]">
            {carrito.map((item, idx) => (
              <div key={idx} className="py-2 flex justify-between items-center">
                <div>
                  <span className="font-bold text-[#24201c]">
                    {item.cantidad}x {item.tipoPrenda || 'Polo'} {item.ministerioNombre}
                  </span>
                  <span className="text-[#5c554e] ml-1">
                    ({item.colorNombre}, {item.corte}, {item.talla})
                  </span>
                </div>
                <span className="font-bold text-[#49582b]">${item.subtotal} MXN</span>
              </div>
            ))}
          </div>
          <div className="pt-2 border-t border-stone-200/60 flex justify-between items-center text-sm">
            <span className="font-bold font-sans text-[#24201c]">Total a liquidar:</span>
            <span className="font-display text-xl font-bold text-[#49582b]">${totalPagar} MXN</span>
          </div>
        </div>

        {errorEnvio && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-sans flex items-start gap-3">
            <span className="text-base leading-none">⚠️</span>
            <div>
              <p className="font-bold">No se pudo procesar el pedido</p>
              <p className="mt-0.5 text-amber-800">{errorEnvio}</p>
            </div>
          </div>
        )}

        {/* Formulario */}
        <form onSubmit={handleSubmit} className="space-y-4 font-sans">
          {/* Nombre */}
          <div>
            <label htmlFor="nombre" className="block text-xs font-bold text-[#24201c] uppercase tracking-wider mb-1.5">
              Nombre Completo *
            </label>
            <input
              id="nombre"
              type="text"
              required
              maxLength={LIMITES.nombre}
              value={nombre}
              onChange={(e) => {
                setNombre(e.target.value)
                if (errores.nombre) setErrores((prev) => ({ ...prev, nombre: null }))
              }}
              placeholder="Ej. Carlos Hernández Morales"
              className={`w-full px-4 py-3 rounded-xl border text-[#24201c] placeholder:text-stone-400 focus:outline-none focus:ring-2 transition-all ${
                errores.nombre
                  ? 'border-red-400 focus:ring-red-400 bg-red-50/20'
                  : 'border-stone-300 focus:ring-[#49582b] focus:border-[#49582b]'
              }`}
            />
            {errores.nombre && (
              <p className="text-xs text-red-600 mt-1 font-medium">{errores.nombre}</p>
            )}
            <AvisoLargo largo={nombre.length} maximo={LIMITES.nombre} />
          </div>

          {/* Teléfono */}
          <div>
            <label htmlFor="telefono" className="block text-xs font-bold text-[#24201c] uppercase tracking-wider mb-1.5">
              Teléfono Celular (10 dígitos) *
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-[#5c554e] font-semibold">
                +52
              </span>
              <input
                id="telefono"
                type="tel"
                required
                value={telefono}
                onChange={handleTelefonoChange}
                placeholder="9991234567"
                maxLength={10}
                className={`w-full pl-14 pr-4 py-3 rounded-xl border text-[#24201c] placeholder:text-stone-400 focus:outline-none focus:ring-2 transition-all font-mono text-base sm:text-sm tracking-wider ${
                  errores.telefono
                    ? 'border-red-400 focus:ring-red-400 bg-red-50/20'
                    : 'border-stone-300 focus:ring-[#49582b] focus:border-[#49582b]'
                }`}
              />
            </div>
            {errores.telefono && (
              <p className="text-xs text-red-600 mt-1 font-medium">{errores.telefono}</p>
            )}
          </div>

          {/* Método de Pago */}
          <div>
            <p className="block text-xs font-bold text-[#24201c] uppercase tracking-wider mb-1.5">
              Método de Pago *
            </p>
            <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Método de Pago">
              {['Efectivo', 'Transferencia'].map((opcion) => {
                const seleccionado = metodoPago === opcion
                return (
                  <button
                    key={opcion}
                    type="button"
                    role="radio"
                    aria-checked={seleccionado}
                    onClick={() => {
                      setMetodoPago(opcion)
                      if (errores.metodoPago) setErrores((prev) => ({ ...prev, metodoPago: null }))
                    }}
                    className={`py-3 px-4 rounded-full text-sm font-bold transition-all active:scale-[0.98] cursor-pointer ${
                      seleccionado
                        ? 'bg-[#49582b] text-white shadow-[0_6px_18px_-6px_rgba(73,88,43,0.4)]'
                        : 'bg-white border-2 border-stone-200 text-[#5c554e] hover:border-[#49582b]/40 hover:text-[#49582b]'
                    }`}
                  >
                    {opcion}
                  </button>
                )
              })}
            </div>
            {errores.metodoPago && (
              <p className="text-xs text-red-600 mt-1 font-medium">{errores.metodoPago}</p>
            )}
          </div>

          {/* Notas */}
          <div>
            <label htmlFor="notas" className="block text-xs font-bold text-[#24201c] uppercase tracking-wider mb-1.5">
              Notas adicionales (Opcional)
            </label>
            <textarea
              id="notas"
              rows={2}
              maxLength={LIMITES.notas}
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Ej. Entregar el domingo en el segundo servicio."
              className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-[#24201c] placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#49582b] focus:border-[#49582b] text-base sm:text-sm"
            />
            <AvisoLargo largo={notas.length} maximo={LIMITES.notas} />
          </div>

          {/* Acciones en Botones Pill */}
          <div className="pt-3 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onRegresar}
              className="py-3 px-6 rounded-full border border-stone-200 text-[#5c554e] hover:bg-[#faf7f2] font-semibold text-sm transition-colors text-center order-2 sm:order-1 active:scale-95 cursor-pointer"
            >
              ← Modificar prendas
            </button>
            <button
              type="submit"
              disabled={isEnviando}
              className="flex-1 py-3.5 px-7 rounded-full bg-[#49582b] hover:bg-[#35401f] disabled:opacity-50 text-white font-bold text-sm sm:text-base transition-all shadow-[0_6px_18px_-6px_rgba(73,88,43,0.45)] hover:translate-y-[-1px] active:scale-[0.98] flex items-center justify-center gap-2 order-1 sm:order-2 cursor-pointer"
            >
              {isEnviando ? (
                <span>Registrando pedido...</span>
              ) : (
                <span>Confirmar Pedido y Generar Ticket</span>
              )}
            </button>
          </div>
          <p className="text-[11px] leading-relaxed text-[#5c554e] text-center">
            Usamos tu nombre y teléfono solo para registrar tu pedido, confirmar tu pago y coordinar la entrega con el taller.{' '}
            <a href="/aviso-privacidad.html" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#49582b] underline">
              Aviso de privacidad
            </a>
          </p>
        </form>
      </div>
    </div>
  )
}
