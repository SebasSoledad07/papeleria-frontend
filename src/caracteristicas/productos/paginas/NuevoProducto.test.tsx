import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { http, HttpResponse } from "msw"
import { MemoryRouter } from "react-router-dom"
import { beforeEach, describe, expect, it } from "vitest"
import type { Producto } from "@/api/tipos"
import { Notificaciones } from "@/componentes/comunes/Notificaciones"
import { reiniciarCatalogo } from "@/pruebas/mocks/handlers"
import { servidor } from "@/pruebas/mocks/servidor"
import { NuevoProducto } from "./NuevoProducto"

const productoInactivo: Producto = {
  ...productoEsperado(),
  activo: false,
}

function productoEsperado(): Producto {
  return {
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
  }
}

function renderNuevoProducto() {
  const cliente = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={cliente}>
      <Notificaciones>
        <MemoryRouter>
          <NuevoProducto />
        </MemoryRouter>
      </Notificaciones>
    </QueryClientProvider>,
  )
}

async function escanear(usuario: ReturnType<typeof userEvent.setup>, codigo: string) {
  const campo = screen.getByPlaceholderText("Escanea o escribe el código de barras…")
  await usuario.type(campo, codigo)
  await usuario.keyboard("{Enter}")
}

describe("NuevoProducto", () => {
  beforeEach(() => reiniciarCatalogo())

  it("abre la edición al escanear un código ya registrado (RN-13)", async () => {
    const usuario = userEvent.setup()
    renderNuevoProducto()

    await escanear(usuario, "7701234567890")

    const dialogo = await screen.findByRole("dialog")
    expect(within(dialogo).getByText("Editar producto")).toBeInTheDocument()
    expect(
      within(dialogo).getByText("Este código ya está registrado. Puedes editarlo aquí."),
    ).toBeInTheDocument()
    const nombre = within(dialogo).getByLabelText("Nombre")
    expect(nombre).toHaveValue("Lápiz Mirado N°2")
  })

  it("prellena el alta con la sugerencia del catálogo externo (RF-02, RN-16)", async () => {
    const usuario = userEvent.setup()
    renderNuevoProducto()

    await escanear(usuario, "8807654321098")

    const dialogo = await screen.findByRole("dialog")
    expect(within(dialogo).getByText("Nuevo producto")).toBeInTheDocument()
    expect(
      within(dialogo).getByText(
        "Revisa los datos sugeridos por el catálogo y completa el precio.",
      ),
    ).toBeInTheDocument()
    expect(within(dialogo).getByLabelText("Código de barras")).toHaveValue(
      "8807654321098",
    )
    expect(within(dialogo).getByLabelText("Nombre")).toHaveValue("Borrador tinto")
    expect(within(dialogo).getByLabelText("Marca")).toHaveValue(
      "Papelería Central",
    )
  })

  it("permite reactivar un producto inactivo escaneado (RN-17)", async () => {
    const usuario = userEvent.setup()
    let reactivado = false
    servidor.use(
      http.get("/api/producto/codigo/:codigo", () =>
        new HttpResponse(null, { status: 404 }),
      ),
      http.get("/api/producto/inactivos", () => HttpResponse.json([productoInactivo])),
      http.put("/api/producto/1/activar", () => {
        reactivado = true
        return HttpResponse.json({ ...productoInactivo, activo: true })
      }),
    )
    renderNuevoProducto()

    await escanear(usuario, "7701234567890")

    const dialogo = await screen.findByRole("dialog")
    expect(
      within(dialogo).getByText(
        "Este código ya está registrado y el producto está inactivo. Edítalo o reactívalo.",
      ),
    ).toBeInTheDocument()
    await usuario.click(
      within(dialogo).getByRole("button", { name: "Reactivar producto" }),
    )

    await waitFor(() => expect(reactivado).toBe(true))
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Editar producto" })).not.toBeInTheDocument()
    })
    expect(await screen.findByText("Producto reactivado.")).toBeVisible()
  })

  it("muestra el rechazo del alta y confirma el producto cuando el servidor lo guarda", async () => {
    let intentos = 0
    servidor.use(http.post("/api/producto", () => {
      intentos++
      if (intentos === 1) return HttpResponse.json({ mensaje: "No se pudo guardar todavía." }, { status: 400 })
      return HttpResponse.json({ ...productoEsperado(), id: 9, nombre: "Borrador tinto" })
    }))
    const usuario = userEvent.setup()
    renderNuevoProducto()

    await escanear(usuario, "8807654321098")
    const dialogo = within(await screen.findByRole("dialog", { name: "Nuevo producto" }))
    await usuario.selectOptions(dialogo.getByLabelText("Categoría"), "Cuadernos")
    await usuario.type(dialogo.getByLabelText("Precio de venta (IVA incluido)"), "1000")
    await usuario.type(await dialogo.findByLabelText("Costo"), "500")
    await usuario.click(dialogo.getByRole("button", { name: "Guardar" }))
    expect(await dialogo.findByRole("alert")).toHaveTextContent("No se pudo guardar todavía.")
    expect(screen.queryByText("Producto agregado.")).not.toBeInTheDocument()

    await usuario.click(dialogo.getByRole("button", { name: "Guardar" }))
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Nuevo producto" })).not.toBeInTheDocument())
    const aviso = within(screen.getByRole("region", { name: "Notificaciones" }))
    expect(await aviso.findByText("Producto agregado.")).toBeVisible()
    expect(aviso.getByText("Borrador tinto")).toBeVisible()
    await usuario.hover(aviso.getByRole("dialog", { name: "Producto agregado." }))
    await usuario.click(await aviso.findByRole("button", { name: "Cerrar notificación" }))
    await waitFor(() => expect(aviso.queryByText("Producto agregado.")).not.toBeInTheDocument())
  })

  it("no abre un diálogo nuevo tras cerrar el anterior hasta un nuevo escaneo", async () => {
    const usuario = userEvent.setup()
    renderNuevoProducto()

    await escanear(usuario, "7701234567890")
    const dialogo = await screen.findByRole("dialog")
    await usuario.click(within(dialogo).getByRole("button", { name: "Cancelar" }))

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    })
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })
})
