import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { it, expect } from "vitest"
import { apiGet, apiPost } from "@/api/cliente"
import type { Producto } from "@/api/tipos"
import { Conteo } from "./Conteo"

function renderConteo() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={cliente}><Conteo /></QueryClientProvider>)
}

it("retoma las capturas y aplica la diferencia sobre el stock vigente (RN-46)", async () => {
  const usuario = userEvent.setup()
  const primeraVista = renderConteo()
  await usuario.click(await screen.findByRole("button", { name: "Iniciar conteo" }))
  await usuario.type(await screen.findByLabelText("Escanear producto"), "7701234567890{Enter}")
  await usuario.type(await screen.findByLabelText("Cantidad contada"), "48")
  await usuario.click(screen.getByRole("button", { name: "Guardar captura" }))
  const fila = await screen.findByRole("row", { name: /Lápiz Mirado N°2/ })
  expect(within(fila).getByText("-2")).toBeInTheDocument()
  primeraVista.unmount()

  await apiPost("/api/inventario/1/ajuste-positivo", { cantidad: 3, motivo: "Prueba RN-46" })
  renderConteo()
  const retomada = await screen.findByRole("row", { name: /Lápiz Mirado N°2/ })
  expect(within(retomada).getByText("50")).toBeInTheDocument()
  expect(within(retomada).getByText("48")).toBeInTheDocument()
  await usuario.click(screen.getByRole("button", { name: "Aplicar conteo" }))
  await usuario.click(screen.getByRole("button", { name: "Confirmar ajustes" }))
  expect(await screen.findByRole("status")).toHaveTextContent("Ajustes registrados: 1")
  const producto = await apiGet<Producto>("/api/producto/codigo/7701234567890")
  expect(producto.stock).toBe(51)
})
