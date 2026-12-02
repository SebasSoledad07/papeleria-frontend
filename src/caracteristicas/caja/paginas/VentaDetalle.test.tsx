import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import { http, HttpResponse } from "msw"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { expect, it } from "vitest"
import { servidor } from "@/pruebas/mocks/servidor"
import { VentaDetalle } from "./VentaDetalle"

function renderDetalle() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={cliente}>
      <MemoryRouter initialEntries={["/ventas/1"]}>
        <Routes><Route path="/ventas/:id" element={<VentaDetalle />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

it("oculta la anulación si la caja original está cerrada aunque haya otra caja abierta (RN-47)", async () => {
  servidor.use(http.get("/api/caja/1", () => HttpResponse.json({ id: 1, estado: "CERRADA" })))
  renderDetalle()
  expect(await screen.findByText("La caja de esta venta ya está cerrada.")).toBeInTheDocument()
  expect(screen.queryByRole("button", { name: "Anular" })).toBeNull()
})

it("oculta la anulación a CAJERO con una venta confirmada y caja abierta (RN-38)", async () => {
  servidor.use(http.get("/api/auth/sesion", () => HttpResponse.json({ nombre: "Cajero", rol: "CAJERO" })))
  renderDetalle()
  expect(await screen.findByText("CONFIRMADA")).toBeInTheDocument()
  expect(screen.queryByRole("button", { name: "Anular" })).toBeNull()
})
