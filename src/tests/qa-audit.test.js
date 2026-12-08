import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'
import {
  validarYCalcularPedido,
  filasParaGoogleSheets
} from '../../api/pedidos.js'
import {
  calcularPrecioUnitario,
  MINISTERIOS
} from '../data/ministerios.js'

describe('QA & Resilience Audit - Guantelete de Calidad IBCC', () => {
  const baseOrder = {
    idempotencyKey: 'qa-stress-session-uuid-999',
    cliente: {
      nombre: 'María del Carmen González-Pérez de la Santísima Trinidad',
      telefono: '9999887766',
      metodoPago: 'Transferencia',
      notas: 'Entrega prioritaria para servicio matutino con acentos: áéíóú ñ'
    },
    prendas: [
      {
        ministerioId: 'ninos',
        ministerioNombre: 'Ministerio de Niños',
        marca: 'PREZENZA',
        colorId: 'verde_limon',
        colorNombre: 'Verde Limón',
        corte: 'Caballero',
        talla: 'CH',
        cantidad: 1,
        precioUnitario: 290,
        subtotal: 290
      }
    ],
    totalPiezas: 1,
    totalPagar: 290
  }

  describe('1. Auditoría de Reglas de Negocio y Precios', () => {
    it('garantiza que tallas 2XL y 3XL sumen exactamente $320 ($290 + $30)', () => {
      expect(calcularPrecioUnitario('XCH')).toBe(290)
      expect(calcularPrecioUnitario('CH')).toBe(290)
      expect(calcularPrecioUnitario('M')).toBe(290)
      expect(calcularPrecioUnitario('L')).toBe(290)
      expect(calcularPrecioUnitario('XL')).toBe(290)
      expect(calcularPrecioUnitario('2XL')).toBe(320)
      expect(calcularPrecioUnitario('3XL')).toBe(320)

      const payloadMultiPlus = {
        ...baseOrder,
        prendas: [
          {
            ministerioId: 'miembros',
            ministerioNombre: 'IBCC Miembros',
            marca: 'PREZENZA',
            colorId: 'verde_limon',
            colorNombre: 'Verde Limón',
            corte: 'Caballero',
            talla: '2XL',
            cantidad: 2,
            precioUnitario: 320,
            subtotal: 640
          },
          {
            ministerioId: 'miembros',
            ministerioNombre: 'IBCC Miembros',
            marca: 'PREZENZA',
            colorId: 'verde_limon',
            colorNombre: 'Verde Limón',
            corte: 'Dama',
            talla: '3XL',
            cantidad: 1,
            precioUnitario: 320,
            subtotal: 320
          }
        ],
        totalPiezas: 3,
        totalPagar: 960
      }

      const res = validarYCalcularPedido(payloadMultiPlus)
      expect(res.valido).toBe(true)
      expect(res.totalPagarCalculado).toBe(960)
    })

    it('permite XCH a 5XL en Universitarios PREZENZA (Dama y Caballero) con frontera XL=$290 / 2XL=$320 y bloquea fuera de rango', () => {
      const ordenUniv = (corte, talla, precio) => ({
        ...baseOrder,
        prendas: [
          {
            ministerioId: 'universitarios',
            ministerioNombre: 'Ministerio de Universitarios',
            marca: 'PREZENZA',
            colorId: 'rojo_vino',
            colorNombre: 'Rojo Vino',
            corte,
            talla,
            cantidad: 1,
            precioUnitario: precio,
            subtotal: precio
          }
        ],
        totalPiezas: 1,
        totalPagar: precio
      })

      for (const corte of ['Dama', 'Caballero']) {
        expect(() => validarYCalcularPedido(ordenUniv(corte, '2XCH', 290))).toThrowError(/no está permitida/)
        expect(validarYCalcularPedido(ordenUniv(corte, 'XCH', 290)).valido).toBe(true)
        expect(validarYCalcularPedido(ordenUniv(corte, 'XL', 290)).valido).toBe(true)
        expect(validarYCalcularPedido(ordenUniv(corte, '2XL', 320)).valido).toBe(true)
        expect(validarYCalcularPedido(ordenUniv(corte, '4XL', 320)).valido).toBe(true)
        expect(validarYCalcularPedido(ordenUniv(corte, '5XL', 320)).valido).toBe(true)
        expect(() => validarYCalcularPedido(ordenUniv(corte, '6XL', 320))).toThrowError(/no está permitida/)
      }
    })

    it('rechaza cantidades negativas, cero o no enteras (decimales)', () => {
      const payloadCero = {
        ...baseOrder,
        prendas: [{ ...baseOrder.prendas[0], cantidad: 0, subtotal: 0 }],
        totalPiezas: 0,
        totalPagar: 0
      }
      expect(() => validarYCalcularPedido(payloadCero)).toThrowError()

      const payloadNegativo = {
        ...baseOrder,
        prendas: [{ ...baseOrder.prendas[0], cantidad: -2, subtotal: -580 }],
        totalPiezas: -2,
        totalPagar: -580
      }
      expect(() => validarYCalcularPedido(payloadNegativo)).toThrowError()

      const payloadDecimal = {
        ...baseOrder,
        prendas: [{ ...baseOrder.prendas[0], cantidad: 1.5, subtotal: 435 }],
        totalPiezas: 1.5,
        totalPagar: 435
      }
      expect(() => validarYCalcularPedido(payloadDecimal)).toThrowError()
    })
  })

  describe('2. Pruebas de Estrés de UI y Formulario (Break UI)', () => {
    it('soporta nombres largos con caracteres especiales y acentos en español sin fallas', () => {
      const nombreExtremo =
        'María del Carmen Montserrat de los Dolores Gómez-Farías y Rejón de la Santísima Trinidad'
      const payloadExtremo = {
        ...baseOrder,
        cliente: {
          ...baseOrder.cliente,
          nombre: nombreExtremo
        }
      }

      const res = validarYCalcularPedido(payloadExtremo)
      expect(res.valido).toBe(true)
      expect(res.datosNormalizados.cliente.nombre).toBe(nombreExtremo)

      const filas = filasParaGoogleSheets(payloadExtremo, 'IBCC-2026-9999', new Date().toISOString())
      expect(filas[0].nombre_miembro).toBe(nombreExtremo)
    })

    it('valida rigurosamente la regla de 10 dígitos numéricos en teléfono', () => {
      // 9 dígitos
      expect(() =>
        validarYCalcularPedido({
          ...baseOrder,
          cliente: { ...baseOrder.cliente, telefono: '999123456' }
        })
      ).toThrowError(/10 dígitos/)

      // 11 dígitos
      expect(() =>
        validarYCalcularPedido({
          ...baseOrder,
          cliente: { ...baseOrder.cliente, telefono: '99912345678' }
        })
      ).toThrowError(/10 dígitos/)

      // Con letras
      expect(() =>
        validarYCalcularPedido({
          ...baseOrder,
          cliente: { ...baseOrder.cliente, telefono: '999123456A' }
        })
      ).toThrowError(/10 dígitos/)

      // 10 dígitos exactos válidos
      const ok = validarYCalcularPedido({
        ...baseOrder,
        cliente: { ...baseOrder.cliente, telefono: '9991234567' }
      })
      expect(ok.valido).toBe(true)
    })
  })

  describe('3. Auditoría de Seguridad y Fugas en Bundle Frontend', () => {
    it('inspecciona el directorio dist y verifica que ninguna clave privada ni secreto esté en el bundle', () => {
      const distDir = path.resolve(__dirname, '../../dist')
      if (fs.existsSync(distDir)) {
        const checkDirectory = (dir) => {
          const files = fs.readdirSync(dir)
          for (const file of files) {
            const fullPath = path.join(dir, file)
            const stat = fs.statSync(fullPath)
            if (stat.isDirectory()) {
              checkDirectory(fullPath)
            } else if (file.endsWith('.js') || file.endsWith('.html') || file.endsWith('.css')) {
              const content = fs.readFileSync(fullPath, 'utf8')
              expect(content).not.toContain('BEGIN PRIVATE KEY')
              expect(content).not.toContain('GOOGLE_PRIVATE_KEY')
              expect(content).not.toContain('GOOGLE_SERVICE_ACCOUNT_EMAIL')
              expect(content).not.toContain('client_email')
            }
          }
        }
        checkDirectory(distDir)
      }
    })
  })

  describe('4. Consistencia y Cobertura de Catálogo Institucional', () => {
    it('valida que IBCC Miembros sea el primer ministerio en la lista', () => {
      expect(MINISTERIOS[0].id).toBe('miembros')
    })

    it('valida que todas las imágenes asignadas en ministerios sean estrictamente .webp y existan en public/fotos/', () => {
      const publicFotos = path.resolve(__dirname, '../../public/fotos')

      MINISTERIOS.forEach((min) => {
        min.colores.forEach((col) => {
          if (col.imgManiquiCaballero) {
            expect(col.imgManiquiCaballero).toMatch(/\.webp$/)
            expect(fs.existsSync(path.join(publicFotos, path.basename(col.imgManiquiCaballero)))).toBe(true)
          }
          if (col.imgManiquiDama) {
            expect(col.imgManiquiDama).toMatch(/\.webp$/)
            expect(fs.existsSync(path.join(publicFotos, path.basename(col.imgManiquiDama)))).toBe(true)
          }
          if (col.imgCaballero) {
            expect(col.imgCaballero).toMatch(/\.webp$/)
            expect(fs.existsSync(path.join(publicFotos, path.basename(col.imgCaballero)))).toBe(true)
          }
          if (col.imgDama) {
            expect(col.imgDama).toMatch(/\.webp$/)
            expect(fs.existsSync(path.join(publicFotos, path.basename(col.imgDama)))).toBe(true)
          }
        })
      })
    })

    it('verifica que Ujieres (Caucel y Mérida Norte) no tengan opciones ni tallas de Dama', () => {
      const ujieres = MINISTERIOS.find((m) => m.id === 'ujieres')
      expect(ujieres.iglesiaId).toBe('ibcc')
      expect(ujieres.cortes).toEqual(['caballero'])
      expect(ujieres.tallas.dama).toBeUndefined()
      expect(ujieres.colores.map((c) => c.id)).toEqual(['verde_botella'])

      const ujieresNorte = MINISTERIOS.find((m) => m.id === 'ujieres_merida_norte')
      expect(ujieresNorte.iglesiaId).toBe('ibmn')
      expect(ujieresNorte.marca).toBe('BE FRESH')
      expect(ujieresNorte.tipoPrenda).toBe('Camisa')
      expect(ujieresNorte.tallas.caballero).toEqual(['XCH', 'CH', 'M', 'L', 'XL', '2XL', '3XL'])
      expect(ujieresNorte.tallas.dama).toBeUndefined()
    })

    it('verifica que Menta en Niños admita Caballero y Dama con molde de maniquí de caballero', () => {
      const ninos = MINISTERIOS.find((m) => m.id === 'ninos')
      const menta = ninos.colores.find((c) => c.id === 'menta')
      expect(menta.cortes).toEqual(['caballero', 'dama'])
      expect(menta.imgManiquiCaballero).toBe('/fotos/molde_maniqui_caballero_menta.webp')
      expect(menta.imgCaballero).toBeUndefined()
    })
  })
})
