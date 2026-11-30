import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import { http, HttpResponse } from "msw"
import { expect, it } from "vitest"
import { servidor } from "@/pruebas/mocks/servidor"
import { Configuracion } from "./Configuracion"

it("muestra las etiquetas de configuración sin referencias internas", async () => {
  servidor.use(http.get("/api/configuracion", () => HttpResponse.json([
    { clave: "stock_minimo_defecto", valor: "5", descripcion: "Stock mínimo por defecto (RN-25)" },
    { clave: "limite_descuento", valor: "10", descripcion: "Límite de descuento (%) (RN-33, RF-22)" },
  ])))
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={cliente}><Configuracion /></QueryClientProvider>)

  expect(await screen.findByLabelText("Stock mínimo por defecto")).toHaveValue("5")
  expect(screen.getByLabelText("Límite de descuento (%)")).toHaveValue("10")
  expect(screen.queryByText(/\b(?:RN|RF)-\d+/)).not.toBeInTheDocument()
})
