import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { http, HttpResponse } from "msw"
import { MemoryRouter } from "react-router-dom"
import { expect, it } from "vitest"
import { servidor } from "@/pruebas/mocks/servidor"
import { Ventas } from "./Ventas"

it("busca por el día completo en Bogotá y el consecutivo exacto (RF-27, RN-39)", async () => {
  const consultas: URLSearchParams[] = []
  const ventas = [2, 1].map((consecutivo) => ({
    id: consecutivo,
    consecutivo,
    fecha: "2026-11-30T04:59:59.999999Z",
    usuarioNombre: consecutivo === 2 ? "Cajero filtrado" : "Otro cajero",
    total: 1000,
    estado: "CONFIRMADA",
  }))
  servidor.use(http.get("/api/venta", ({ request }) => {
    const params = new URL(request.url).searchParams
    consultas.push(params)
    return HttpResponse.json(params.has("consecutivo") ? ventas.slice(0, 1) : ventas)
  }))
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={cliente}>
      <MemoryRouter><Ventas /></MemoryRouter>
    </QueryClientProvider>,
  )
  expect(await screen.findByText("Otro cajero")).toBeInTheDocument()
  expect([...consultas[0]]).toEqual([])

  const usuario = userEvent.setup()
  const consecutivo = screen.getByLabelText("Consecutivo")
  await usuario.type(consecutivo, "2")
  fireEvent.change(screen.getByLabelText("Desde"), { target: { value: "2026-11-29" } })
  fireEvent.change(screen.getByLabelText("Hasta"), { target: { value: "2026-11-29" } })
  await usuario.click(screen.getByRole("button", { name: "Buscar" }))

  expect(await screen.findByText("Cajero filtrado")).toBeInTheDocument()
  expect(screen.queryByText("Otro cajero")).not.toBeInTheDocument()
  expect(Object.fromEntries(consultas[1])).toEqual({
    desde: "2026-11-29T00:00:00-05:00",
    hasta: "2026-11-29T23:59:59.999999-05:00",
    consecutivo: "2",
  })
})
