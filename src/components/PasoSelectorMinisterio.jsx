import React from 'react'
import { MINISTERIOS } from '../data/ministerios'

export function PasoSelectorMinisterio({
  iglesia,
  ministerioSeleccionado,
  onSeleccionarMinisterio,
  onCambiarIglesia
}) {
  const ministeriosDisponibles = MINISTERIOS.filter((m) => m.iglesiaId === iglesia.id)
  const descripcion =
    iglesia.id === 'ibcc'
      ? 'Elige el área en la que sirves o selecciona Miembros para la playera congregacional.'
      : 'Elige el ministerio disponible para configurar tu uniforme.'

  return (
    <div className="max-w-xl mx-auto space-y-6 animate-fade-in">
      {/* Iglesia activa + opción para cambiar */}
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-white/90 border border-stone-200/80 shadow-[0_2px_8px_rgba(0,0,0,0.02)]">
        <div className="min-w-0">
          <span className="eyebrow text-[9px] text-[#5c554e] block">Iglesia seleccionada</span>
          <span className="font-display font-semibold text-sm text-[#49582b] truncate block">
            {iglesia.nombre}
          </span>
        </div>
        <button
          type="button"
          onClick={onCambiarIglesia}
          className="text-xs font-bold font-sans px-3 py-1.5 rounded-full border border-[#49582b]/30 text-[#49582b] hover:bg-[#f2f5eb] transition-all active:scale-95 cursor-pointer shrink-0"
        >
          ← Cambiar iglesia
        </button>
      </div>

      {/* Encabezado Editorial */}
      <div className="text-center space-y-2">
        <span className="eyebrow inline-flex items-center px-3 py-1 rounded-full bg-[#f2f5eb] text-[#49582b] border border-[#cbd9b0]">
          Paso 1 de 4
        </span>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#49582b] tracking-tight">
          Selecciona tu Ministerio
        </h1>
        <p className="text-sm text-[#5c554e] font-sans">
          {descripcion}
        </p>
      </div>

      {/* Lista Vertical de Ministerios (Opción C: Tinte Suave Pastel + Color Institucional) */}
      <div className="flex flex-col gap-3.5">
        {ministeriosDisponibles.map((min, index) => {
          const isSelected = ministerioSeleccionado?.id === min.id

          return (
            <button
              key={min.id}
              type="button"
              onClick={() => onSeleccionarMinisterio(min)}
              style={{
                backgroundColor: isSelected ? '#ffffff' : min.colorPastel,
                borderColor: isSelected ? min.colorPrincipal : min.colorBorde
              }}
              className={`w-full flex items-center justify-between p-4 sm:p-5 rounded-2xl border-2 transition-all duration-200 text-left shadow-[0_2px_8px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_20px_-6px_rgba(0,0,0,0.12)] active:scale-[0.99] cursor-pointer group relative overflow-hidden ${
                isSelected
                  ? 'ring-2 ring-offset-1'
                  : 'hover:brightness-95'
              }`}
            >
              {/* Barra lateral de acento de color de la polo */}
              <div
                className="absolute left-0 top-0 bottom-0 w-1.5 transition-all group-hover:w-2"
                style={{ backgroundColor: min.colorPrincipal }}
              />

              {/* Contenido: Ícono, Nombre, Lema y Badge de Color */}
              <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 pl-1.5">
                <span
                  style={{
                    backgroundColor: min.colorPrincipal,
                    color: '#ffffff'
                  }}
                  className="w-11 h-11 rounded-xl flex items-center justify-center font-display font-bold text-base shrink-0 shadow-sm transition-transform group-hover:scale-105"
                >
                  {index + 1}
                </span>

                <div className="min-w-0 space-y-0.5">
                  <h2
                    style={{ color: min.colorTexto || '#24201c' }}
                    className="font-display text-lg sm:text-xl font-bold tracking-tight truncate"
                  >
                    {min.nombre}
                  </h2>

                  <p className="font-sans text-xs text-[#5c554e] truncate">
                    {min.lema}
                  </p>
                </div>
              </div>

              {/* Flecha indicadora */}
              <span
                style={{ color: min.colorPrincipal }}
                className="text-xl font-bold opacity-60 group-hover:opacity-100 group-hover:translate-x-1 transition-all pl-2 shrink-0"
              >
                ›
              </span>
            </button>
          )
        })}
      </div>

      {/* Nota de apoyo: tinta más oscura y leve fondo hueso para que no la coma la marca de agua */}
      <p className="text-center text-[13px] leading-snug text-[#3f4a32] pt-1 font-sans mx-auto max-w-md px-3 py-1.5 rounded-full bg-[#faf7f2]/80">
        Al tocar tu ministerio se desplegará la prenda con sus medidas y tallas.
      </p>
    </div>
  )
}
