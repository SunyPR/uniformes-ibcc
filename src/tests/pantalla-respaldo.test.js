// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { PantallaDeRespaldo } from '../components/PantallaDeRespaldo.jsx'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

function PasoQueFalla() {
  throw new Error('fallo al dibujar el comprobante')
}

const montar = async (elemento) => {
  const contenedor = document.createElement('div')
  const raiz = createRoot(contenedor)
  await act(async () => raiz.render(elemento))
  return { contenedor, raiz }
}

describe('PantallaDeRespaldo', () => {
  let montado
  afterEach(() => {
    act(() => montado?.raiz.unmount())
    vi.restoreAllMocks()
  })

  it('sin errores muestra el paso normal', async () => {
    montado = await montar(React.createElement(PantallaDeRespaldo, { folio: 'IBCC-2026-1234' }, 'Paso 4 normal'))
    expect(montado.contenedor.textContent).toBe('Paso 4 normal')
  })

  it('si el paso falla con el pedido ya guardado, muestra el folio en vez de una pantalla en blanco', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    montado = await montar(React.createElement(PantallaDeRespaldo, { folio: 'IBCC-2026-1234' }, React.createElement(PasoQueFalla)))
    expect(montado.contenedor.textContent).toContain('Tu pedido sí quedó registrado')
    expect(montado.contenedor.textContent).toContain('IBCC-2026-1234')
  })

  it('si falla antes de registrar, pide recargar sin inventar un folio', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    montado = await montar(React.createElement(PantallaDeRespaldo, {}, React.createElement(PasoQueFalla)))
    expect(montado.contenedor.textContent).toContain('Recarga la página')
    expect(montado.contenedor.textContent).not.toMatch(/IBCC-2026/)
  })
})
