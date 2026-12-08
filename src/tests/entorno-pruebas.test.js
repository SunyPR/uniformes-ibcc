import { describe, it, expect } from 'vitest'

// Guardián: si alguna configuración vuelve a inyectar .env.local en las pruebas,
// la suite escribiría pedidos de prueba en la hoja real de Google Sheets.
describe('Entorno de pruebas aislado de producción', () => {
  it.each([
    'GOOGLE_SERVICE_ACCOUNT_EMAIL',
    'GOOGLE_PRIVATE_KEY',
    'GOOGLE_SHEET_ID',
  ])('no expone la credencial %s a las pruebas', (variable) => {
    expect(process.env[variable]).toBeUndefined()
  })
})
