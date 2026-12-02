import { http, HttpResponse } from "msw"
import { expect, it } from "vitest"
import { servidor } from "@/pruebas/mocks/servidor"
import { apiDelete, apiGet, apiPost, apiPut, apiSubir, peticionApi } from "./cliente"

it("consulta CSRF para login, logout y cada escritura, incluso si el servidor cambia el token", async () => {
  const llamadas: string[] = []
  let consultas = 0
  servidor.use(
    http.get("/api/auth/csrf", ({ request }) => {
      expect(request.credentials).toBe("include")
      llamadas.push("csrf")
      return new HttpResponse(null, { status: 204, headers: { "X-XSRF-TOKEN": String(++consultas) } })
    }),
    http.all("/api/:recurso/:accion", ({ request, params }) => {
      expect(request.credentials).toBe("include")
      llamadas.push(`${request.method} ${params.accion} ${request.headers.get("X-XSRF-TOKEN")}`)
      return new HttpResponse(null, { status: 204 })
    }),
  )

  await apiGet("/api/auth/sesion")
  await apiPost("/api/auth/login", {})
  await apiPut("/api/producto/1", {})
  await apiDelete("/api/proveedor/1")
  await peticionApi("/api/auth/logout", { method: "POST" })
  await apiPost("/api/auth/login", {})

  expect(llamadas).toEqual([
    "GET sesion null", "csrf", "POST login 1", "csrf", "PUT 1 2",
    "csrf", "DELETE 1 3", "csrf", "POST logout 4", "csrf", "POST login 5",
  ])
})

it("envía CSRF en multipart y permite que el navegador genere el límite", async () => {
  servidor.use(
    http.post("/api/codigos/decodificar", async ({ request }) => {
      expect(request.headers.get("X-XSRF-TOKEN")).toBe("token-de-prueba")
      expect(request.headers.get("Content-Type")).toMatch(/^multipart\/form-data;\s*boundary=/)
      expect((await request.formData()).get("archivo")).toBe("imagen")
      return HttpResponse.json({ codigo: "2000000000008" })
    }),
  )
  const datos = new FormData()
  datos.set("archivo", "imagen")
  await expect(apiSubir("/api/codigos/decodificar", datos)).resolves.toEqual({ codigo: "2000000000008" })
})

it("omite la escritura si el servidor no entregó el token", async () => {
  servidor.use(http.get("/api/auth/csrf", () => new HttpResponse(null, { status: 204 })))
  await expect(apiPost("/api/venta", {})).rejects.toMatchObject({ estado: 502, ruta: "/api/auth/csrf" })
})

it("no reintenta una escritura rechazada", async () => {
  let escrituras = 0
  servidor.use(
    http.post("/api/venta", () => {
      escrituras++
      return HttpResponse.json({ mensaje: "Acceso denegado" }, { status: 403 })
    }),
  )
  await expect(apiPost("/api/venta", {})).rejects.toMatchObject({ estado: 403 })
  expect(escrituras).toBe(1)
})
