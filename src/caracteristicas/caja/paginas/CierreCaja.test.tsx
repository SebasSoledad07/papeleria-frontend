import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { http, HttpResponse } from "msw"
import { expect, it } from "vitest"
import { Notificaciones } from "@/componentes/comunes/Notificaciones"
import { servidor } from "@/pruebas/mocks/servidor"
import { CierreCaja } from "./CierreCaja"

it("confirma el cierre y conserva el cuadre cuando la caja deja de estar abierta (RN-41)", async () => {
  let cajaAbierta = true
  let consultasDeCajaCerrada = 0
  servidor.use(
    http.get("/api/caja/abierta", () => {
      if (cajaAbierta) return HttpResponse.json({ id: 1 })
      consultasDeCajaCerrada++
      return HttpResponse.json({ mensaje: "No hay caja abierta." }, { status: 400 })
    }),
    http.post("/api/caja/1/cerrar", () => {
      cajaAbierta = false
      return HttpResponse.json({ id: 1, baseEfectivo: 500, efectivoContado: 1000, diferencia: 100 })
    }),
  )

  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={cliente}>
      <Notificaciones><CierreCaja /></Notificaciones>
    </QueryClientProvider>,
  )
  const usuario = userEvent.setup()
  await usuario.type(await screen.findByLabelText("Efectivo contado"), "1000")
  await usuario.click(screen.getByRole("button", { name: "Cerrar caja" }))

  expect(await screen.findByText("Caja cerrada.")).toBeVisible()
  await waitFor(() => expect(consultasDeCajaCerrada).toBeGreaterThan(0))
  expect(screen.getByText("Efectivo contado: $ 1.000")).toBeVisible()
  expect(screen.getByText("Diferencia: $ 100")).toBeVisible()
})
