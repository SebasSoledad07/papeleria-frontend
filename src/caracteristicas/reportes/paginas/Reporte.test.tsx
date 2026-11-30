import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { http, HttpResponse } from "msw"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { expect, it } from "vitest"
import { Notificaciones } from "@/componentes/comunes/Notificaciones"
import { servidor } from "@/pruebas/mocks/servidor"
import { Reporte } from "./Reporte"

it("avisa si el servidor rechaza una exportación del reporte", async () => {
  servidor.use(
    http.get("/api/reporte/stock-bajo", () => HttpResponse.json([])),
    http.get("/api/reporte/exportar", () =>
      HttpResponse.json({ mensaje: "No tienes permiso para exportar." }, { status: 403 }),
    ),
  )

  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={cliente}>
      <Notificaciones>
        <MemoryRouter initialEntries={["/reportes/stock-bajo"]}>
          <Routes><Route path="/reportes/:nombre" element={<Reporte />} /></Routes>
        </MemoryRouter>
      </Notificaciones>
    </QueryClientProvider>,
  )
  const usuario = userEvent.setup()
  await usuario.click(await screen.findByRole("button", { name: "Excel" }))

  const aviso = within(screen.getByRole("region", { name: "Notificaciones" }))
  expect(await aviso.findByText("No se pudo exportar el reporte.")).toBeVisible()
  expect(aviso.getByText("No tienes permiso para exportar.")).toBeVisible()
  expect(aviso.queryByText("Descarga del reporte iniciada.")).not.toBeInTheDocument()
})
