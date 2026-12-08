import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { instruccionesPago } from './instruccionesPago'

export function generarTicketPDF({ iglesiaNombre, pedido, cliente, carrito, totalPagar, totalPiezas }) {
  const doc = new jsPDF({ unit: 'mm', format: 'letter' })
  const anchoPagina = doc.internal.pageSize.getWidth()
  const margen = 16
  const centro = anchoPagina / 2
  const nombreIglesia = iglesiaNombre || pedido.iglesiaNombre || 'Iglesia Bautista Ciudad Caucel'

  // 1. Encabezado Verde Olivo Institucional (Logo IBCC)
  doc.setFillColor(73, 88, 43) // Verde Institucional Logo IBCC #49582b
  doc.rect(0, 0, anchoPagina, 26, 'F')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.setTextColor(255, 255, 255)
  doc.text(nombreIglesia.toUpperCase(), centro, 11, { align: 'center' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(237, 242, 228) // Verde salvia suave
  doc.text(`COMPROBANTE DE PEDIDO DE UNIFORMES ${new Date(pedido.fecha).getFullYear()}`, centro, 17, { align: 'center' })

  doc.setFontSize(8)
  doc.setTextColor(255, 255, 255)
  doc.text('Mérida, Yucatán', centro, 22, { align: 'center' })

  // 2. Caja de Folio Destacado Minimalista
  const yCajaFolio = 31
  doc.setDrawColor(73, 88, 43) // Borde Verde Institucional
  doc.setFillColor(242, 245, 235) // Fondo blanco sutil verdoso
  doc.setLineWidth(0.6)
  doc.roundedRect(margen, yCajaFolio, anchoPagina - margen * 2, 20, 2, 2, 'FD')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.5)
  doc.setTextColor(73, 88, 43)
  doc.text('NÚMERO DE FOLIO', centro, yCajaFolio + 6, { align: 'center' })

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.setTextColor(73, 88, 43)
  doc.text(pedido.folio, centro, yCajaFolio + 15, { align: 'center' })

  // 3. Datos del Solicitante y Registro
  const yDatos = 57
  doc.setFontSize(8.5)
  doc.setTextColor(71, 85, 105)

  const colDerecha = anchoPagina - margen - 65
  doc.setFont('helvetica', 'bold')
  doc.text('DATOS DEL SOLICITANTE:', margen, yDatos)
  doc.setFont('helvetica', 'normal')
  // Nombre (hasta 150) y notas (hasta 250) se parten en renglones para no salirse de la hoja
  let yIzquierda = yDatos + 5
  const escribir = (texto, ancho) => {
    const lineas = doc.splitTextToSize(texto, ancho)
    doc.text(lineas, margen, yIzquierda)
    yIzquierda += lineas.length * 4 + 1
  }
  const anchoIzquierda = colDerecha - margen - 4
  escribir(`Nombre: ${cliente.nombre}`, anchoIzquierda)
  escribir(`Iglesia: ${nombreIglesia}`, anchoIzquierda)
  escribir(`Teléfono: ${cliente.telefono}`, anchoIzquierda)
  escribir(`Método de pago: ${cliente.metodoPago || '—'}`, anchoIzquierda)
  if (cliente.notas) {
    escribir(`Notas: ${cliente.notas}`, anchoPagina - margen * 2)
  }

  doc.setFont('helvetica', 'bold')
  doc.text('DETALLES DE REGISTRO:', colDerecha, yDatos)
  doc.setFont('helvetica', 'normal')
  doc.text(`Fecha: ${new Date(pedido.fecha).toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' })}`, colDerecha, yDatos + 5)
  doc.text(`Hora: ${new Date(pedido.fecha).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}`, colDerecha, yDatos + 10)
  doc.text(`Estatus: Pendiente de Liquidación`, colDerecha, yDatos + 15)

  // 4. Tabla de Prendas (AutoTable)
  const yTabla = Math.max(yIzquierda, yDatos + 20) + 3
  const cuerpoTabla = carrito.map((item, index) => [
    index + 1,
    `${item.tipoPrenda || 'Polo'} ${item.ministerioNombre}`,
    item.colorNombre,
    item.corte === 'caballero' ? 'Caballero' : 'Dama',
    item.talla,
    item.cantidad,
    `$${item.precioUnitario} MXN`,
    `$${item.subtotal} MXN`
  ])

  autoTable(doc, {
    startY: yTabla,
    head: [['#', 'Ministerio / Prenda', 'Color', 'Corte', 'Talla', 'Cant.', 'Precio Unit.', 'Subtotal']],
    body: cuerpoTabla,
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: 2.5,
      textColor: [20, 30, 25],
      lineColor: [226, 232, 240]
    },
    headStyles: {
      fillColor: [73, 88, 43], // Verde Institucional Logo IBCC
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center'
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 8 },
      1: { cellWidth: 46 },
      2: { cellWidth: 26 },
      3: { halign: 'center', cellWidth: 22 },
      4: { halign: 'center', cellWidth: 16, fontStyle: 'bold' },
      5: { halign: 'center', cellWidth: 14 },
      6: { halign: 'right', cellWidth: 26 },
      7: { halign: 'right', cellWidth: 26, fontStyle: 'bold' }
    },
    margin: { left: margen, right: margen }
  })

  // 5. Total a Liquidar
  const finalY = doc.lastAutoTable.finalY + 6
  doc.setDrawColor(226, 232, 240)
  doc.setFillColor(248, 250, 249)
  doc.roundedRect(anchoPagina - margen - 80, finalY, 80, 18, 2, 2, 'FD')

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(100, 116, 139)
  doc.text(`Total de prendas: ${totalPiezas}`, anchoPagina - margen - 74, finalY + 6)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10.5)
  doc.setTextColor(73, 88, 43)
  doc.text(`TOTAL A LIQUIDAR:`, anchoPagina - margen - 74, finalY + 13)

  doc.setFontSize(12.5)
  doc.setTextColor(73, 88, 43)
  doc.text(`$${totalPagar} MXN`, anchoPagina - margen - 6, finalY + 13, { align: 'right' })

  // 6. Cómo pagar (mismas instrucciones que el comprobante en pantalla)
  const instrucciones = instruccionesPago({
    metodoPago: cliente.metodoPago,
    nombre: cliente.nombre,
    folio: pedido.folio,
    totalPagar
  })
  const anchoCaja = anchoPagina - margen * 2
  const anchoTexto = anchoCaja - 8
  const INTERLINEA = 4.5

  // Bloques a dibujar: texto envuelto (intro o paso numerado) y filas de datos
  const pasosPdf = instrucciones.pasos.filter((p) => !p.soloPantalla)
  doc.setFontSize(9)
  const bloques = []
  if (instrucciones.intro) {
    bloques.push({ tipo: 'texto', lineas: doc.splitTextToSize(instrucciones.intro, anchoTexto) })
  }
  pasosPdf.forEach((paso, i) => {
    bloques.push({
      tipo: 'paso',
      lineas: doc.splitTextToSize(`${i + 1}. ${paso.texto}`, anchoTexto)
    })
    ;(paso.datos || []).forEach((d) => bloques.push({ tipo: 'dato', dato: d }))
  })

  const altoBloque = (b) => (b.tipo === 'dato' ? 6 : b.lineas.length * INTERLINEA + 2)
  const altoCaja = 13 + bloques.reduce((acc, b) => acc + altoBloque(b), 0) + 2

  let yInstrucciones = finalY + 24
  if (yInstrucciones + altoCaja > doc.internal.pageSize.getHeight() - margen) {
    doc.addPage()
    yInstrucciones = margen
  }

  doc.setDrawColor(73, 88, 43)
  doc.setFillColor(250, 247, 242)
  doc.roundedRect(margen, yInstrucciones, anchoCaja, altoCaja, 2, 2, 'FD')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(73, 88, 43)
  doc.text(instrucciones.titulo, margen + 4, yInstrucciones + 7)

  let y = yInstrucciones + 13
  doc.setFontSize(9)
  bloques.forEach((b) => {
    if (b.tipo === 'dato') {
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(73, 88, 43)
      doc.text(`${b.dato.etiqueta}:`, margen + 8, y)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(30, 41, 59)
      doc.text(String(b.dato.valor), margen + 38, y)
    } else {
      doc.setFont('helvetica', b.tipo === 'paso' ? 'bold' : 'normal')
      doc.setTextColor(30, 41, 59)
      doc.text(b.lineas, margen + 4, y)
    }
    y += altoBloque(b)
  })

  const nombreArchivo = `Comprobante_${pedido.folio || 'IBCC'}.pdf`
  doc.save(nombreArchivo)
}
