# Especificación: uniformes-ibcc-app

Qué debe hacer el sistema, con su regla de negocio y dónde se hace cumplir cada requisito. Describe el código de `main` al 29 de octubre de 2026. Si este documento y el código se contradicen, el código gana y este documento se corrige.

Documentos relacionados: referencias de producto en `producto/playeras-referencia/`.

## 1. Propósito

Aplicación web móvil para que miembros, servidores y líderes de la Iglesia Bautista Ciudad Caucel (Mérida, Yucatán) pidan playeras polo por ministerio. La app no cobra: registra el pedido, entrega un folio y un ticket PDF, y explica cómo pagar. El cobro se hace fuera de la app y lo concilia tesorería a mano.

**Fuera de alcance:** pasarela de pago, cuentas de usuario, inventario, panel de administración, edición o cancelación de pedidos, notificaciones automáticas.

## 2. Actores


| Actor          | Qué hace                                                                                           |
| -------------- | -------------------------------------------------------------------------------------------------- |
| Solicitante    | Elige ministerio, configura prendas, captura sus datos, confirma y descarga el ticket. Sin cuenta. |
| Yo y el equipo | Lee la hoja de Google Sheets, concilia el pago y cambia `estatus_pago`.                            |
| Taller         | Lee las filas de prendas (`codigo_prenda`, talla, corte, color) para producir.                     |


## 3. Catálogo

Fuente única: `src/data/ministerios.js`. Una sola marca, **PREZENZA** (100 % poliéster 200/210 g, cuello y mangas con cárdigan, tapacostura combinada, abertura lateral, bies de color). Decorado: bordado al frente tipo escudo.


| Ministerio (`id`)                               | Color(es)          | Cortes             |
| ----------------------------------------------- | ------------------ | ------------------ |
| IBCC Miembros (`miembros`)                      | Verde Limón        | Caballero, Dama    |
| Ministerio de Niños (`ninos`)                   | Verde Limón, Menta | Caballero, Dama    |
| Ministerio de Media (`media`)                   | Negro              | Caballero, Dama    |
| Ministerio de Universitarios (`universitarios`) | Rojo Vino          | Caballero, Dama    |
| Ministerio de Ujieres (`ujieres`)               | Verde Botella      | **Solo Caballero** |


**Tallas (todos los ministerios y cortes):** XCH, CH, M, L, XL, 2XL, 3XL, 4XL, 5XL. No existe otra marca ni otra lista de tallas. Las medidas (largo y ancho en cm) por talla y corte están en `GUIAS_MEDIDAS` y en `producto/playeras-referencia/Especificaciones de las playeras.md`; ambas deben coincidir.

## 4. Requisitos

Cada requisito indica dónde se hace cumplir (**Código**) y qué prueba lo vigila (**Prueba**).

### 4.1 Precios


| ID  | Requisito                                                                                                                       | Código                                             | Prueba                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ---------------------------------------- |
| P-1 | XCH, CH, M, L, XL cuestan **$290 MXN** por pieza.                                                                               | `calcularPrecioUnitario`, `validarYCalcularPedido` | `ministerios.test.js`, `pedidos.test.js` |
| P-2 | 2XL, 3XL, 4XL, 5XL cuestan **$320 MXN** (+$30 por confección).                                                                  | ídem                                               | ídem                                     |
| P-3 | `subtotal = cantidad × precio`; `totalPiezas` y `totalPagar` son la suma de las prendas.                                        | `validarYCalcularPedido`                           | `pedidos.test.js`                        |
| P-4 | El servidor **recalcula y rechaza** cualquier precio, subtotal o total que no coincida. El navegador nunca es fuente de verdad. | `api/pedidos.js`                                   | `pedidos.test.js`                        |


Límite de talla de recargo: XL→$290, 2XL→$320. Toda prueba que toque tallas o precios cubre n−1, n y n+1.

### 4.2 Flujo del solicitante

Cuatro pasos en una sola página (`src/App.jsx`). El paso, el ministerio, el carrito y la clave de idempotencia se guardan en `localStorage` y sobreviven a recargar; una vez registrado el pedido se guardan también el comprobante y los datos de contacto, y recargar vuelve al comprobante, donde no se puede reenviar. Sin almacenamiento (modo privado), el pedido solo vive en memoria.


| Paso | Pantalla                                     | Reglas                                                                                                                                                                                                                                   |
| ---- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Elegir ministerio (`PasoSelectorMinisterio`) | Muestra los cinco ministerios.                                                                                                                                                                                                           |
| 2    | Configurar prendas (`PasoConfigurarPrenda`)  | Color → corte → talla → cantidad (mínimo 1). Guía de medidas disponible (`ModalGuiaMedidas`). El precio unitario aparece al elegir la talla. Se agrega al carrito (`CarritoDrawer`); se puede quitar. No se avanza con el carrito vacío. |
| 3    | Datos de contacto (`PasoFormularioContacto`) | Ver tabla de campos.                                                                                                                                                                                                                     |
| 4    | Comprobante (`PasoComprobante`)              | Folio, resumen, instrucciones de pago, descarga del ticket PDF y botón de WhatsApp.                                                                                                                                                      |



| Campo          | Regla (cliente y servidor)                 |
| -------------- | ------------------------------------------ |
| Nombre         | 3 a 150 caracteres tras recortar espacios. |
| Teléfono       | Exactamente 10 dígitos numéricos.          |
| Método de pago | `Efectivo` o `Transferencia`.              |
| Notas          | Opcional, hasta 250 caracteres.            |


### 4.3 Registro del pedido (`POST /api/pedidos`)


| ID | Requisito | Código | Prueba |
|---|---|---|---|
| R-1 | Solo acepta `POST`; otro método devuelve 405. Cuerpo vacío o que no sea objeto devuelve 400. | `handler` | `pedidos.test.js` |
| R-2 | El payload se valida con Zod contra `LIMITES` de `src/data/ministerios.js`: de 1 a 30 renglones, cantidad entera de 1 a 50 por renglón, nombre de 3 a 150 caracteres, notas hasta 250, marca `PREZENZA`, corte Caballero o Dama. Errores devuelven 400 con el detalle por campo, en español. | `PedidoPayloadSchema` | `pedidos.test.js` (n−1, n, n+1 de cada límite), `qa-audit.test.js` |
| R-3 | Ministerio, color, corte y talla se validan contra el catálogo (`MINISTERIOS`): un ministerio o color inventado se rechaza, Ujieres no admite Dama, y los nombres de ministerio y color que se guardan son los del catálogo, no los que manda el navegador. | `validarPrenda` | `pedidos.test.js` |
| R-4 | La talla debe existir en el catálogo para ese ministerio y corte; el precio sale de `calcularPrecioUnitario`, la misma función que usa la interfaz. | ídem | `pedidos.test.js`, `ministerios.test.js` |
| R-5 | **Idempotencia:** una misma `idempotencyKey` (mínimo 10 y máximo 100 caracteres) nunca crea dos pedidos en la misma instancia. Una repetición devuelve la respuesta original con `idempotent: true`; una gemela en vuelo espera a la primera. Antes de escribir se busca la clave en la hoja: si otra instancia ya guardó el pedido, se devuelve ese folio y no se escribe. Si la lectura falla se reintenta (3 intentos); si sigue fallando no se escribe y responde 504 (prioridad: no duplicar; la persona reintenta con la misma clave). La clave se descarta si el pedido falla y caduca a las 24 h. | `buscarRespuestaPrevia`, `registrarEnVuelo` | `pedidos.test.js` (reenvío, doble clic simultáneo, caducidad, liberación), `pedidos-persistencia.test.js` (pedido ya guardado por otra instancia) |
| R-6 | Éxito: devuelve `folio`, `fecha` (ISO, UTC), `totalPagar`, `totalPiezas`. El folio es `IBCC-AAAA-XXXXXX`: el año es el de Mérida y los 6 caracteres salen al azar de `23456789ABCDEFGHJKMNPQRSTUVWXYZ` (sin 0/O ni 1/I/L). Con 210 pedidos, la probabilidad de repetir un folio es de 1 en unos 40 000. | `generarFolioOficial` | `pedidos.test.js` |
| R-7 | El cliente aborta la petición a los 12 s y avisa que el pedido pudo haberse registrado. En producción, una respuesta que no sea JSON (página de error de Vercel, 404, 413, 5xx) es un error: **nunca** se muestra un folio que el servidor no dio. Solo en desarrollo (`import.meta.env.DEV`) se genera un folio local marcado `offline`. | `src/services/pedidos.js` | `src/services/pedidos.test.js` |


### 4.4 Persistencia (Google Sheets)


| ID | Requisito |
|---|---|
| S-1 | Una fila por prenda. La primera fila lleva los datos del pedido (fecha en hora de Mérida, `2026-10-29 17:38:05`; folio, idempotencia, nombre, teléfono, total, piezas, método de pago, notas); las siguientes los dejan vacíos para no duplicar sumas. |
| S-2 | `estatus_pago` nace en `Pendiente`. Solo tesorería lo cambia, a mano. |
| S-3 | `codigo_prenda` es un SKU determinista y ofuscado (`IB-XXXX-NN`) calculado desde ministerio, color, corte y talla (`generarCodigoPrenda`). No debe revelar esos datos a simple vista. |
| S-4 | Si la pestaña no tiene alguno de los 19 encabezados de `ENCABEZADOS_HOJA_PEDIDOS`, se agregan. Si la pestaña `Pedidos` (o `GOOGLE_SHEET_TAB`) no existe, el pedido falla: nunca se escribe en otra pestaña. |
| S-5 | Las escrituras van en cola con hasta 3 intentos y espera exponencial con jitter, solo ante 429, 5xx, `ECONNRESET`, `ETIMEDOUT` o mensajes de cuota. Ante un fallo dudoso (5xx o corte de red, que pudo llegar después de que Google guardó), antes de reintentar o de darlo por fallido se revisa la columna `idempotencia`: nunca se escribe dos veces, ni siquiera cuando la propia revisión falla. La cola no espera más de 5 s a un pedido lento para atender al siguiente. |
| S-6 | Si la escritura falla: responde 500, deja el pedido completo en el log (`[PEDIDO NO GUARDADO - RECUPERAR]`) y lo copia a la pestaña `Fallidos` (se crea sola, con la columna `motivo_fallo`). El log del error guarda solo mensaje y código, nunca el error completo de Google (trae la cabecera `Authorization`). |
| S-7 | Sin credenciales de Google, el servidor opera en **modo simulación** (valida y responde sin escribir), salvo en producción (`VERCEL_ENV=production`), donde responde 503 y no finge el registro. |
| S-8 | Todo se escribe con `raw: true`: lo que escribe la gente se guarda como texto y nunca se ejecuta como fórmula en Google Sheets. Además, un nombre o notas que empiecen con `=`, `+`, `-`, `@`, tab o retorno llevan un apóstrofo delante (`neutralizarFormula`), para que Excel tampoco los ejecute al abrir un CSV exportado. |
| S-10 | `GET /api/pedidos?salud` lee el encabezado de la hoja (sin escribir pedidos) y responde `{"status":"ok"}`, o 503 si Google no responde, la pestaña no existe o faltan credenciales en producción. `.github/workflows/salud.yml` lo revisa cada día a las 07:00 de Mérida y GitHub avisa por correo si falla. |
| S-9 | Plazo total de guardado de 8 s (2 s más para `Fallidos`), menor que el corte de 12 s del navegador y que el `maxDuration` de 15 s de `vercel.json`: el servidor siempre responde y deja rastro. Si se agota, responde 504 avisando que el pedido pudo registrarse, y la clave queda en vuelo: un reintento con la misma clave recibe el resultado real de Google (o 504 otra vez si sigue en curso), nunca una segunda escritura. |

Pruebas de S-1 a S-9: `src/tests/pedidos-persistencia.test.js` (Google Sheets simulado) y `pedidos.test.js`.


### 4.5 Pago y ticket


| ID  | Requisito                                                                                                                                                                                                                          | Código                                             |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| T-1 | Instrucciones de pago por método (transferencia con CLABE copiable, o efectivo con la persona de contacto) desde una sola fuente para pantalla y PDF. Los datos bancarios y de contacto viven en `src/utils/instruccionesPago.js`. | `instruccionesPago`                                |
| T-2 | El ticket PDF muestra folio, solicitante, fecha, hora, estatus «Pendiente de Liquidación», detalle por prenda, total de playeras, total a liquidar e instrucciones de pago.                                                        | `generarTicketPDF.js`                              |
| T-3 | WhatsApp: enlace prellenado para enviar ticket y comprobante (transferencia) o para dar seguimiento (efectivo).                                                                                                                    | `urlWhatsAppComprobante`, `urlWhatsAppSeguimiento` |


### 4.6 Seguridad


| ID  | Requisito                                                                                     | Vigilado por                        |
| --- | --------------------------------------------------------------------------------------------- | ----------------------------------- |
| X-1 | Ninguna credencial ni llave privada en el bundle de Vite ni en variables `VITE_`*.            | `audit:secretos`, `audit:sast`      |
| X-2 | `src/` no importa `api/` ni `google-auth-library` / `google-spreadsheet`.                     | `audit:arquitectura`                |
| X-3 | Las pruebas no tocan red ni servicios reales; ninguna credencial llega al entorno de pruebas. | `src/tests/entorno-pruebas.test.js` |
| X-4 | Los precios se validan siempre en servidor (P-4).                                             | `pedidos.test.js`                   |
| X-5 | Cabeceras de seguridad en `vercel.json` (CSP estricta, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`); `vite preview` sirve las mismas. Las pruebas de punta a punta fallan ante cualquier violación de CSP. | `e2e/flujo.e2e.js` |
| X-6 | Las pruebas, la documentación y las herramientas no se suben a Vercel (`.vercelignore`): todo archivo en `api/` se publicaría como función. | — |
| X-7 | La caché de idempotencia guarda como máximo 5 000 claves de texto de hasta 100 caracteres. | `pedidos.test.js` |


### 4.7 Identidad visual y accesibilidad

Mobile-first. Paleta blanco hueso `#faf7f2` y verde botella `#1f3d2b`, tipografías Fraunces y Work Sans, textura de papel, botones tipo pill (la documentación interna §3). No hay prueba automatizada de estilo; se revisa con las capturas de `evidencia-qa/`.

## 5. Arquitectura y despliegue


| Capa       | Tecnología                                                                                      | Ruta                                                                                                                                    |
| ---------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend   | React 19, Vite, Tailwind 4, jsPDF                                                               | `src/`                                                                                                                                  |
| API        | Función serverless de Vercel (una: `/api/pedidos`), Zod                                         | `api/pedidos.js`                                                                                                                        |
| Datos      | Google Sheets vía cuenta de servicio                                                            | variables `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY`, `GOOGLE_SHEET_ID`, `GOOGLE_SHEET_TAB` (opcional, por defecto `Pedidos`) |
| Despliegue | Vercel (proyecto enlazado en `.vercel/`)                                                        | —                                                                                                                                       |
| Desarrollo | `npm run dev` sirve `/api/pedidos` con un plugin local de `vite.config.js` en **modo simulación** (no escribe en la hoja). `npm run dev:hoja-real` carga `.env.local` y escribe en la hoja de producción | — |


Solo se piden nombre y teléfono (decisión del responsable, 29 oct 2026: no se requieren más datos). Viven en la hoja de Google (pestañas `Pedidos` y `Fallidos`), en el ticket que descarga el solicitante y, solo cuando un pedido falla, en el log `[PEDIDO NO GUARDADO - RECUPERAR]` de Vercel. Aviso de privacidad: `public/aviso-privacidad.html` (enlazado junto al botón «Confirmar»).

**Estado (informado por el responsable del proyecto, 29 oct 2026):** la app está desplegada en Vercel y la probaron varias personas; los pedidos sí llegan a la hoja de Google. El responsable publica con `vercel --prod` desde su máquina, después de correr `npm run audit:rapido` (`npm run desplegar` hace lo mismo y además comprueba la página en vivo y etiqueta el commit); el proyecto de Vercel **no está conectado** al repositorio de git, a propósito: conectarlo haría que cada `git push` a `main` desplegara a producción sin pasar las compuertas (la CI corre en paralelo y no lo bloquea). Aun sin conexión, el CLI registra en cada despliegue el commit (`meta.githubCommitSha`) y si el árbol estaba sucio (`meta.gitDirty`); `npm run desplegar` se niega a desplegar con cambios sin commitear, corre `audit:rapido` y deja una etiqueta local `prod-AAAAMMDD-HHMM` con la URL. El despliegue del 29 de octubre de 2026 a las 13:52 corresponde al commit `8bf0630` con árbol sucio (solo documentación). Los despliegues previos con `vercel --prod` directo pueden tener `gitDirty=1`. No hay despliegues de vista previa por PR. No hay prueba automatizada del recorrido de punta a punta: la evidencia es manual.

## 6. Límites conocidos

- La caché de idempotencia está en memoria de cada instancia serverless: dos instancias distintas no se ven entre sí. La protección completa depende de que la clave se reutilice en la misma instancia caliente.
- El folio es aleatorio (R-6): muy improbable, pero no imposible, que se repita. La columna `idempotencia` sí es única.
- GitHub documenta la pausa automática de workflows programados tras 60 días sin actividad solo para repositorios públicos; este es privado. Si alguna vez dejan de correr, se reactivan en la pestaña Actions.
- `estatus_pago` no se actualiza desde la app; no hay forma de cancelar o corregir un pedido desde el cliente.
- Si se agota el plazo de 8 s, la escritura en Google puede completarse después de responder 504; al reintentar, el servidor busca la clave en la hoja y devuelve el folio ya guardado; solo dos reintentos simultáneos en instancias distintas podrían duplicar (riesgo aceptado de R-5).
- Límite de peticiones: regla «Limite de pedidos por red» en el Firewall de Vercel: máximo 60 peticiones por minuto a `/api/pedidos` desde una misma IP; quien se pasa recibe 429 durante el resto del minuto. Es generosa a propósito: muchos hermanos piden desde el mismo wifi de la iglesia. Se administra con `vercel firewall` (cuenta `sunypr`); no vive en el repo.

### Requisitos sin prueba

| Requisito | Qué falta probar |
|---|---|
| S-2, S-3 | `estatus_pago` inicial y la ofuscación de `codigo_prenda`. |
| T-2 | El contenido del ticket PDF: se prueba que se descarga bajo la CSP con nombre y notas al máximo, no cómo se ve. |

### Decisiones del 29 oct 2026 (implementadas)

| Tema | Decisión | Dónde |
|---|---|---|
| Cantidad por renglón | 1–50 en servidor e interfaz; al agregar una prenda igual que pasaría de 50, va en un renglón nuevo | `LIMITES`, `PasoConfigurarPrenda.jsx`, `App.jsx` |
| Nombre | Máximo **150** en servidor e interfaz, con aviso amable al acercarse | `LIMITES`, `PasoFormularioContacto.jsx` |
| Notas | Máximo **250** en servidor e interfaz, con aviso amable al acercarse | ídem |
| Idempotencia entre instancias (R-5) | **Riesgo aceptado, ya acotado**: un reintento que cae en otra instancia encuentra el pedido en la hoja. Siguen duplicándose las peticiones que llegan al mismo instante a instancias distintas (5 simultáneas dieron 3 folios en producción antes del arreglo). Un duplicado se ve en la columna `idempotencia` y se borra a mano | `pedidos-persistencia.test.js` |
| Peso de la primera carga | Logo de 405 KB a 60 KB; jsPDF se descarga solo al pedir el PDF. Primera carga ≈ 150 KB | `public/logo_ibcc.webp`, `PasoComprobante.jsx` |

## 7. Discrepancias detectadas (a resolver)

Sin discrepancias abiertas. Resueltas: los cambios de marca única ya están en `main` (`df7e770`); la documentación interna §3 y §4.4, `Colores por ministerio.md` y `Datos de las playeras.md` ya describen el catálogo vigente (marca única PREZENZA, XCH a 5XL, colores de `ministerios.js`).