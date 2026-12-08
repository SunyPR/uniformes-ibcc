import React, { useState, useEffect } from 'react'
import {
  calcularPrecioUnitario,
  datosPrenda,
  esTallaPlus as esTallaPlusFn,
  LIMITES,
  RECARGO_PLUS
} from '../data/ministerios'
import { ModalGuiaMedidas } from './ModalGuiaMedidas'

const ETIQUETA_CORTE = { caballero: 'Caballero', dama: 'Dama' }
const FORMATO_LISTA = new Intl.ListFormat('es-MX', { style: 'long', type: 'conjunction' })

function resolverImagenActiva(color, corte) {
  return corte === 'dama'
    ? (color.imgManiquiDama || color.imgDama)
    : (color.imgManiquiCaballero || color.imgCaballero)
}

export function PasoConfigurarPrenda({
  ministerio,
  onCambiarMinisterio,
  onAgregarAlCarrito,
  carrito,
  onContinuar
}) {
  // Cortes admitidos por el ministerio (todo el catálogo los declara: ver ministerios.test.js)
  const soloCaballero = !ministerio.cortes.includes('dama')

  const [corte, setCorte] = useState('caballero')

  // Filtrar los colores disponibles estrictamente para el corte activo
  const coloresDisponibles = ministerio.colores.filter(
    (col) => !col.cortes || col.cortes.includes(corte)
  )

  const [colorSeleccionado, setColorSeleccionado] = useState(() => coloresDisponibles[0] || ministerio.colores[0])
  const [modalMedidasAbierto, setModalMedidasAbierto] = useState(false)
  const [cantidad, setCantidad] = useState(1)

  // La guía abierta es una entrada del historial: Atrás la cierra sin salir del paso
  useEffect(() => {
    const cerrarGuia = () => setModalMedidasAbierto(false)
    window.addEventListener('popstate', cerrarGuia)
    return () => window.removeEventListener('popstate', cerrarGuia)
  }, [])
  const abrirGuia = () => {
    history.pushState({ ...history.state, guia: true }, '')
    setModalMedidasAbierto(true)
  }

  const prenda = datosPrenda(ministerio, colorSeleccionado)
  // Obtener tallas válidas para la prenda y corte actuales
  const tallasDisponibles = prenda.tallas[corte] || []
  const tallasPlusTexto = FORMATO_LISTA.format(tallasDisponibles.filter(esTallaPlusFn))

  // Talla seleccionada (por defecto la segunda si existe)
  const [talla, setTalla] = useState(() => tallasDisponibles[1] || tallasDisponibles[0] || 'CH')

  // Cambiar corte y sincronizar color y talla disponibles
  const handleCambiarCorte = (nuevoCorte) => {
    if (soloCaballero && nuevoCorte === 'dama') return

    setCorte(nuevoCorte)

    const coloresValidos = ministerio.colores.filter(
      (c) => !c.cortes || c.cortes.includes(nuevoCorte)
    )
    const colorActivo = coloresValidos.some((c) => c.id === colorSeleccionado.id)
      ? colorSeleccionado
      : (coloresValidos[0] || ministerio.colores[0])
    setColorSeleccionado(colorActivo)

    const tallasNuevoCorte = datosPrenda(ministerio, colorActivo).tallas[nuevoCorte] || []
    if (!tallasNuevoCorte.includes(talla)) {
      setTalla(tallasNuevoCorte[0] || 'CH')
    }
  }

  const handleCambiarColor = (nuevoColor) => {
    setColorSeleccionado(nuevoColor)
    const tallasNuevoColor = datosPrenda(ministerio, nuevoColor).tallas[corte] || []
    if (!tallasNuevoColor.includes(talla)) {
      setTalla(tallasNuevoColor[1] || tallasNuevoColor[0] || 'CH')
    }
  }

  const precioUnitario = calcularPrecioUnitario(talla, prenda.precioBase)
  const precioPlus = prenda.precioBase + RECARGO_PLUS
  const subtotalConfig = precioUnitario * cantidad
  const esTallaPlus = esTallaPlusFn(talla)
  const imagenActiva = resolverImagenActiva(colorSeleccionado, corte)

  const handleAgregar = () => {
    onAgregarAlCarrito({
      ministerioId: ministerio.id,
      ministerioNombre: ministerio.nombre,
      marca: prenda.marca,
      tipoPrenda: prenda.tipoPrenda,
      colorId: colorSeleccionado.id,
      colorNombre: colorSeleccionado.nombre,
      corte,
      talla,
      cantidad,
      precioUnitario,
      subtotal: subtotalConfig,
      imagen: imagenActiva
    })
    setCantidad(1)
  }

  return (
    <div className="space-y-6 animate-fade-in pb-20 max-w-4xl mx-auto">
      {/* Encabezado Editorial */}
      <div className="flex flex-row items-center justify-between p-4 sm:p-5 rounded-2xl bg-white border border-stone-200/80 shadow-[0_2px_8px_rgba(0,0,0,0.03)]">
        <div>
          <span className="eyebrow text-[10px] block mb-0.5">
            Paso 2 de 4 · Configuración
          </span>
          <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#49582b] leading-tight">
            {ministerio.nombre}
          </h1>
        </div>

        <button
          onClick={onCambiarMinisterio}
          className="text-xs font-bold font-sans px-3.5 py-1.5 rounded-full bg-[#49582b] text-white hover:bg-[#35401f] shadow-[0_6px_18px_-6px_rgba(73,88,43,0.4)] transition-all active:scale-95 cursor-pointer"
        >
          ← Cambiar
        </button>
      </div>

      {/* Grid Principal: Muestra y Configuración */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* Columna Izquierda: Visor Oficial de Prenda */}
        <VisorPrenda
          ministerioNombre={ministerio.nombre}
          corte={corte}
          imagenActiva={imagenActiva}
          coloresDisponibles={coloresDisponibles}
          colorSeleccionado={colorSeleccionado}
          onCambiarColor={handleCambiarColor}
        />

        {/* Columna Derecha: Configuración */}
        <div className="md:col-span-7 bg-white p-5 sm:p-6 rounded-2xl border border-stone-200/80 shadow-[0_2px_8px_rgba(0,0,0,0.03)] space-y-5">
          {/* 1. Selector de Corte */}
          <div>
            <label className="block text-xs font-bold font-sans text-[#24201c] uppercase tracking-wider mb-2">
              1. Selecciona Corte
            </label>

            {soloCaballero ? (
              // Exclusivo de Ujieres: solo caballero
              <div className="py-3 px-4 rounded-2xl bg-[#edf2f7] border border-[#1e3a5f]/20 text-xs font-semibold text-[#1e3a5f] flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#1e3a5f]" />
                <span>Corte Caballero (único corte para Ujieres)</span>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {Object.entries(ETIQUETA_CORTE).map(([id, etiqueta]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleCambiarCorte(id)}
                    className={`py-3 px-4 rounded-full text-sm font-bold font-sans transition-all active:scale-[0.98] cursor-pointer ${
                      corte === id
                        ? 'bg-[#49582b] text-white shadow-[0_6px_18px_-6px_rgba(73,88,43,0.4)]'
                        : 'bg-white border-2 border-stone-200 text-[#5c554e] hover:border-[#49582b]/40 hover:text-[#49582b]'
                    }`}
                  >
                    {etiqueta}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 2. Selector de Tallas */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold font-sans text-[#24201c] uppercase tracking-wider">
                2. Selecciona Talla
              </label>
              <button
                type="button"
                onClick={abrirGuia}
                className="text-xs font-semibold font-sans text-[#49582b] hover:underline flex items-center gap-1 active:scale-95 cursor-pointer"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
                Guía de medidas en cm
              </button>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5 sm:gap-2">
              {tallasDisponibles.map((t) => {
                const isSelected = talla === t
                const isPlus = esTallaPlusFn(t)
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTalla(t)}
                    className={`py-3 rounded-xl font-sans font-bold text-sm transition-all duration-150 flex flex-col items-center justify-center cursor-pointer relative ${
                      isSelected
                        ? 'bg-[#49582b] text-white shadow-sm ring-2 ring-[#49582b] ring-offset-1'
                        : 'bg-[#faf7f2] border border-stone-200 text-[#24201c] hover:bg-[#f2f5eb] hover:border-[#49582b]/40'
                    }`}
                  >
                    <span>{t}</span>
                    {isPlus && (
                      <span
                        className={`text-[9px] font-normal leading-none mt-0.5 ${
                          isSelected ? 'text-[#d8f3dc]' : 'text-amber-800'
                        }`}
                      >
                        +${RECARGO_PLUS}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>

            {/* Aviso transparente de recargo de tela */}
            {esTallaPlus && (
              <div className="mt-2.5 p-2.5 rounded-xl bg-amber-50 border border-amber-200/80 text-[11px] font-sans text-amber-900 flex items-center gap-2">
                <span className="font-bold text-xs">ℹ️</span>
                <span>
                  Las tallas <strong>{tallasPlusTexto}</strong> tienen un recargo de confección de <strong>+${RECARGO_PLUS} MXN</strong> por consumo de tela (${precioPlus} c/u).
                </span>
              </div>
            )}
          </div>

          {/* Ficha técnica: debajo de talla, antes de cantidad */}
          <div className="text-xs font-sans space-y-1 text-[#5c554e] pt-3 border-t border-stone-100">
            <p><strong className="text-[#24201c]">Prenda:</strong> {prenda.tipoPrenda} · Marca {prenda.marca}</p>
            <p><strong className="text-[#24201c]">Tela:</strong> {prenda.tela}</p>
            <p><strong className="text-[#24201c]">Acabado:</strong> {prenda.decorado}</p>
          </div>

          {/* 3. Cantidad y Desglose de Precio */}
          <div className="pt-3 border-t border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <label className="text-xs font-bold font-sans text-[#24201c] uppercase tracking-wider block">
                3. Cantidad
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setCantidad((c) => Math.max(1, c - 1))}
                  className="w-9 h-9 rounded-full border border-stone-300 text-base font-bold text-[#24201c] hover:bg-[#faf7f2] active:scale-95 flex items-center justify-center cursor-pointer"
                >
                  -
                </button>
                <span className="font-display text-lg font-bold w-6 text-center text-[#49582b]">
                  {cantidad}
                </span>
                <button
                  type="button"
                  onClick={() => setCantidad((c) => Math.min(LIMITES.cantidadPorRenglon, c + 1))}
                  className="w-9 h-9 rounded-full border border-stone-300 text-base font-bold text-[#24201c] hover:bg-[#faf7f2] active:scale-95 flex items-center justify-center cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            <div className="text-right space-y-0.5">
              <span className="text-[10px] font-sans text-[#5c554e] block uppercase">
                Precio unitario: ${precioUnitario} MXN
              </span>
              <div className="font-display text-2xl font-bold text-[#49582b]">
                ${subtotalConfig} <span className="text-xs font-sans font-normal text-[#5c554e]">MXN</span>
              </div>
            </div>
          </div>

          {/* 4. Botón Agregar al Carrito */}
          <button
            type="button"
            onClick={handleAgregar}
            className="w-full py-4 px-6 rounded-full bg-[#49582b] hover:bg-[#586a34] text-white font-sans font-bold text-sm tracking-wide shadow-[0_8px_20px_-6px_rgba(73,88,43,0.4)] active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>+ Agregar al Pedido</span>
            <span className="text-white/80 font-normal">|</span>
            <span>${subtotalConfig} MXN</span>
          </button>
        </div>
      </div>

      {/* Barra Inferior Fija Flotante con Carrito */}
      <BarraCarrito carrito={carrito} onContinuar={onContinuar} />

      {/* Modal Guía de Medidas */}
      <ModalGuiaMedidas
        isOpen={modalMedidasAbierto}
        onClose={() => history.back()}
        marca={prenda.marca}
        corte={corte}
      />
    </div>
  )
}

function VisorPrenda({
  ministerioNombre,
  corte,
  imagenActiva,
  coloresDisponibles,
  colorSeleccionado,
  onCambiarColor
}) {
  return (
    <div className="md:col-span-5 bg-white p-5 rounded-2xl border border-stone-200/80 shadow-[0_2px_8px_rgba(0,0,0,0.03)] space-y-4">
      <div className="relative aspect-[3/4] sm:aspect-square rounded-2xl bg-[#faf7f2] border border-stone-200/60 overflow-hidden flex items-center justify-center shadow-inner group">
        {imagenActiva ? (
          <img
            key={imagenActiva}
            src={imagenActiva}
            alt={`${ministerioNombre} ${colorSeleccionado.nombre}`}
            className="w-full h-full object-contain p-2.5 transition-all duration-300 animate-fade-in group-hover:scale-105"
            onError={(e) => {
              e.currentTarget.style.display = 'none'
            }}
          />
        ) : (
          <div className="text-xs text-stone-400 font-sans">Prenda no disponible</div>
        )}

        <div className="absolute top-3 left-3">
          <span className="eyebrow text-[9px] px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-sm text-[#49582b] border border-stone-200 shadow-sm">
            Corte {ETIQUETA_CORTE[corte]}
          </span>
        </div>
      </div>

      {coloresDisponibles.length > 1 ? (
        <div className="space-y-1.5 pt-1">
          <label className="text-xs font-bold font-sans text-[#24201c]">
            Color de prenda:
          </label>
          <div className="grid grid-cols-2 gap-2">
            {coloresDisponibles.map((col) => (
              <button
                key={col.id}
                type="button"
                onClick={() => onCambiarColor(col)}
                className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-semibold font-sans transition-all cursor-pointer text-left ${
                  colorSeleccionado.id === col.id
                    ? 'border-[#49582b] bg-[#f2f5eb] text-[#49582b] shadow-sm font-bold'
                    : 'border-stone-200 hover:bg-[#faf7f2] text-[#5c554e]'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full border border-stone-300 shrink-0"
                  style={{ backgroundColor: col.hex }}
                />
                <span className="leading-tight">{col.nombre}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="pt-1 flex items-center justify-between text-xs font-sans text-[#5c554e] bg-[#faf7f2] px-3 py-2 rounded-xl border border-stone-200/60">
          <span>Color: <strong className="text-[#24201c]">{colorSeleccionado.nombre}</strong></span>
          <span
            className="w-3.5 h-3.5 rounded-full border border-stone-300 inline-block"
            style={{ backgroundColor: colorSeleccionado.hex }}
          />
        </div>
      )}
    </div>
  )
}

function BarraCarrito({ carrito, onContinuar }) {
  if (carrito.length === 0) return null
  const totalPiezasEnCarrito = carrito.reduce((acc, it) => acc + it.cantidad, 0)
  const totalPagarCarrito = carrito.reduce((acc, it) => acc + it.subtotal, 0)

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:w-96 z-30 animate-slide-up">
      <div className="bg-[#49582b] text-white p-4 rounded-2xl shadow-xl flex items-center justify-between gap-3 border border-[#586a34]">
        <div className="min-w-0">
          <span className="block font-sans font-semibold uppercase tracking-wider text-[11px] text-[#d5e0be]">
            Tu Carrito ({totalPiezasEnCarrito} {totalPiezasEnCarrito === 1 ? 'prenda' : 'prendas'})
          </span>
          <div className="flex items-baseline gap-1.5 leading-none mt-0.5">
            <span className="font-display text-2xl font-bold">${totalPagarCarrito}</span>
            <span className="font-sans text-[11px] font-normal text-white/75">MXN</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onContinuar}
          className="py-2.5 px-5 rounded-full bg-white text-[#49582b] font-sans font-bold text-xs hover:bg-[#faf7f2] active:scale-95 transition-all shadow-sm cursor-pointer shrink-0"
        >
          Continuar →
        </button>
      </div>
    </div>
  )
}
