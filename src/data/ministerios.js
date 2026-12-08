export const PRECIO_BASE = 290
export const PRECIO_BASE_CAMISA = 499
export const RECARGO_PLUS = 30
export const MARCAS_VALIDAS = ['PREZENZA', 'BE FRESH']

export const IGLESIAS = [
  {
    id: 'ibcc',
    nombre: 'Iglesia Bautista Ciudad Caucel',
    siglas: 'IBCC',
    logo: '/logo_ibcc.webp',
    descripcion: 'Miembros, Niños, Media, Universitarios y Ujieres'
  },
  {
    id: 'ibmn',
    nombre: 'Iglesia Bautista Mérida Norte',
    siglas: 'IBMN',
    logo: '/logo_ibmn.webp',
    descripcion: 'Ministerio de Ujieres'
  }
]

// Límites del pedido: los aplican el servidor (api/pedidos.js) y la interfaz
export const LIMITES = {
  nombre: 150,
  notas: 250,
  cantidadPorRenglon: 50,
  renglones: 30
}
const TALLAS_PLUS = ['2XL', '3XL', '4XL', '5XL']

const TALLAS_PREZENZA = ['XCH', 'CH', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL']
const TALLAS_BE_FRESH = ['XCH', 'CH', 'M', 'L', 'XL', '2XL', '3XL']
const TELA_PREZENZA = '100% Poliéster (200/210g) con tapacostura combinada, cuello y mangas con cárdigan'
const TELA_BE_FRESH =
  'Camisa de corte confort confeccionada 100% en poliéster, suave al tacto, ligera y durable, con detalle de bies de color y botones a tono'
const DECORADO_ESCUDO = 'Prenda lisa con bordado, al frente tipo escudo'
const DECORADO_CAMISA = 'Camisa manga larga con bordado al frente'

export const esTallaPlus = (talla) => TALLAS_PLUS.includes(talla)

/**
 * Calcula el precio unitario según la talla y el precio base de la prenda:
 * Tallas 2XL a 5XL tienen un recargo de +$30 por consumo de tela.
 * Tallas estándar (XCH, CH, M, L, XL) cuestan el precio base ($290 polo / $499 camisa).
 */
export function calcularPrecioUnitario(talla, precioBase = PRECIO_BASE) {
  if (esTallaPlus(talla)) {
    return precioBase + RECARGO_PLUS
  }
  return precioBase
}

/**
 * Resuelve los atributos efectivos de una prenda cuando un color define
 * marca, tallas, precio base o ficha técnica distintos a los del ministerio.
 */
export function datosPrenda(ministerio, color = {}) {
  return {
    marca: color.marca ?? ministerio.marca,
    tallas: color.tallas ?? ministerio.tallas,
    precioBase: color.precioBase ?? ministerio.precioBase ?? PRECIO_BASE,
    tipoPrenda: color.tipoPrenda ?? ministerio.tipoPrenda ?? 'Polo',
    tela: color.tela ?? ministerio.tela,
    decorado: color.decorado ?? ministerio.decorado
  }
}

export const GUIAS_MEDIDAS = {
  PREZENZA: {
    marca: 'PREZENZA',
    descripcion: 'Polo 100% Poliéster (200/210g), cuello y manga cárdigan, bies de color',
    caballero: {
      columnas: ['Talla', 'Largo', 'Ancho'],
      campos: ['largo', 'ancho'],
      filas: [
        { talla: 'XCH', largo: '69 cm', ancho: '53 cm' },
        { talla: 'CH', largo: '71 cm', ancho: '56 cm' },
        { talla: 'M', largo: '73 cm', ancho: '59 cm' },
        { talla: 'L', largo: '75 cm', ancho: '62 cm' },
        { talla: 'XL', largo: '77 cm', ancho: '65 cm' },
        { talla: '2XL', largo: '79 cm', ancho: '68 cm', recargo: true },
        { talla: '3XL', largo: '81 cm', ancho: '71 cm', recargo: true },
        { talla: '4XL', largo: '83 cm', ancho: '74 cm', recargo: true },
        { talla: '5XL', largo: '85 cm', ancho: '76 cm', recargo: true },
      ]
    },
    dama: {
      columnas: ['Talla', 'Largo', 'Ancho'],
      campos: ['largo', 'ancho'],
      filas: [
        { talla: 'XCH', largo: '61 cm', ancho: '46 cm' },
        { talla: 'CH', largo: '62 cm', ancho: '48 cm' },
        { talla: 'M', largo: '63 cm', ancho: '50 cm' },
        { talla: 'L', largo: '64 cm', ancho: '52 cm' },
        { talla: 'XL', largo: '65 cm', ancho: '54 cm' },
        { talla: '2XL', largo: '66 cm', ancho: '56 cm', recargo: true },
        { talla: '3XL', largo: '67 cm', ancho: '58 cm', recargo: true },
        { talla: '4XL', largo: '68 cm', ancho: '60 cm', recargo: true },
        { talla: '5XL', largo: '69 cm', ancho: '62 cm', recargo: true },
      ]
    }
  },
  'BE FRESH': {
    marca: 'BE FRESH',
    descripcion: 'Camisa manga larga corte confort, 100% Poliéster, detalle de bies de color y botones a tono',
    caballero: {
      columnas: ['Talla', 'Ancho pecho', 'Ancho ruedo', 'Largo manga', 'Ancho puño'],
      campos: ['pecho', 'ruedo', 'manga', 'puno'],
      filas: [
        { talla: 'XCH', pecho: '58 cm', ruedo: '53 cm', manga: '61 cm', puno: '6.5 cm' },
        { talla: 'CH', pecho: '60.5 cm', ruedo: '55.5 cm', manga: '61.5 cm', puno: '6.5 cm' },
        { talla: 'M', pecho: '63 cm', ruedo: '58 cm', manga: '62 cm', puno: '6.5 cm' },
        { talla: 'L', pecho: '65.5 cm', ruedo: '60.5 cm', manga: '62.5 cm', puno: '6.5 cm' },
        { talla: 'XL', pecho: '68 cm', ruedo: '63 cm', manga: '63 cm', puno: '6.5 cm' },
        { talla: '2XL', pecho: '70.5 cm', ruedo: '65.5 cm', manga: '63.5 cm', puno: '6.5 cm', recargo: true },
        { talla: '3XL', pecho: '73 cm', ruedo: '68 cm', manga: '63.5 cm', puno: '6.5 cm', recargo: true },
      ]
    }
  }
}

export const MINISTERIOS = [
  // 1. IBCC Miembros (Primero en el orden)
  {
    id: 'miembros',
    iglesiaId: 'ibcc',
    nombre: 'IBCC Miembros',
    lema: 'Playera para toda la congregación',
    marca: 'PREZENZA',
    colorPrincipal: '#65a30d',
    colorPastel: '#f5f9ee',
    colorBorde: '#84cc16',
    colorBadge: '#4d7c0f',
    colorTexto: '#365314',
    colorNombre: 'Verde Limón',
    cortes: ['caballero', 'dama'],
    colores: [
      {
        id: 'verde_limon',
        nombre: 'Verde Limón',
        hex: '#65a30d',
        imgManiquiCaballero: '/fotos/molde_maniqui_limon.webp',
        imgManiquiDama: '/fotos/molde_maniqui_dama_limon.webp',
        badge: 'Congregacional',
        cortes: ['caballero', 'dama']
      }
    ],
    tallas: { caballero: TALLAS_PREZENZA, dama: TALLAS_PREZENZA },
    tela: TELA_PREZENZA,
    decorado: DECORADO_ESCUDO
  },
  // 2. Ministerio de Niños
  {
    id: 'ninos',
    iglesiaId: 'ibcc',
    nombre: 'Ministerio de Niños',
    lema: 'Servidores de Niños y Escuela Dominical',
    marca: 'PREZENZA',
    colorPrincipal: '#2d6a4f',
    colorPastel: '#edf7f2',
    colorBorde: '#84cca5',
    colorBadge: '#2d6a4f',
    colorTexto: '#1b4332',
    colorNombre: 'Verde Limón y Menta',
    cortes: ['caballero', 'dama'],
    colores: [
      {
        id: 'verde_limon',
        nombre: 'Verde Limón',
        hex: '#65a30d',
        imgManiquiCaballero: '/fotos/molde_maniqui_limon.webp',
        imgManiquiDama: '/fotos/molde_maniqui_dama_limon.webp',
        badge: 'Oficial (Dama y Caballero)',
        cortes: ['caballero', 'dama']
      },
      {
        id: 'menta',
        nombre: 'Menta',
        hex: '#52b788',
        imgManiquiCaballero: '/fotos/molde_maniqui_caballero_menta.webp',
        imgManiquiDama: '/fotos/molde_maniqui_dama_menta.webp',
        badge: 'Oficial (Dama y Caballero)',
        cortes: ['caballero', 'dama']
      }
    ],
    tallas: { caballero: TALLAS_PREZENZA, dama: TALLAS_PREZENZA },
    tela: TELA_PREZENZA,
    decorado: DECORADO_ESCUDO
  },
  // 3. Ministerio de Media
  {
    id: 'media',
    iglesiaId: 'ibcc',
    nombre: 'Ministerio de Media',
    lema: 'Producción, Audio, Video y Transmisiones',
    marca: 'PREZENZA',
    colorPrincipal: '#18181b',
    colorPastel: '#f4f4f5',
    colorBorde: '#71717a',
    colorBadge: '#18181b',
    colorTexto: '#18181b',
    colorNombre: 'Negro',
    cortes: ['caballero', 'dama'],
    colores: [
      {
        id: 'negro',
        nombre: 'Negro',
        hex: '#18181b',
        imgManiquiCaballero: '/fotos/molde_maniqui_negro.webp',
        imgManiquiDama: '/fotos/molde_maniqui_dama_negro.webp',
        badge: 'Oficial',
        cortes: ['caballero', 'dama']
      }
    ],
    tallas: { caballero: TALLAS_PREZENZA, dama: TALLAS_PREZENZA },
    tela: TELA_PREZENZA,
    decorado: DECORADO_ESCUDO
  },
  // 4. Ministerio de Universitarios
  {
    id: 'universitarios',
    iglesiaId: 'ibcc',
    nombre: 'Ministerio de Universitarios',
    lema: 'Jóvenes Universitarios y de +18',
    marca: 'PREZENZA',
    colorPrincipal: '#6B1B0B',
    colorPastel: '#fdf2f2',
    colorBorde: '#f0b4b4',
    colorBadge: '#6B1B0B',
    colorTexto: '#7a2e30',
    colorNombre: 'Rojo Vino',
    cortes: ['caballero', 'dama'],
    colores: [
      {
        id: 'rojo_vino',
        nombre: 'Rojo Vino',
        hex: '#6B1B0B',
        imgManiquiCaballero: '/fotos/molde_maniqui_vino.webp',
        imgManiquiDama: '/fotos/molde_maniqui_dama_vino.webp',
        badge: 'Oficial',
        cortes: ['caballero', 'dama']
      }
    ],
    tallas: { caballero: TALLAS_PREZENZA, dama: TALLAS_PREZENZA },
    tela: TELA_PREZENZA,
    decorado: DECORADO_ESCUDO
  },
  // 5. Ministerio de Ujieres - Iglesia Bautista Ciudad Caucel (Solo Caballeros)
  {
    id: 'ujieres',
    iglesiaId: 'ibcc',
    nombre: 'Ministerio de Ujieres',
    lema: 'Recepción, Bienvenida y Orden en Servicios',
    marca: 'PREZENZA',
    colorPrincipal: '#1b4332',
    colorPastel: '#edf5f0',
    colorBorde: '#2d6a4f',
    colorBadge: '#1b4332',
    colorTexto: '#1b4332',
    colorNombre: 'Verde Botella',
    cortes: ['caballero'], // Solo caballeros
    colores: [
      {
        id: 'verde_botella',
        nombre: 'Verde Botella',
        hex: '#1b4332',
        imgManiquiCaballero: '/fotos/molde_maniqui_verde.webp',
        badge: 'Oficial',
        cortes: ['caballero']
      }
    ],
    tallas: {
      caballero: TALLAS_PREZENZA
      // Sin corte dama por ser exclusivo de caballeros
    },
    tela: TELA_PREZENZA,
    decorado: DECORADO_ESCUDO
  },
  // 6. Ministerio de Ujieres - Iglesia Bautista Mérida Norte (Solo Caballeros, Camisa BE FRESH)
  {
    id: 'ujieres_merida_norte',
    iglesiaId: 'ibmn',
    nombre: 'Ministerio de Ujieres',
    lema: 'Recepción, Bienvenida y Orden en Servicios',
    marca: 'BE FRESH',
    tipoPrenda: 'Camisa',
    precioBase: PRECIO_BASE_CAMISA,
    colorPrincipal: '#334155',
    colorPastel: '#f8fafc',
    colorBorde: '#cbd5e1',
    colorBadge: '#334155',
    colorTexto: '#1e293b',
    colorNombre: 'Blanco',
    cortes: ['caballero'], // Solo caballeros
    colores: [
      {
        id: 'blanco',
        nombre: 'Blanco',
        hex: '#f8fafc',
        imgManiquiCaballero: '/fotos/molde_maniqui_blanco_ujieres_norte.webp',
        badge: 'Oficial',
        cortes: ['caballero']
      }
    ],
    tallas: {
      caballero: TALLAS_BE_FRESH
      // Sin corte dama por ser exclusivo de caballeros
    },
    tela: TELA_BE_FRESH,
    decorado: DECORADO_CAMISA
  }
]
