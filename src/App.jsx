import React, { useState, useRef, useEffect } from 'react'
import { Navbar } from './components/Navbar'
import { PasoSelectorIglesia } from './components/PasoSelectorIglesia'
import { PasoSelectorMinisterio } from './components/PasoSelectorMinisterio'
import { PasoConfigurarPrenda } from './components/PasoConfigurarPrenda'
import { CarritoDrawer } from './components/CarritoDrawer'
import { PasoFormularioContacto } from './components/PasoFormularioContacto'
import { PasoComprobante } from './components/PasoComprobante'
import { PantallaDeRespaldo } from './components/PantallaDeRespaldo'
import { enviarPedido, generarUUID } from './services/pedidos'
import { IGLESIAS, LIMITES, MINISTERIOS } from './data/ministerios'

const PASOS = ['Ministerio', 'Prendas', 'Contacto', 'Comprobante']
const CLAVE_GUARDADO = 'ibcc-pedido-v1'

// El paso más avanzado que se puede mostrar con los datos que hay (tras recargar pueden faltar)
function pasoPermitido(paso, { iglesia, ministerio, carrito, pedido }) {
  if (paso >= 4 && pedido) return 4
  if (!iglesia) return 0
  if (paso >= 3 && carrito.length > 0) return 3
  if (paso >= 2 && ministerio) return 2
  if (paso >= 1) return 1
  return 0
}

const esGuardadoValido = (guardado) =>
  typeof guardado?.idempotencyKey === 'string' &&
  Array.isArray(guardado.carrito) &&
  guardado.carrito.every((it) => Number.isFinite(it?.cantidad) && Number.isFinite(it?.subtotal))

const tieneComprobante = (guardado) =>
  typeof guardado.pedido?.folio === 'string' && typeof guardado.cliente?.nombre === 'string'

// Paso, iglesia, ministerio, carrito, su clave y el comprobante sobreviven a recargar; lo guardado con otra forma se descarta
function leerGuardado() {
  const vacio = { paso: 0, iglesia: null, ministerio: null, carrito: [], idempotencyKey: generarUUID(), pedido: null, cliente: null }
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE_GUARDADO))
    if (!esGuardadoValido(guardado)) return vacio
    const comprobanteCompleto = tieneComprobante(guardado)
    // Sin prendas en el carrito ni comprobante emitido no hay pedido en curso: abrir la app siempre empieza en la pantalla previa
    if (!comprobanteCompleto && guardado.carrito.length === 0) return vacio
    const iglesia = IGLESIAS.find((i) => i.id === guardado.iglesiaId) ?? IGLESIAS[0]
    const ministerio = MINISTERIOS.find((m) => m.id === guardado.ministerioId && m.iglesiaId === iglesia.id) ?? null
    const restaurado = {
      ...vacio,
      iglesia,
      ministerio,
      carrito: guardado.carrito,
      idempotencyKey: guardado.idempotencyKey,
      ...(comprobanteCompleto && { pedido: guardado.pedido, cliente: guardado.cliente })
    }
    return { ...restaurado, paso: pasoPermitido(guardado.paso, restaurado) }
  } catch {
    return vacio // ilegible: se empieza de cero
  }
}

function ContenidoPaso({
  pasoActual,
  iglesia,
  ministerio,
  carrito,
  totalArticulos,
  datosCliente,
  pedidoConfirmado,
  isEnviando,
  errorEnvio,
  onSeleccionarIglesia,
  onSeleccionarMinisterio,
  onCambiarIglesia,
  onCambiarMinisterio,
  onAgregarAlCarrito,
  onIrAContacto,
  onRegresarAConfigurar,
  onConfirmarPedido,
  onNuevoPedido
}) {
  if (pasoActual === 0) {
    return (
      <PasoSelectorIglesia
        iglesiaSeleccionada={iglesia}
        totalArticulos={totalArticulos}
        onSeleccionarIglesia={onSeleccionarIglesia}
      />
    )
  }
  if (pasoActual === 1 && iglesia) {
    return (
      <PasoSelectorMinisterio
        iglesia={iglesia}
        ministerioSeleccionado={ministerio}
        onSeleccionarMinisterio={onSeleccionarMinisterio}
        onCambiarIglesia={onCambiarIglesia}
      />
    )
  }
  if (pasoActual === 2 && ministerio) {
    return (
      <PasoConfigurarPrenda
        ministerio={ministerio}
        onCambiarMinisterio={onCambiarMinisterio}
        onAgregarAlCarrito={onAgregarAlCarrito}
        carrito={carrito}
        onContinuar={onIrAContacto}
      />
    )
  }
  if (pasoActual === 3) {
    return (
      <PasoFormularioContacto
        iglesia={iglesia}
        carrito={carrito}
        onRegresar={onRegresarAConfigurar}
        onConfirmarPedido={onConfirmarPedido}
        isEnviando={isEnviando}
        errorEnvio={errorEnvio}
      />
    )
  }
  if (pasoActual === 4 && pedidoConfirmado && datosCliente) {
    return (
      <PasoComprobante
        iglesia={iglesia}
        pedido={pedidoConfirmado}
        cliente={datosCliente}
        carrito={carrito}
        onNuevoPedido={onNuevoPedido}
      />
    )
  }
  return null
}

export default function App() {
  const [guardado] = useState(leerGuardado)
  const [pasoActual, setPasoActual] = useState(guardado.paso)
  const [iglesiaSeleccionada, setIglesiaSeleccionada] = useState(guardado.iglesia)
  const [ministerioSeleccionado, setMinisterioSeleccionado] = useState(guardado.ministerio)
  const [carrito, setCarrito] = useState(guardado.carrito)
  const [carritoDrawerAbierto, setCarritoDrawerAbierto] = useState(false)
  const [datosCliente, setDatosCliente] = useState(guardado.cliente)
  const [pedidoConfirmado, setPedidoConfirmado] = useState(guardado.pedido)
  const [isEnviando, setIsEnviando] = useState(false)
  const [errorEnvio, setErrorEnvio] = useState(null)
  // La misma clave tras recargar: reenviar un pedido que sí llegó no lo duplica
  const idempotencyKeyRef = useRef(guardado.idempotencyKey)

  useEffect(() => {
    try {
      localStorage.setItem(
        CLAVE_GUARDADO,
        JSON.stringify({
          paso: pasoActual,
          iglesiaId: iglesiaSeleccionada?.id,
          ministerioId: ministerioSeleccionado?.id,
          carrito,
          idempotencyKey: idempotencyKeyRef.current,
          // Ya registrado, recargar vuelve al comprobante, donde no se puede reenviar.
          // Los datos de contacto solo se guardan entonces, no mientras se llena el formulario.
          pedido: pedidoConfirmado,
          cliente: pedidoConfirmado ? datosCliente : null
        })
      )
    } catch {
      // Sin almacenamiento (modo privado o lleno): el pedido solo vive en memoria, como antes
    }
  }, [pasoActual, iglesiaSeleccionada, ministerioSeleccionado, carrito, pedidoConfirmado, datosCliente])

  // Cada paso y el carrito abierto son una entrada del historial: el botón Atrás del teléfono regresa dentro de la app
  useEffect(() => {
    history.replaceState({ paso: guardado.paso, desdeApp: Boolean(history.state?.desdeApp) }, '')
  }, [guardado.paso])

  useEffect(() => {
    const alRegresar = (evento) => {
      setCarritoDrawerAbierto(Boolean(evento.state?.carrito))
      if (pedidoConfirmado) return // el pedido ya se registró: Atrás no reabre el formulario
      // Mientras se envía, Atrás no hace nada: se regresa a la entrada del formulario para que el historial no se desfase
      if (isEnviando) return history.go(1)
      setPasoActual(
        pasoPermitido(evento.state?.paso, {
          iglesia: iglesiaSeleccionada,
          ministerio: ministerioSeleccionado,
          carrito,
          pedido: null
        })
      )
    }
    window.addEventListener('popstate', alRegresar)
    return () => window.removeEventListener('popstate', alRegresar)
  }, [carrito, iglesiaSeleccionada, ministerioSeleccionado, pedidoConfirmado, isEnviando])

  // Salir del sitio con prendas sin enviar (Atrás en el paso 1, recargar o cerrar) pide confirmación.
  // El texto lo pone el navegador; Safari de iPhone no la muestra, pero el carrito sigue guardado.
  useEffect(() => {
    if (carrito.length === 0 || pedidoConfirmado) return
    const avisar = (evento) => {
      evento.preventDefault()
      evento.returnValue = '' // Safari antiguo solo la muestra con esto
    }
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [carrito.length, pedidoConfirmado])

  const irAPaso = (paso) => {
    const estado = { paso, desdeApp: true }
    // Desde el carrito abierto, su entrada se reemplaza para que Atrás no lo vuelva a abrir
    if (history.state?.carrito) history.replaceState(estado, '')
    else history.pushState(estado, '')
    setPasoActual(paso)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Si la pestaña se abrió directo en paso 2 o 3 (sin historial previo de la app),
  // history.back() no tendría a dónde regresar: cambiamos de paso aquí mismo.
  const regresarAPaso = (pasoDestino) => {
    if (history.state?.desdeApp) return history.back()
    history.replaceState({ paso: pasoDestino, desdeApp: false }, '')
    setPasoActual(pasoDestino)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // 0. Seleccionar Iglesia (Pantalla previa -> Paso 1)
  const handleSeleccionarIglesia = (iglesia, limpiarCarrito) => {
    if (limpiarCarrito) {
      idempotencyKeyRef.current = generarUUID()
      setCarrito([])
      setMinisterioSeleccionado(null)
    } else if (iglesiaSeleccionada?.id !== iglesia.id) {
      setMinisterioSeleccionado(null)
    }
    setIglesiaSeleccionada(iglesia)
    irAPaso(1)
  }

  // 1. Seleccionar Ministerio (Paso 1 -> Paso 2)
  const handleSeleccionarMinisterio = (ministerio) => {
    setMinisterioSeleccionado(ministerio)
    irAPaso(2)
  }

  // 2. Agregar al Carrito (Combinar si es exactamente la misma prenda, corte y talla)
  const handleAgregarAlCarrito = (nuevoItem) => {
    setCarrito((prev) => {
      const indexExistente = prev.findIndex(
        (it) =>
          it.ministerioId === nuevoItem.ministerioId &&
          it.colorId === nuevoItem.colorId &&
          it.corte === nuevoItem.corte &&
          it.talla === nuevoItem.talla
      )

      // Si al juntarlas se pasaría del máximo por renglón, la prenda va en un renglón nuevo
      const cabe = indexExistente > -1 && prev[indexExistente].cantidad + nuevoItem.cantidad <= LIMITES.cantidadPorRenglon
      if (cabe) {
        const copia = [...prev]
        const itemActual = copia[indexExistente]
        const nuevaCant = itemActual.cantidad + nuevoItem.cantidad
        copia[indexExistente] = {
          ...itemActual,
          cantidad: nuevaCant,
          subtotal: nuevaCant * itemActual.precioUnitario
        }
        return copia
      }

      return [...prev, nuevoItem]
    })
  }

  // 3. Eliminar prenda del carrito
  const handleEliminarDelCarrito = (index) => {
    setCarrito((prev) => prev.filter((_, idx) => idx !== index))
  }

  // 4. Continuar al formulario de contacto (Paso 2 -> Paso 3)
  const handleIrAContacto = () => {
    if (carrito.length === 0) return
    irAPaso(3)
  }

  // 5. Confirmar Pedido (Paso 3 -> Paso 4)
  const handleConfirmarPedido = async (datos) => {
    setIsEnviando(true)
    setErrorEnvio(null)
    setDatosCliente(datos)

    try {
      const totalPiezas = carrito.reduce((acc, it) => acc + it.cantidad, 0)
      const totalPagar = carrito.reduce((acc, it) => acc + it.subtotal, 0)

      const respuesta = await enviarPedido({
        iglesiaId: iglesiaSeleccionada?.id,
        iglesiaNombre: iglesiaSeleccionada?.nombre,
        cliente: datos,
        carrito,
        totalPagar,
        totalPiezas,
        idempotencyKey: idempotencyKeyRef.current
      })

      setPedidoConfirmado(respuesta)
      // Reemplaza la entrada del formulario: no queda un paso al cual regresar para enviarlo otra vez
      history.replaceState({ paso: 4 }, '')
      setPasoActual(4)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      console.error('Error al procesar pedido:', err)
      setErrorEnvio(err.message || 'Ocurrió un error al registrar tu pedido.')
    } finally {
      setIsEnviando(false)
    }
  }

  // 6. Nuevo Pedido (Reset completo -> vuelve a pantalla previa de iglesia)
  const handleNuevoPedido = () => {
    idempotencyKeyRef.current = generarUUID()
    setIglesiaSeleccionada(null)
    setMinisterioSeleccionado(null)
    setCarrito([])
    setDatosCliente(null)
    setPedidoConfirmado(null)
    setErrorEnvio(null)
    irAPaso(0)
  }

  const handleInicioNavbar = () => {
    if (pedidoConfirmado || carrito.length === 0) return handleNuevoPedido()
    irAPaso(0)
  }

  const totalArticulos = carrito.reduce((acc, it) => acc + it.cantidad, 0)

  return (
    <div className="relative min-h-screen flex flex-col bg-[#faf7f2] text-[#24201c] texture-paper selection:bg-[#cbd9b0] selection:text-[#49582b]">
      {/* Marca de agua fija de fondo según la iglesia elegida (sin logo en la pantalla inicial) */}
      {pasoActual > 0 && iglesiaSeleccionada?.logo && (
        <div
          key={iglesiaSeleccionada.logo}
          className="pointer-events-none absolute inset-0 flex items-center justify-center z-0 select-none overflow-hidden animate-watermark-in"
          aria-hidden="true"
        >
          <img
            src={iglesiaSeleccionada.logo}
            alt=""
            className="w-[520px] sm:w-[740px] max-w-[92vw] opacity-[0.13] sm:opacity-[0.16] contrast-105 object-contain drop-shadow-sm"
          />
        </div>
      )}

      {/* Barra de Navegación Superior */}
      <Navbar
        pasoActual={pasoActual}
        iglesia={iglesiaSeleccionada}
        totalArticulos={totalArticulos}
        onAbrirCarrito={() => {
          history.pushState({ ...history.state, carrito: true }, '')
          setCarritoDrawerAbierto(true)
        }}
        onReiniciar={handleInicioNavbar}
      />

      {/* Indicador de Pasos Editorial (oculto en la pantalla previa de selección de iglesia) */}
      {pasoActual > 0 && (
        <nav aria-label="Progreso del pedido" className="no-imprimir bg-white/60 backdrop-blur-sm border-b border-stone-200/60 py-2.5 px-4 relative z-10 animate-fade-in">
          <div className="max-w-xl mx-auto flex items-center justify-between text-xs font-semibold text-[#5c554e]/60">
            {PASOS.map((nombre, i) => {
              const alcanzado = pasoActual >= i + 1
              return (
                <React.Fragment key={nombre}>
                  {i > 0 && <span className="text-stone-300">──</span>}
                  <div className={`flex items-center gap-1.5 transition-colors ${alcanzado ? 'text-[#49582b] font-bold' : ''}`}>
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center font-display text-[11px] transition-all ${alcanzado ? 'bg-[#49582b] text-white font-bold' : 'bg-stone-200 text-[#5c554e]'}`}>
                      {i + 1}
                    </span>
                    <span className="hidden sm:inline font-sans">{nombre}</span>
                  </div>
                </React.Fragment>
              )
            })}
          </div>
        </nav>
      )}

      {/* Contenido Principal según Paso */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-6 relative z-10">
        <PantallaDeRespaldo folio={pedidoConfirmado?.folio}>
          <ContenidoPaso
            pasoActual={pasoActual}
            iglesia={iglesiaSeleccionada}
            ministerio={ministerioSeleccionado}
            carrito={carrito}
            totalArticulos={totalArticulos}
            datosCliente={datosCliente}
            pedidoConfirmado={pedidoConfirmado}
            isEnviando={isEnviando}
            errorEnvio={errorEnvio}
            onSeleccionarIglesia={handleSeleccionarIglesia}
            onSeleccionarMinisterio={handleSeleccionarMinisterio}
            onCambiarIglesia={() => regresarAPaso(0)}
            onCambiarMinisterio={() => regresarAPaso(1)}
            onAgregarAlCarrito={handleAgregarAlCarrito}
            onIrAContacto={handleIrAContacto}
            onRegresarAConfigurar={() => regresarAPaso(2)}
            onConfirmarPedido={handleConfirmarPedido}
            onNuevoPedido={handleNuevoPedido}
          />
        </PantallaDeRespaldo>
      </main>

      {/* Carrito Lateral / Drawer */}
      <CarritoDrawer
        isOpen={carritoDrawerAbierto}
        onClose={() => history.back()}
        carrito={carrito}
        onEliminar={handleEliminarDelCarrito}
        onContinuar={() => {
          // Sin history.back(): irAPaso reemplaza la entrada del carrito, y el popstate tardío no regresa al paso anterior
          setCarritoDrawerAbierto(false)
          if (pasoActual === 3) return history.back() // ya está en sus datos: solo se cierra el carrito
          handleIrAContacto()
        }}
      />

      {carrito.length === 0 && (
        <footer className="no-imprimir py-8 px-4 text-center text-xs text-[#5c554e] font-sans relative z-10">
          <p className="font-display font-semibold text-[#49582b] text-sm">
            {iglesiaSeleccionada?.nombre || 'Iglesia Bautista Ciudad Caucel · Iglesia Bautista Mérida Norte'}
          </p>
          <p className="mt-1">Sistema de registro y uniformes · Mérida, Yucatán</p>
        </footer>
      )}
    </div>
  )
}
