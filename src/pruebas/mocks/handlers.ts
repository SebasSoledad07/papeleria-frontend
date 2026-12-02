import { http, HttpResponse } from "msw"
import type {
  Categoria,
  ConteoSesion,
  EntradaProducto,
  Producto,
  Proveedor,
} from "@/api/tipos"

export const productosEjemplo: Producto[] = [
  {
    id: 1,
    codigoBarras: "7701234567890",
    nombre: "Lápiz Mirado N°2",
    marca: "Mirado",
    categoriaId: 1,
    categoriaNombre: "Escritura",
    proveedorId: 1,
    proveedorNombre: "Distribuidora Escolar",
    unidad: "UNIDAD",
    tarifaIva: "19",
    precioVenta: 1000,
    costo: 600,
    stock: 50,
    stockMinimo: 10,
    activo: true,
  },
  {
    id: 2,
    codigoBarras: "7709876543210",
    nombre: "Cuaderno cosido",
    marca: null,
    categoriaId: 2,
    categoriaNombre: "Cuadernos",
    proveedorId: null,
    proveedorNombre: null,
    unidad: "UNIDAD",
    tarifaIva: "5",
    precioVenta: 23800,
    costo: 18000,
    stock: 0,
    stockMinimo: 5,
    activo: true,
  },
]

export const categoriasEjemplo: Categoria[] = [
  { id: 1, nombre: "Escritura", activo: true },
  { id: 2, nombre: "Cuadernos", activo: true },
]

export const proveedoresEjemplo: Proveedor[] = [
  {
    id: 1,
    razonSocial: "Distribuidora Escolar",
    nit: "900123456",
    telefono: null,
    direccion: null,
    activo: true,
  },
]

// Almacén mutable que espeja la base de datos del backend. Los handlers de
// producto leen y escriben aquí; reiniciarCatalogo() restaura los ejemplos
// (se usa en beforeEach para no contaminar pruebas entre sí).
const catalogoProductos: Producto[] = productosEjemplo.map((p) => ({ ...p }))
let siguienteId = 3
let sesionConteo: ConteoSesion | undefined

export function reiniciarCatalogo() {
  catalogoProductos.length = 0
  catalogoProductos.push(...productosEjemplo.map((p) => ({ ...p })))
  siguienteId = 3
  sesionConteo = undefined
}

function aProducto(entrada: EntradaProducto, codigoBarras: string, anterior?: Producto): Producto {
  const categoria = categoriasEjemplo.find(
    (c) => c.id === entrada.categoriaId,
  )
  const proveedor = proveedoresEjemplo.find(
    (p) => p.id === entrada.proveedorId,
  )
  return {
    id: siguienteId++,
    codigoBarras,
    nombre: entrada.nombre,
    marca: entrada.marca ?? null,
    categoriaId: entrada.categoriaId,
    categoriaNombre: categoria?.nombre ?? null,
    proveedorId: entrada.proveedorId ?? null,
    proveedorNombre: proveedor?.razonSocial ?? null,
    unidad: entrada.unidad,
    tarifaIva: entrada.tarifaIva,
    precioVenta: entrada.precioVenta ?? anterior?.precioVenta ?? null,
    costo: entrada.costo ?? anterior?.costo,
    stock: entrada.stockInicial ?? 0,
    stockMinimo: entrada.stockMinimo ?? null,
    activo: true,
  }
}

export const handlers = [
  http.get("/api/auth/csrf", () =>
    new HttpResponse(null, { status: 204, headers: { "X-XSRF-TOKEN": "token-de-prueba" } }),
  ),
  http.get("/api/auth/sesion", () =>
    HttpResponse.json({ nombre: "Administrador", rol: "ADMIN" }),
  ),
  http.post("/api/auth/logout", () => new HttpResponse(null, { status: 204 })),
  http.get("/api/producto", () =>
    HttpResponse.json(catalogoProductos.filter((p) => p.activo)),
  ),
  http.get("/api/producto/inactivos", () =>
    HttpResponse.json(catalogoProductos.filter((p) => !p.activo)),
  ),
  http.get("/api/producto/buscar", ({ request }) => {
    const q = new URL(request.url).searchParams.get("q")?.toLowerCase() ?? ""
    return HttpResponse.json(
      catalogoProductos.filter(
        (p) => p.activo && p.nombre.toLowerCase().includes(q),
      ),
    )
  }),
  http.get("/api/producto/codigo/:codigo", ({ params }) => {
    const encontrado = catalogoProductos.find(
      (p) => p.activo && p.codigoBarras === params.codigo,
    )
    if (!encontrado) return new HttpResponse(null, { status: 404 })
    return HttpResponse.json(encontrado)
  }),
  http.get("/api/categoria", () => HttpResponse.json(categoriasEjemplo)),
  http.get("/api/proveedor", () => HttpResponse.json(proveedoresEjemplo)),
  http.get("/api/catalogo/codigo/:codigo", ({ params }) => {
    // Los códigos que empiezan por 880 simulan datos externos (RN-16);
    // cualquier otro devuelve la sugerencia vacía.
    const codigo = String(params.codigo)
    if (codigo.startsWith("880")) {
      return HttpResponse.json({
        codigo,
        nombre: "Borrador tinto",
        marca: "Papelería Central",
        categoria: "Útiles",
      })
    }
    return HttpResponse.json({ codigo, nombre: null, marca: null, categoria: null })
  }),
  http.post("/api/producto", async ({ request }) => {
    const entrada = (await request.json()) as EntradaProducto
    const codigoBarras = entrada.codigoBarras || `2${Date.now().toString().slice(3, 13)}`
    const creado = aProducto(entrada, codigoBarras)
    creado.activo = creado.precioVenta !== null
    catalogoProductos.push(creado)
    return HttpResponse.json(creado)
  }),
  http.put("/api/producto/:id", async ({ params, request }) => {
    const id = Number(params.id)
    const entrada = (await request.json()) as EntradaProducto
    const encontrado = catalogoProductos.find((p) => p.id === id)
    if (!encontrado) return new HttpResponse(null, { status: 404 })
    const actualizado = {
      ...encontrado,
      ...aProducto(entrada, entrada.codigoBarras || encontrado.codigoBarras, encontrado),
      id,
      activo: encontrado.activo,
    }
    const indice = catalogoProductos.indexOf(encontrado)
    catalogoProductos[indice] = actualizado
    return HttpResponse.json(actualizado)
  }),
  http.put("/api/producto/:id/inactivar", ({ params }) => {
    const id = Number(params.id)
    const encontrado = catalogoProductos.find((p) => p.id === id)
    if (!encontrado) return new HttpResponse(null, { status: 404 })
    const inactivo = { ...encontrado, activo: false }
    catalogoProductos[catalogoProductos.indexOf(encontrado)] = inactivo
    return HttpResponse.json(inactivo)
  }),
  http.put("/api/producto/:id/activar", ({ params }) => {
    const id = Number(params.id)
    const encontrado = catalogoProductos.find((p) => p.id === id)
    if (!encontrado) return new HttpResponse(null, { status: 404 })
    if (encontrado.precioVenta == null) {
      return HttpResponse.json({ mensaje: "El precio de venta debe ser mayor a cero." }, { status: 400 })
    }
    const activo = { ...encontrado, activo: true }
    catalogoProductos[catalogoProductos.indexOf(encontrado)] = activo
    return HttpResponse.json(activo)
  }),
  http.get("/api/inventario/productos/:id/kardex", () =>
    HttpResponse.json([]),
  ),
  http.post("/api/inventario/compras", async ({ request }) => {
    const entrada = (await request.json()) as {
      proveedorId: number
      numeroFactura: string
      observacion?: string
      detalle: { productoId: number; cantidad: number; costoUnitario: number }[]
    }
    const detalle = entrada.detalle.map((d) => {
      const producto = catalogoProductos.find((p) => p.id === d.productoId)
      if (producto) {
        producto.stock += d.cantidad
      }
      return {
        productoId: d.productoId,
        codigoBarras: producto?.codigoBarras ?? "",
        productoNombre: producto?.nombre ?? "",
        cantidad: d.cantidad,
        costoUnitario: d.costoUnitario,
      }
    })
    return HttpResponse.json({
      id: Date.now(),
      proveedorId: entrada.proveedorId,
      proveedorRazonSocial: "Proveedor",
      numeroFactura: entrada.numeroFactura,
      fecha: new Date().toISOString(),
      observacion: entrada.observacion ?? null,
      detalle,
    })
  }),
  http.post("/api/inventario/:id/ajuste-positivo", async ({ params, request }) => {
    const id = Number(params.id)
    const body = (await request.json()) as { cantidad: number; motivo: string }
    const producto = catalogoProductos.find((p) => p.id === id)
    if (producto) producto.stock += body.cantidad
    return new HttpResponse(null, { status: 204 })
  }),
  http.post("/api/inventario/:id/ajuste-negativo", async ({ params, request }) => {
    const id = Number(params.id)
    const body = (await request.json()) as { cantidad: number; motivo: string }
    const producto = catalogoProductos.find((p) => p.id === id)
    if (producto) producto.stock -= body.cantidad
    return new HttpResponse(null, { status: 204 })
  }),
  http.get("/api/inventario/conteo-fisico/sesiones/abierta", () =>
    sesionConteo?.estado === "ABIERTA"
      ? HttpResponse.json(sesionConteo)
      : new HttpResponse(null, { status: 404 }),
  ),
  http.post("/api/inventario/conteo-fisico/sesiones", () => {
    if (sesionConteo?.estado === "ABIERTA") {
      return HttpResponse.json({ codigo: "CONTEO_YA_ABIERTO" }, { status: 400 })
    }
    sesionConteo = {
      id: (sesionConteo?.id ?? 0) + 1,
      estado: "ABIERTA",
      creadoPor: 1,
      creadoEn: new Date().toISOString(),
      cerradoEn: null,
      aplicadoPor: null,
      detalles: [],
    }
    return HttpResponse.json(sesionConteo, { status: 201 })
  }),
  http.post("/api/inventario/conteo-fisico/sesiones/:id/productos/:productoId", async ({ params, request }) => {
    const producto = catalogoProductos.find((p) => p.id === Number(params.productoId))
    if (!producto || !sesionConteo || sesionConteo.id !== Number(params.id)) {
      return new HttpResponse(null, { status: 404 })
    }
    const { cantidadContada } = (await request.json()) as { cantidadContada: number }
    const captura = {
      productoId: producto.id,
      cantidadContada,
      stockAlContar: producto.stock,
      diferencia: cantidadContada - producto.stock,
      contadoEn: new Date().toISOString(),
    }
    sesionConteo.detalles = [
      ...sesionConteo.detalles.filter((detalle) => detalle.productoId !== producto.id),
      captura,
    ]
    return HttpResponse.json(captura)
  }),
  http.post("/api/inventario/conteo-fisico/sesiones/:id/:accion", ({ params }) => {
    if (!sesionConteo || sesionConteo.id !== Number(params.id)) {
      return new HttpResponse(null, { status: 404 })
    }
    sesionConteo.cerradoEn = new Date().toISOString()
    if (params.accion === "cancelar") {
      sesionConteo.estado = "CANCELADA"
      return HttpResponse.json(sesionConteo)
    }
    const ajustes = sesionConteo.detalles.filter((detalle) => detalle.diferencia !== 0)
    for (const detalle of ajustes) {
      const producto = catalogoProductos.find((p) => p.id === detalle.productoId)
      if (producto) producto.stock += detalle.diferencia
    }
    sesionConteo.estado = "APLICADA"
    sesionConteo.aplicadoPor = 1
    return HttpResponse.json({ ajustesAplicados: ajustes.length })
  }),
  http.get("/api/caja/abierta", () =>
    HttpResponse.json({
      id: 1,
      usuarioId: 1,
      usuarioNombre: "Administrador",
      estado: "ABIERTA",
      baseEfectivo: 100000,
      apertura: new Date().toISOString(),
      cierre: null,
      efectivoContado: null,
      diferencia: null,
    }),
  ),
  http.get("/api/caja/:id", ({ params }) =>
    HttpResponse.json({ id: Number(params.id), estado: "ABIERTA" }),
  ),
  http.post("/api/caja/abrir", async ({ request }) => {
    const body = (await request.json()) as { baseEfectivo: number }
    return HttpResponse.json({
      id: 1,
      usuarioId: 1,
      usuarioNombre: "Administrador",
      estado: "ABIERTA",
      baseEfectivo: body.baseEfectivo,
      apertura: new Date().toISOString(),
      cierre: null,
      efectivoContado: null,
      diferencia: null,
    })
  }),
  http.post("/api/caja/:id/cerrar", async ({ request }) => {
    const body = (await request.json()) as { efectivoContado: number }
    return HttpResponse.json({
      id: 1,
      usuarioId: 1,
      usuarioNombre: "Administrador",
      estado: "CERRADA",
      baseEfectivo: 100000,
      apertura: new Date().toISOString(),
      cierre: new Date().toISOString(),
      efectivoContado: body.efectivoContado,
      diferencia: 0,
    })
  }),
  http.get("/api/venta", () => HttpResponse.json([])),
  http.get("/api/venta/:id", ({ params }) =>
    HttpResponse.json({
      id: Number(params.id),
      consecutivo: 1,
      cajaId: 1,
      usuarioId: 1,
      usuarioNombre: "Administrador",
      clienteId: null,
      clienteNombre: null,
      fecha: new Date().toISOString(),
      estado: "CONFIRMADA",
      subtotal: 1000,
      descuentoTotal: 0,
      ivaTotal: 190,
      total: 1000,
      cambio: 0,
      motivoAnulacion: null,
      descuentoAutorizadoPor: null,
      detalle: [],
      pagos: [],
    }),
  ),
  http.post("/api/venta", async ({ request }) => {
    const body = (await request.json()) as {
      items: { productoId: number; cantidad: number }[]
    }
    return HttpResponse.json({
      id: Date.now(),
      consecutivo: 1,
      cajaId: 1,
      usuarioId: 1,
      usuarioNombre: "Administrador",
      clienteId: null,
      clienteNombre: null,
      fecha: new Date().toISOString(),
      estado: "CONFIRMADA",
      subtotal: 1000,
      descuentoTotal: 0,
      ivaTotal: 190,
      total: 1000,
      cambio: 0,
      motivoAnulacion: null,
      descuentoAutorizadoPor: null,
      detalle: body.items.map((i, idx) => ({
        id: idx + 1,
        productoId: i.productoId,
        productoNombre: "Producto",
        cantidad: i.cantidad,
        precioUnitario: 1000,
        base: 810,
        iva: 190,
        descuento: 0,
        totalLinea: 1000,
      })),
      pagos: [],
    })
  }),
  http.post("/api/venta/:id/anular", async ({ params, request }) => {
    const body = (await request.json()) as { motivo: string }
    return HttpResponse.json({
      id: Number(params.id),
      consecutivo: 1,
      cajaId: 1,
      usuarioId: 1,
      usuarioNombre: "Administrador",
      clienteId: null,
      clienteNombre: null,
      fecha: new Date().toISOString(),
      estado: "ANULADA",
      subtotal: 1000,
      descuentoTotal: 0,
      ivaTotal: 190,
      total: 1000,
      cambio: 0,
      motivoAnulacion: body.motivo,
      descuentoAutorizadoPor: null,
      detalle: [],
      pagos: [],
    })
  }),
  http.get("/api/venta/:id/tirilla", () =>
    new HttpResponse("<html><body>Tirilla</body></html>", {
      headers: { "Content-Type": "text/html" },
    }),
  ),
  http.post("/api/cliente", async ({ request }) => {
    const body = (await request.json()) as {
      tipoDocumento: string
      numeroDocumento: string
      nombre: string
      telefono?: string
    }
    return HttpResponse.json({
      id: Date.now(),
      tipoDocumento: body.tipoDocumento,
      numeroDocumento: body.numeroDocumento,
      nombre: body.nombre,
      telefono: body.telefono ?? null,
    })
  }),
  http.get("/api/cliente/:id", ({ params }) =>
    HttpResponse.json({
      id: Number(params.id),
      tipoDocumento: "CC",
      numeroDocumento: "123",
      nombre: "Cliente",
      telefono: null,
    }),
  ),
  http.get("/api/reporte/panel", () =>
    HttpResponse.json({
      ventasHoy: { total: 1000, numero: 2 },
      stock: [
        { estado: "AGOTADO", cantidad: 1 },
        { estado: "NORMAL", cantidad: 5 },
      ],
    }),
  ),
  http.get("/api/reporte/:nombre", () => HttpResponse.json([])),
  http.get("/api/reporte/exportar", () =>
    new HttpResponse(new Blob(["data"]), {
      headers: { "Content-Type": "application/octet-stream" },
    }),
  ),
]
