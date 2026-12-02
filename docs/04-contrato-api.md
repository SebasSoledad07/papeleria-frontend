# Contrato de la API

> **PROPUESTA para revisar** — escrita a partir de los controllers actuales de `../inventario-papeleria` (`src/main/java/com/soledad/inventariopapeleria/**/api/`). No inventa nada que no esté en el código. Los puntos que necesitan decisión están en la sección 1; hasta que se confirmen, no se implementan pantallas que los toquen.

**Referencia frontend:** cómo consumir esto, `docs/integracion-api.md`. Formato de dinero: enteros COP. Errores y reglas de negocio en español de Colombia (RNF-03).

## 1. Decisiones abiertas (confirmar con el backend)

| # | Tema | Hoy en el código | Pregunta |
|---|---|---|---|
| D-C1 | Cuerpo de error | `ErrorRespuesta{timestamp, mensaje, ruta, codigo?}` | Los errores de autorización tienen código. ¿Qué otros errores necesitan un código estable? |
| D-C3 | Sesión | `GET /api/auth/sesion` devuelve `SesionDto` (o 401 sin cuerpo) | ¿Conservamos `sesion` o migramos a `/api/auth/me`? Recomendado: conservar `sesion` (ya implementado) |
| D-C5 | Paths en singular/plural | Todo en **singular**: `/api/producto`, `/api/categoria`, … | ¿Confirmamos singular como estándar del contrato? Los ejemplos de `integracion-api.md` usan plural |
| D-C6 | Validaciones sin mensaje propio | `ProductoRequest` usa mensajes por defecto de Bean Validation (**en inglés**), p. ej. `Unidad.valueOf(...)` inválida → **500** | ¿Ajustar mensajes a español (RN-03) y devolver 400 en validaciones de producto/unidad/precio? |
| D-C7 | Ubicación de este archivo | — | ¿Queda en `docs/` del frontend o se mueve a `../inventario-papeleria/docs/`? |

## 2. Autenticación y sesión

- **Cookie de sesión HTTP (`JSESSIONID`)**; `HttpSessionSecurityContextRepository` + `SessionCreationPolicy.IF_REQUIRED`. Todas las llamadas con `credentials: 'include'`.
- **CSRF (RN-49).** Antes de una escritura, incluidos login, logout y multipart, consultar `GET /api/auth/csrf` con credenciales y enviar la cabecera `X-XSRF-TOKEN` recibida. El backend usa la cookie `XSRF-TOKEN` y la renueva tras login y logout. Un token ausente o inválido devuelve `403`.
- Las cookies usan `SameSite=Lax` y son seguras en producción. Para solicitudes desde otro origen, configurar `CORS_ORIGENES` en el backend con el origen exacto del frontend. OpenAPI está disponible en `/v3/api-docs` con el perfil `dev`.
- **`401` sin cuerpo JSON** (usa `HttpStatusEntryPoint`): se detecta por el código HTTP.

## 3. Errores

Cuerpo uniforme de error (`ErrorRespuesta`). `codigo` identifica, entre otros, errores de autorización de descuentos y conflictos de sesión de conteo. Otros errores pueden omitirlo (D-C1).

```json
{ "timestamp": "2026-10-08T12:00:00Z", "mensaje": "Ya existe un producto con el codigo de barras '7701234567890'.", "ruta": "/api/producto" }
```

| HTTP | Origen | `mensaje` (ejemplos reales) |
|---|---|---|
| 400 | `ErrorNegocio` | «Usuario o contrasena incorrectos.» · «Ya existe un producto con el codigo de barras '...'.» · «La cantidad debe ser mayor a cero.» · «El motivo es obligatorio para el ajuste de inventario.» · «Stock insuficiente para el producto 'X'. Disponible: N, solicitado: N.» · «Ya existe una categoria con el nombre '...'.» · «Ya existe un proveedor con la razon social '...'.» / «... el NIT '...'.» · «El rol '...' no es valido.» |
| 400 | Validación Bean | `mensaje` = texto concatenado `campo: mensaje; campo: ...` (español en usuario/categoria/proveedor; **inglés por defecto en producto**, D-C6) |
| 403 | Permisos o CSRF | «No tiene permiso para realizar esta accion.» |
| 404 | `RecursoNoEncontrado` | «No existe el producto con id 3.» · «No existe un producto con el codigo '...'.» · «No existe la categoria con id 1.» · «No existe el usuario con id 2.» |
| 405 | Método HTTP no permitido | «El método HTTP no está permitido para este recurso.» La cabecera `Allow` indica los métodos admitidos. |
| 500 | Error no controlado | «Ocurrio un error inesperado. Intente de nuevo.» |

## 4. Endpoints (implementados hoy)

### 4.1 Auth — `/api/auth`

| Método y ruta | Cuerpo/Salida | Notas |
|---|---|---|
| `GET /api/auth/csrf` | `204` con `X-XSRF-TOKEN` en la respuesta | público, sin caché |
| `POST /api/auth/login` | `{ "usuario": "admin", "clave": "..." }` → `200 { "nombre": "Administrador", "rol": "ADMIN" }` | `nombre` = nombre a mostrar; `rol` ∈ `ADMIN`\|`CAJERO`\|`BODEGUERO`. Credenciales malas → `400` |
| `POST /api/auth/logout` | → `204` | cierra sesión y revierte la sesión HTTP |
| `GET /api/auth/sesion` | → `200 SesionDto` si hay sesión; `401` sin cuerpo si no | equivale al «usuario actual» |

### 4.2 Usuario — `/api/usuario` — **solo ADMIN**

`UsuarioDto`: `{ id, usuario, nombre, rol, activo }`.

| Método y ruta | Cuerpo | Salida |
|---|---|---|
| `GET /api/usuario` | — | `UsuarioDto[]` (ordenados por nombre) |
| `POST /api/usuario` | `CrearUsuarioRequest{ usuario(≤60, oblig), nombre(≤120, oblig), clave(8–100, oblig), rol(oblig) }` | `UsuarioDto` |
| `PUT /api/usuario/{id}` | `ActualizarUsuarioRequest{ nombre?, rol?, activo? }` (todos opcionales) | `UsuarioDto` |
| `DELETE /api/usuario/{id}` | — | inactiva (`activo=false`), `200` sin cuerpo |
| `PUT /api/usuario/{id}/clave` | `CambiarClaveRequest{ clave(8–100, oblig) }` | `200` sin cuerpo |

Adm. inicial (D-4): se crea al arrancar si la tabla está vacía, desde `ADMIN_INICIAL_USUARIO`/`ADMIN_INICIAL_CLAVE` (ver `../inventario-papeleria/.env.example`).

### 4.3 Configuración — `/api/configuracion` — **solo ADMIN**

`ConfiguracionDto`: `{ clave, valor, descripcion }`.

| Método y ruta | Cuerpo | Salida |
|---|---|---|
| `GET /api/configuracion` | — | `ConfiguracionDto[]` |
| `PUT /api/configuracion` | `Map<String,String>` (clave → valor) | `ConfiguracionDto[]` actualizado |

### 4.4 Categoría — `/api/categoria`

`CategoriaDto`: `{ id, nombre, activo }`. `GET /api/categoria?soloActivas=false|true`.

| Método y ruta | Cuerpo | Acceso |
|---|---|---|
| `GET /api/categoria` | — | autenticado |
| `POST /api/categoria` | `{ nombre(≤100, oblig) }` | **ADMIN** |
| `PUT /api/categoria/{id}` | `{ nombre(≤100, oblig) }` | **ADMIN** |
| `DELETE /api/categoria/{id}` | — (inactiva, `200` sin cuerpo) | **ADMIN** |

### 4.5 Proveedor — `/api/proveedor`

`ProveedorDto`: `{ id, razonSocial, nit, telefono, direccion, activo }`. `GET /api/proveedor?soloActivas=false|true`.

| Método y ruta | Cuerpo | Acceso |
|---|---|---|
| `GET /api/proveedor` | — | autenticado |
| `POST /api/proveedor` | `{ razonSocial(≤150, oblig), nit(≤20, oblig), telefono?(≤30), direccion?(≤150) }` | **ADMIN** |
| `PUT /api/proveedor/{id}` | mismo cuerpo | **ADMIN** |
| `DELETE /api/proveedor/{id}` | — (inactiva, `200` sin cuerpo) | **ADMIN** |

### 4.6 Producto — `/api/producto`

`ProductoRequest` (crear) incluye `codigoBarras?`, `nombre` (obligatorio, ≤150), `marca?` (≤100), `categoriaId`, `proveedorId?`, `unidad`, `tarifaIva`, `precioVenta?`, `costo?` (≥0), `stockInicial?` y `stockMinimo?` (enteros). El costo inicial por defecto es cero. Al editar, omitir precio o costo conserva el valor actual.

El stock inicial positivo genera un movimiento `STOCK_INICIAL` en la misma transacción del alta (RN-20 y RN-21). Cuando se omite o es cero, el producto queda en cero sin movimiento. Una cantidad negativa o un stock positivo para `SERVICIO` devuelve `400` (RN-19 y RN-24).

- `unidad` ∈ `UNIDAD|PAQUETE|RESMA|CAJA|PLIEGO|METRO|SERVICIO` (RN-18). **Invalid → 500 hoy (D-C6)**.
- `tarifaIva` acepta `19|5|0|EXCLUIDO` (o los nombres `IVA_19`…). Desconocido ⇒ `EXCLUIDO`.
- `codigoBarras` vacío ⇒ el backend genera código interno EAN-13 (RN-15). Se normaliza (RN-14).

`ProductoDto`: `{ id, codigoBarras, nombre, marca, categoriaId, categoriaNombre, proveedorId, proveedorNombre, unidad, tarifaIva, precioVenta, costo, stock, stockMinimo, activo }`. **`tarifaIva` sale como `"19"`, `"5"`, `"0"`, `"EXCLUIDO"`.** Todos los campos con dinero son enteros COP.

**RN-44 y RN-48.** `ADMIN` crea productos activos con precio obligatorio en pesos enteros, mayor a cero y de hasta 12 dígitos. `BODEGUERO` crea productos inactivos con `precioVenta: null` en la respuesta y debe omitir precio y costo en la solicitud. Enviar un precio al crear o cambiar el vigente al editar devuelve `403`. El costo se omite en las respuestas para roles distintos de `ADMIN`.

| Método y ruta | Cuerpo | Salida | Notas |
|---|---|---|---|
| `GET /api/producto` | — | `ProductoDto[]` | solo activos, ordenados por nombre |
| `GET /api/producto/codigo/{codigo}` | — | `ProductoDto` | por código normalizado, solo activos; `404` si el código no pertenece a un activo |
| `GET /api/producto/inactivos` | — | `ProductoDto[]` | solo `ADMIN`, incluye productos pendientes de precio |
| `GET /api/producto/buscar?q={texto}` | — | `ProductoDto[]` | búsqueda por nombre parecido (unaccent + pg_trgm); «lapiz» encuentra «Lápiz» |
| `POST /api/producto` | `ProductoRequest` | `ProductoDto` | `200` |
| `PUT /api/producto/{id}/precio` | `{ "precioVenta": 4500 }` | `ProductoDto` | solo `ADMIN`, registra historial de precios si cambia. Precio faltante o inválido → `400` |
| `PUT /api/producto/{id}` | `ProductoRequest` con `precioVenta` y `costo` opcionales | `ProductoDto` | `ADMIN` o `BODEGUERO`, según RN-44 |
| `PUT /api/producto/{id}/inactivar` | — | `ProductoDto` | `ADMIN` o `BODEGUERO`, conserva historial (RN-17) |
| `PUT /api/producto/{id}/activar` | — | `ProductoDto` | solo `ADMIN`, requiere precio válido |

### 4.7 Inventario — `/api/inventario`

| Método y ruta | Cuerpo | Salida | Notas |
|---|---|---|---|
| `POST /api/inventario/{id}/ajuste-positivo` | `{ "cantidad": int, "motivo": "..." }` | `200` sin cuerpo | motivo obligatorio → `400`; cantidad ≤ 0 → `400` |
| `POST /api/inventario/{id}/ajuste-negativo` | igual | `200` sin cuerpo | además: stock insuficiente → `400` «Stock insuficiente para el ajuste. Disponible: N.» |

Cada ajuste genera movimiento de kárdex (RN-21, RN-20). `cantidad` no-entero → `500` hoy (D-C6).

`POST /api/inventario/compras` y `GET /api/inventario/compras/{id}` están disponibles para `ADMIN` y `BODEGUERO`. El registro sigue recibiendo `detalle[].costoUnitario`. La respuesta solo incluye ese campo para `ADMIN` (RN-44).

Las compras que comparten un producto actualizan su saldo y costo promedio en orden transaccional. Cada línea usa el saldo y costo vigentes después de las entradas anteriores, aplica el redondeo al peso y registra su propio movimiento `ENTRADA_COMPRA` (RN-20 y RN-23).

#### Conteo físico (RN-46, RF-18)

Rutas relativas a `/api/inventario/conteo-fisico/sesiones`, disponibles para `ADMIN` y `BODEGUERO`.

| Método y ruta | Cuerpo | Salida |
|---|---|---|
| `POST` en la ruta base | — | `201 ConteoSesionDto` |
| `GET /abierta` | — | `ConteoSesionDto` o `404` si no hay sesión abierta |
| `GET /{id}` | — | `ConteoSesionDto`, incluso tras cerrar |
| `POST /{id}/productos/{productoId}` | `{ cantidadContada }`, entero ≥ 0 | `ConteoDetalleDto`; una nueva captura reemplaza la anterior del mismo producto |
| `POST /{id}/aplicar` | — | `{ ajustesAplicados }` |
| `POST /{id}/cancelar` | — | `ConteoSesionDto` con las capturas conservadas |

La sesión incluye `id`, `estado` (`ABIERTA`, `APLICADA` o `CANCELADA`), `creadoPor`, `creadoEn`, `cerradoEn`, `aplicadoPor` y `detalles`. Cada detalle incluye `productoId`, `cantidadContada`, `stockAlContar`, `diferencia` y `contadoEn`. El servidor aplica la diferencia capturada al saldo vigente. La apertura concurrente devuelve `400 CONTEO_YA_ABIERTO`. Las escrituras sobre una sesión cerrada devuelven `400 CONTEO_CERRADO`.

### 4.8 Catálogo externo — `/api/catalogo` (RN-16)

| Método y ruta | Salida |
|---|---|
| `GET /api/catalogo/codigo/{codigo}` | `SugerenciaProducto{ codigo, nombre?, marca?, categoria? }` — sin datos externos devuelve `{ codigo, null, null, null }` (el frontend completa a mano) |

El código se normaliza en el backend; se envía tal como se leyó. Fallo del proveedor externo = fallo **suave** (RN-16).

### 4.9 Confirmación de venta — `POST /api/venta`

Acceso para `ADMIN` y `CAJERO`. El cuerpo admite `autorizacionDescuento?: { usuario, clave }`, junto a `cajaId?`, `clienteId?`, `descuentoTotal?`, `items` y `pagos`.

- El backend suma el descuento global y los descuentos de línea y aplica el límite configurado (RN-33, RF-22, D-6). Si se supera, requiere credenciales válidas de un `ADMIN` activo para ese cobro. El ID de administrador enviado por el cliente no sirve como autorización.
- Si faltan credenciales, devuelve `400` y `codigo: "AUTORIZACION_DESCUENTO_REQUERIDA"`. Si no son válidas o la cuenta no puede autorizar, devuelve `400` y `codigo: "AUTORIZACION_DESCUENTO_INVALIDA"`. Estos rechazos dejan la venta, el stock y el consecutivo intactos.
- Al confirmar, `VentaDto.descuentoAutorizadoPor` contiene el ID obtenido por el servidor cuando hubo autorización. `usuario` y `clave` se usan para esta validación y no se guardan ni se incluyen en la respuesta. La sesión conserva al cajero como autor de la venta.

### 4.10 Costos en reportes (RN-44)

Los reportes de utilidad y valor de inventario son exclusivos de `ADMIN`, incluidas sus exportaciones disponibles. Las consultas y exportaciones de pedido por proveedor y productos sin movimiento siguen disponibles para los demás roles, con las columnas de costo y valor omitidas.

### 4.11 Anulación de venta (RN-47)

`GET /api/caja/{id}` entrega el estado de la caja indicada por `VentaDto.cajaId`. Solo `ADMIN` puede llamar a `POST /api/venta/{id}/anular` con `{ motivo }` (obligatorio, máximo 150 caracteres). La acción devuelve `200 VentaDto` con la venta anulada. La venta debe estar confirmada y su caja original abierta. El servidor devuelve las existencias de los productos y excluye la venta anulada del efectivo esperado al cerrar.

### 4.12 Listado de ventas (RF-27, RN-39)

`GET /api/venta` devuelve `200 VentaDto[]`, de la venta más reciente a la más antigua. Todos los filtros son opcionales y se aplican en conjunto. `consecutivo`, `cajeroId` y `clienteId` buscan coincidencias exactas. `desde` y `hasta` reciben fecha y hora ISO 8601 con zona horaria y se aplican de forma inclusiva.

La pantalla de Ventas convierte el día seleccionado en los límites de ese día en Bogotá. Para el 29 de noviembre de 2026, envía `2026-11-29T00:00:00-05:00` como inicio y `2026-11-29T23:59:59.999999-05:00` como fin.

## 5. Roles y permisos (reglas actuales de `SecurityConfig`)

| Recurso | Acceso |
|---|---|
| `/`, `/index.html`, `/login.html`, `/favicon.ico`, `/error`, `/css&#47;**`, `/js&#47;**`, `/sonidos&#47;**`, `/images&#47;**`, `GET /api/auth/csrf`, `/api/auth/login`, `/api/auth/logout` | público, con CSRF para login y logout |
| `/api/usuario/**`, `/api/configuracion/**`, `/api/auditoria/**` | **solo ADMIN** |
| POST/PUT/DELETE `/api/categoria/**`, GET `/api/producto/inactivos`, PUT de precio o activación | **solo ADMIN** |
| Escrituras de proveedores, alta, edición general e inactivación de productos | **ADMIN** o **BODEGUERO** |
| GET de categorías, proveedores, catálogo activo, catálogo externo y sesión | cualquier rol **autenticado** |
| `/api/caja/**` y `/api/venta/**` | **ADMIN** o **CAJERO**, con anulación de ventas exclusiva de **ADMIN** |
| `/api/inventario/**` | **ADMIN** o **BODEGUERO** |

## 6. Endpoints pendientes de esta referencia

Quedan sin implementar la vista previa de totales (`POST /api/ventas/calcular`), la consulta del historial de precios y una API de auditoría. La sección 4 documenta los flujos de esta revisión. El documento `docs/integracion-api.md` también describe propuestas que requieren conciliarse con la API actual.

## 7. Notas de implementación para `api/cliente.ts`

1. Base URL: en dev vacía (proxy `/api` → `:8080`); en producción `VITE_API_URL` si cambia de origen.
2. `credentials: 'include'` en todas las llamadas.
3. Sesión vigente se consulta con `GET /api/auth/sesion` (D-C3).
4. `401` (sin cuerpo) ⇒ cerrar estado de sesión y volver a `/login`.
5. `403` ⇒ mostrar «No tienes permiso» sin tratarlo como falla.
6. Mostrar `mensaje` en español y usar `codigo` para reaccionar a la autorización de un descuento o a un conflicto de sesión de conteo.
