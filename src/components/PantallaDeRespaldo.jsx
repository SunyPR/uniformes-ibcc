import React from 'react'

// Si un paso falla al dibujarse, la persona no queda frente a una pantalla en blanco:
// si su pedido ya se guardó, ve su folio para avisar a tesorería.
export class PantallaDeRespaldo extends React.Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error) {
    console.error('Error al mostrar la pantalla:', error)
  }

  render() {
    if (!this.state.error) return this.props.children

    const { folio } = this.props
    return (
      <div role="alert" className="max-w-xl mx-auto mt-6 p-6 rounded-2xl bg-white border border-amber-300 text-center space-y-2 font-sans">
        {folio ? (
          <>
            <p className="font-display text-lg font-semibold text-[#49582b]">Tu pedido sí quedó registrado</p>
            <p className="text-[#24201c]">
              Folio: <strong>{folio}</strong>
            </p>
            <p className="text-sm text-[#5c554e]">
              No pudimos mostrar tu comprobante. Toma una captura de esta pantalla y envíala por WhatsApp a tesorería.
            </p>
          </>
        ) : (
          <p className="text-[#24201c]">Algo salió mal al mostrar esta pantalla. Recarga la página para intentarlo de nuevo.</p>
        )}
      </div>
    )
  }
}
