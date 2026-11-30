import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { expect, it } from "vitest"
import { claveSesion } from "@/caracteristicas/autenticacion/hooks/useSesion"
import App from "./App"

it("permite regresar de un enlace directo al kárdex hasta el panel", async () => {
  const cliente = new QueryClient()
  cliente.setQueryData(claveSesion, { nombre: "Bodega", rol: "BODEGUERO" })
  render(
    <QueryClientProvider client={cliente}>
      <MemoryRouter initialEntries={["/productos/17/kardex"]}>
        <Routes>
          <Route path="/" element={<App />}>
            <Route index element={<h1>Panel</h1>} />
            <Route path="productos" element={<h1>Productos</h1>} />
            <Route path="productos/:id/kardex" element={<h1>Kárdex</h1>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )

  const usuario = userEvent.setup()
  const regreso = () => within(screen.getByRole("navigation", { name: "Regreso" }))
  await usuario.click(regreso().getByRole("link", { name: "Volver a Productos" }))
  expect(screen.getByRole("heading", { name: "Productos" })).toBeVisible()
  await usuario.click(regreso().getByRole("link", { name: "Volver al panel" }))
  expect(screen.getByRole("heading", { name: "Panel" })).toBeVisible()
  expect(screen.queryByRole("navigation", { name: "Regreso" })).not.toBeInTheDocument()
})
