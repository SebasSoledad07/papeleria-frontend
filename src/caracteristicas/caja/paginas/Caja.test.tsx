import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { http, HttpResponse } from "msw"
import { MemoryRouter } from "react-router-dom"
import { expect, it } from "vitest"
import { servidor } from "@/pruebas/mocks/servidor"
import { Caja } from "./Caja"

it("solicita autorización cuando el servidor rechaza el descuento y borra la clave tras usarla (RN-33)", async () => {
  const envios: unknown[] = []
  servidor.use(
    http.get("/api/caja/abierta", () => HttpResponse.json({ id: 1, usuarioNombre: "Caja" })),
    http.get("/api/producto/codigo/2000000000008", () =>
      HttpResponse.json({ id: 1, nombre: "Cuaderno", precioVenta: 1000 }),
    ),
    http.post("/api/venta", async ({ request }) => {
      const entrada = await request.json()
      envios.push(entrada)
      if (envios.length === 1) {
        return HttpResponse.json({ codigo: "AUTORIZACION_DESCUENTO_REQUERIDA", mensaje: "Requiere aprobación." }, { status: 400 })
      }
      if (envios.length === 2) {
        return HttpResponse.json({ codigo: "AUTORIZACION_DESCUENTO_INVALIDA", mensaje: "Autorización inválida." }, { status: 400 })
      }
      return HttpResponse.json({ id: 17, consecutivo: 1 })
    }),
  )
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={cliente}><MemoryRouter><Caja /></MemoryRouter></QueryClientProvider>)
  const usuario = userEvent.setup()
  await usuario.click(await screen.findByLabelText("Escanear producto"))
  await usuario.paste("2000000000008")
  await usuario.keyboard("{Enter}")
  await screen.findByText("Cuaderno")
  await usuario.type(screen.getByLabelText("Descuento total"), "200")
  await usuario.click(screen.getByRole("button", { name: "Cobrar (F9)" }))
  await usuario.type(screen.getByLabelText("Valor del pago 1"), "800")
  expect(screen.queryByLabelText("Clave del administrador")).not.toBeInTheDocument()
  await usuario.click(screen.getByRole("button", { name: "Confirmar" }))

  const clave = await screen.findByLabelText("Clave del administrador")
  expect(envios).toHaveLength(1)
  expect(envios[0]).not.toHaveProperty("autorizacionDescuento")
  await usuario.type(screen.getByLabelText("Usuario del administrador"), "admin")
  await usuario.click(clave)
  await usuario.paste("incorrecta")
  await usuario.click(screen.getByRole("button", { name: "Confirmar" }))
  await screen.findByText("Autorización inválida.")
  expect(clave).toHaveValue("")

  await usuario.click(clave)
  await usuario.paste("prueba-correcta")
  await usuario.click(screen.getByRole("button", { name: "Confirmar" }))
  await screen.findByText("Venta #1 registrada.")
  expect(screen.getByRole("link", { name: "Ver venta" })).toHaveAttribute("href", "/ventas/17")
  expect(envios).toHaveLength(3)
  expect(envios[2]).toEqual(expect.objectContaining({
    autorizacionDescuento: { usuario: "admin", clave: "prueba-correcta" },
    descuentoTotal: 200,
    pagos: [{ medio: "EFECTIVO", valor: 800 }],
  }))
  expect(cliente.getMutationCache().getAll().map((mutacion) => mutacion.state.variables))
    .toEqual([envios[0], envios[0], envios[0]])
})
