# Uniformes IBCC

Aplicación web móvil para que los miembros, servidores y líderes de una iglesia local registren su pedido de playeras polo oficiales por ministerio, y reciban al instante un comprobante con folio para liquidar en Tesorería.

**Demo en vivo:** https://uniformes-ibcc-app.vercel.app

> Proyecto real, hecho para una congregación de Mérida, Yucatán. En este repositorio los datos de pago y contacto de Tesorería son **valores de ejemplo**; los reales viven solo en la versión desplegada.

## Qué hace

1. **Ministerio:** la persona elige su ministerio, lo que fija el color oficial y el decorado de la playera.
2. **Playera y talla:** elige corte (Dama o Caballero), talla y cantidad, con guía de medidas en centímetros y total actualizado en tiempo real.
3. **Contacto:** captura nombre y teléfono celular de 10 dígitos.
4. **Comprobante:** genera un ticket con folio único, desglose por prenda e instrucciones de pago (efectivo o transferencia). Se puede imprimir o descargar en PDF.

**Regla de precios:** precio base para tallas estándar (XCH a XL) y un recargo fijo de 2XL a 5XL por mayor consumo de tela. La regla está en el código y las pruebas cubren los límites de talla (n−1, n, n+1).

## Stack

| Capa | Tecnología |
| --- | --- |
| Interfaz | React 19, Vite, Tailwind CSS 4 |
| Validación | Zod |
| Comprobante | jsPDF + jspdf-autotable |
| Backend | Función serverless de Vercel (`api/pedidos.js`) |
| Persistencia | Google Sheets mediante cuenta de servicio (`google-spreadsheet`) |
| Calidad | Vitest (239 pruebas), ESLint, Stryker (mutación), jscpd, knip |

Decisión de diseño: sin pasarela de pago, sin cuentas de usuario y sin inventario en tiempo real. La hoja de cálculo hace de base de datos para que Tesorería y el taller la consulten sin herramientas extra.

## Correr en local

Requisitos: Node.js 20 o superior.

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # pruebas
npm run build    # compilación de producción
```

En local no hay función serverless: la app detecta que `/api/pedidos` no responde y entra en **modo local**, con folios locales y sin escribir en ninguna hoja. Para probar la integración real despliega tu propia copia en Vercel con tu propia hoja de Google Sheets y una cuenta de servicio con permiso de Editor, y llena las variables de `.env.example` en el panel de Vercel. Nunca subas un `.env.local` a git.

## Estructura

```
api/pedidos.js        Función serverless: valida y registra el pedido
src/                  Interfaz, reglas de precios, pagos, comprobante y pruebas
public/               Fotos de producto, logotipos y aviso de privacidad
docs/spec.md          Especificación de requisitos
docs/producto/        Referencias de producto (colores, datos, especificaciones)
```

## Privacidad

Se piden solo los datos mínimos para entregar el pedido (nombre y teléfono). La app incluye un aviso de privacidad en `public/aviso-privacidad.html`.

## Autor

**Suny Ricarte Ramírez Pérez**, Data & AI Engineering, Universidad Politécnica de Yucatán.
[GitHub](https://github.com/SunyPR) · [LinkedIn](https://www.linkedin.com/in/suny-ricarte-ramirez-perez-8a630b24b)
