import { describe, it, expect } from 'vitest'
import {
  calcularPrecioUnitario,
  datosPrenda,
  IGLESIAS,
  MINISTERIOS,
  GUIAS_MEDIDAS,
  MARCAS_VALIDAS,
  PRECIO_BASE,
  PRECIO_BASE_CAMISA,
  RECARGO_PLUS
} from './ministerios'

function filaGuia(marca, corte, talla) {
  return GUIAS_MEDIDAS[marca][corte].filas.find((f) => f.talla === talla)
}

describe('Reglas de Negocio - Ministerios y Precios IBCC', () => {
  it('aplica precio base ($290) para tallas estándar', () => {
    expect(calcularPrecioUnitario('XCH')).toBe(PRECIO_BASE)
    expect(calcularPrecioUnitario('CH')).toBe(PRECIO_BASE)
    expect(calcularPrecioUnitario('M')).toBe(PRECIO_BASE)
    expect(calcularPrecioUnitario('L')).toBe(PRECIO_BASE)
    expect(calcularPrecioUnitario('XL')).toBe(PRECIO_BASE)
  })

  it('aplica recargo de +$30 ($320) para tallas 2XL y 3XL', () => {
    expect(calcularPrecioUnitario('2XL')).toBe(PRECIO_BASE + RECARGO_PLUS)
    expect(calcularPrecioUnitario('3XL')).toBe(PRECIO_BASE + RECARGO_PLUS)
  })

  it('aplica el mismo recargo ($320) a las tallas 4XL y 5XL', () => {
    expect(calcularPrecioUnitario('4XL')).toBe(PRECIO_BASE + RECARGO_PLUS)
    expect(calcularPrecioUnitario('5XL')).toBe(PRECIO_BASE + RECARGO_PLUS)
  })

  it('define las iglesias Ciudad Caucel (IBCC) y Mérida Norte (IBMN) con sus ministerios y logos asignados', () => {
    expect(IGLESIAS.map((i) => i.id)).toEqual(['ibcc', 'ibmn'])
    expect(IGLESIAS.map((i) => i.nombre)).toEqual([
      'Iglesia Bautista Ciudad Caucel',
      'Iglesia Bautista Mérida Norte'
    ])
    expect(IGLESIAS.map((i) => i.logo)).toEqual(['/logo_ibcc.webp', '/logo_ibmn.webp'])
    expect(MINISTERIOS.filter((m) => m.iglesiaId === 'ibcc').map((m) => m.id)).toEqual([
      'miembros',
      'ninos',
      'media',
      'universitarios',
      'ujieres'
    ])
    expect(MINISTERIOS.filter((m) => m.iglesiaId === 'ibmn').map((m) => m.id)).toEqual([
      'ujieres_merida_norte'
    ])
  })

  it('todos los ministerios de IBCC usan marca PREZENZA y ofrecen tallas XCH a 5XL en sus cortes disponibles', () => {
    const tallasCompletas = ['XCH', 'CH', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL']
    for (const min of MINISTERIOS.filter((m) => m.iglesiaId === 'ibcc')) {
      expect(min.marca).toBe('PREZENZA')
      expect(min.tallas.caballero).toEqual(tallasCompletas)
      if (min.cortes.includes('dama')) {
        expect(min.tallas.dama).toEqual(tallasCompletas)
      }
    }
  })

  it('valida que IBCC Miembros sea el primer ministerio en el orden de visualización', () => {
    expect(MINISTERIOS[0].id).toBe('miembros')
    expect(MINISTERIOS[0].nombre).toBe('IBCC Miembros')
    expect(MINISTERIOS[1].id).toBe('ninos')
    expect(MINISTERIOS[2].id).toBe('media')
    expect(MINISTERIOS[3].id).toBe('universitarios')
    expect(MINISTERIOS[4].id).toBe('ujieres')
  })

  it('valida que en el ministerio de Niños el color Menta esté disponible en Dama y Caballero con maniquí de caballero', () => {
    const ninos = MINISTERIOS.find(m => m.id === 'ninos')
    const menta = ninos.colores.find(c => c.id === 'menta')
    expect(menta).toBeDefined()
    expect(menta.cortes).toEqual(['caballero', 'dama'])
    expect(menta.badge).toBe('Oficial (Dama y Caballero)')
    expect(menta.imgManiquiDama).toBe('/fotos/molde_maniqui_dama_menta.webp')
    expect(menta.imgManiquiCaballero).toBe('/fotos/molde_maniqui_caballero_menta.webp')
    expect(menta.imgCaballero).toBeUndefined()

    // Verde Limón oficial para Niños
    const limon = ninos.colores.find(c => c.id === 'verde_limon')
    expect(limon).toBeDefined()
    expect(limon.cortes).toEqual(['caballero', 'dama'])
  })

  it('aplica precio base ($499) y recargo de +$30 ($529) en camisa BE FRESH en límites XL, 2XL y 3XL', () => {
    expect(PRECIO_BASE_CAMISA).toBe(499)
    expect(calcularPrecioUnitario('XCH', PRECIO_BASE_CAMISA)).toBe(499)
    expect(calcularPrecioUnitario('XL', PRECIO_BASE_CAMISA)).toBe(499)
    expect(calcularPrecioUnitario('2XL', PRECIO_BASE_CAMISA)).toBe(529)
    expect(calcularPrecioUnitario('3XL', PRECIO_BASE_CAMISA)).toBe(529)
  })

  it('separa Ujieres de Caucel (Polo PREZENZA Verde Botella) y Ujieres de Mérida Norte (Camisa BE FRESH Blanco) solo en Caballero', () => {
    const ujieresCaucel = MINISTERIOS.find((m) => m.id === 'ujieres')
    expect(ujieresCaucel).toBeDefined()
    expect(ujieresCaucel.iglesiaId).toBe('ibcc')
    expect(ujieresCaucel.cortes).toEqual(['caballero'])
    expect(ujieresCaucel.colorNombre).toBe('Verde Botella')
    expect(ujieresCaucel.tallas.dama).toBeUndefined()
    expect(ujieresCaucel.colores).toHaveLength(1)

    const caucel = ujieresCaucel.colores[0]
    expect(caucel.id).toBe('verde_botella')
    expect(caucel.nombre).toBe('Verde Botella')
    const prendaCaucel = datosPrenda(ujieresCaucel, caucel)
    expect(prendaCaucel.marca).toBe('PREZENZA')
    expect(prendaCaucel.tipoPrenda).toBe('Polo')
    expect(prendaCaucel.precioBase).toBe(PRECIO_BASE)

    const ujieresNorte = MINISTERIOS.find((m) => m.id === 'ujieres_merida_norte')
    expect(ujieresNorte).toBeDefined()
    expect(ujieresNorte.iglesiaId).toBe('ibmn')
    expect(ujieresNorte.nombre).toBe('Ministerio de Ujieres')
    expect(ujieresNorte.cortes).toEqual(['caballero'])
    expect(ujieresNorte.colorNombre).toBe('Blanco')
    expect(ujieresNorte.tallas.dama).toBeUndefined()
    expect(ujieresNorte.colores).toHaveLength(1)

    const blanco = ujieresNorte.colores[0]
    expect(blanco.id).toBe('blanco')
    expect(blanco.nombre).toBe('Blanco')
    expect(blanco.cortes).toEqual(['caballero'])
    expect(blanco.imgManiquiCaballero).toBe('/fotos/molde_maniqui_blanco_ujieres_norte.webp')

    const prendaNorte = datosPrenda(ujieresNorte, blanco)
    expect(prendaNorte.marca).toBe('BE FRESH')
    expect(prendaNorte.tipoPrenda).toBe('Camisa')
    expect(prendaNorte.precioBase).toBe(PRECIO_BASE_CAMISA)
    expect(prendaNorte.tela).toMatch(/100% en poliéster/i)
    expect(prendaNorte.decorado).toMatch(/bordado/i)
    expect(prendaNorte.tallas.caballero).toEqual(['XCH', 'CH', 'M', 'L', 'XL', '2XL', '3XL'])
    expect(prendaNorte.tallas.caballero.includes('2XCH')).toBe(false)
    expect(prendaNorte.tallas.caballero.includes('4XL')).toBe(false)
    expect(prendaNorte.tallas.dama).toBeUndefined()
  })

  it('valida que Universitarios use marca PREZENZA, maniquíes rojo vino, modelos reales y límites XCH a 5XL', () => {
    const univ = MINISTERIOS.find(m => m.id === 'universitarios')
    expect(univ).toBeDefined()
    expect(univ.marca).toBe('PREZENZA')
    expect(univ.colorPrincipal).toBe('#6B1B0B')
    expect(univ.colorNombre).toBe('Rojo Vino')
    expect(univ.tela).toMatch(/100% Poliéster \(200\/210g\)/)
    expect(univ.tallas.dama).toEqual(['XCH', 'CH', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'])
    expect(univ.tallas.caballero).toEqual(['XCH', 'CH', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'])
    expect(univ.tallas.dama.includes('2XCH')).toBe(false)
    expect(univ.tallas.caballero.includes('6XL')).toBe(false)

    const col = univ.colores[0]
    expect(col.id).toBe('rojo_vino')
    expect(col.hex).toBe('#6B1B0B')
    expect(col.badge).toBe('Oficial')
    expect(col.badge).not.toMatch(/infinity/i)
    expect(col.imgManiquiCaballero).toBe('/fotos/molde_maniqui_vino.webp')
    expect(col.imgManiquiDama).toBe('/fotos/molde_maniqui_dama_vino.webp')
  })

  it('expone GUIAS_MEDIDAS exclusivamente para PREZENZA y BE FRESH (sin guía INFINITY)', () => {
    expect(MARCAS_VALIDAS).toEqual(['PREZENZA', 'BE FRESH'])
    expect(Object.keys(GUIAS_MEDIDAS)).toEqual(['PREZENZA', 'BE FRESH'])
    expect(GUIAS_MEDIDAS.INFINITY).toBeUndefined()
    expect(GUIAS_MEDIDAS.PREZENZA.caballero.filas).toHaveLength(9)
    expect(GUIAS_MEDIDAS.PREZENZA.dama.filas).toHaveLength(9)
    expect(GUIAS_MEDIDAS.PREZENZA.caballero.columnas).toEqual(['Talla', 'Largo', 'Ancho'])
    expect(GUIAS_MEDIDAS.PREZENZA.dama.columnas).toEqual(['Talla', 'Largo', 'Ancho'])
    expect(GUIAS_MEDIDAS['BE FRESH'].caballero.filas).toHaveLength(7)
    expect(GUIAS_MEDIDAS['BE FRESH'].dama).toBeUndefined()
    expect(GUIAS_MEDIDAS['BE FRESH'].caballero.columnas).toEqual([
      'Talla',
      'Ancho pecho',
      'Ancho ruedo',
      'Largo manga',
      'Ancho puño'
    ])
  })

  it('PREZENZA no incluye ruedo, manga ni puño y ya no deja 4XL/5XL por confirmar', () => {
    for (const corte of ['caballero', 'dama']) {
      expect(GUIAS_MEDIDAS.PREZENZA[corte].nota).toBeUndefined()
      for (const fila of GUIAS_MEDIDAS.PREZENZA[corte].filas) {
        expect(fila).not.toHaveProperty('ruedo')
        expect(fila).not.toHaveProperty('manga')
        expect(fila).not.toHaveProperty('puno')
        expect(fila).not.toHaveProperty('pecho')
        expect(fila).not.toHaveProperty('talle')
        expect(fila.largo).not.toBe('—')
        expect(fila.ancho).not.toBe('—')
      }
    }
  })

  it('publica medidas PREZENZA de caballero en los límites XL, 2XL, 3XL, 4XL y 5XL', () => {
    expect(filaGuia('PREZENZA', 'caballero', 'XCH')).toEqual({ talla: 'XCH', largo: '69 cm', ancho: '53 cm' })
    expect(filaGuia('PREZENZA', 'caballero', 'XL')).toEqual({ talla: 'XL', largo: '77 cm', ancho: '65 cm' })
    expect(filaGuia('PREZENZA', 'caballero', '2XL')).toEqual({ talla: '2XL', largo: '79 cm', ancho: '68 cm', recargo: true })
    expect(filaGuia('PREZENZA', 'caballero', '3XL')).toEqual({ talla: '3XL', largo: '81 cm', ancho: '71 cm', recargo: true })
    expect(filaGuia('PREZENZA', 'caballero', '4XL')).toEqual({ talla: '4XL', largo: '83 cm', ancho: '74 cm', recargo: true })
    expect(filaGuia('PREZENZA', 'caballero', '5XL')).toEqual({ talla: '5XL', largo: '85 cm', ancho: '76 cm', recargo: true })
  })

  it('publica medidas PREZENZA de dama en los límites XL, 2XL, 3XL, 4XL y 5XL', () => {
    expect(filaGuia('PREZENZA', 'dama', 'XCH')).toEqual({ talla: 'XCH', largo: '61 cm', ancho: '46 cm' })
    expect(filaGuia('PREZENZA', 'dama', 'XL')).toEqual({ talla: 'XL', largo: '65 cm', ancho: '54 cm' })
    expect(filaGuia('PREZENZA', 'dama', '2XL')).toEqual({ talla: '2XL', largo: '66 cm', ancho: '56 cm', recargo: true })
    expect(filaGuia('PREZENZA', 'dama', '3XL')).toEqual({ talla: '3XL', largo: '67 cm', ancho: '58 cm', recargo: true })
    expect(filaGuia('PREZENZA', 'dama', '4XL')).toEqual({ talla: '4XL', largo: '68 cm', ancho: '60 cm', recargo: true })
    expect(filaGuia('PREZENZA', 'dama', '5XL')).toEqual({ talla: '5XL', largo: '69 cm', ancho: '62 cm', recargo: true })
  })

  it('publica medidas BE FRESH de caballero en los límites XCH, XL, 2XL y 3XL', () => {
    expect(filaGuia('BE FRESH', 'caballero', 'XCH')).toEqual({
      talla: 'XCH',
      pecho: '58 cm',
      ruedo: '53 cm',
      manga: '61 cm',
      puno: '6.5 cm'
    })
    expect(filaGuia('BE FRESH', 'caballero', 'XL')).toEqual({
      talla: 'XL',
      pecho: '68 cm',
      ruedo: '63 cm',
      manga: '63 cm',
      puno: '6.5 cm'
    })
    expect(filaGuia('BE FRESH', 'caballero', '2XL')).toEqual({
      talla: '2XL',
      pecho: '70.5 cm',
      ruedo: '65.5 cm',
      manga: '63.5 cm',
      puno: '6.5 cm',
      recargo: true
    })
    expect(filaGuia('BE FRESH', 'caballero', '3XL')).toEqual({
      talla: '3XL',
      pecho: '73 cm',
      ruedo: '68 cm',
      manga: '63.5 cm',
      puno: '6.5 cm',
      recargo: true
    })
    expect(filaGuia('BE FRESH', 'caballero', '4XL')).toBeUndefined()
  })

  it('resuelve la guía de medidas de cada prenda del catálogo (PREZENZA y BE FRESH)', () => {
    for (const min of MINISTERIOS) {
      for (const col of min.colores) {
        const { marca } = datosPrenda(min, col)
        expect(GUIAS_MEDIDAS[marca]).toBeDefined()
        expect(GUIAS_MEDIDAS[marca].marca).toBe(marca)
      }
    }
  })
})
