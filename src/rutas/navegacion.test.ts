import { describe, expect, it } from "vitest"
import { menu, menuPorRol, regresoParaRuta } from "./navegacion"

describe("menuPorRol", () => {
  it("el administrador ve todo el menú", () => {
    expect(menuPorRol("ADMIN")).toHaveLength(menu.length)
  })

  it("el cajero ve el panel, productos, caja y ventas", () => {
    const rutas = menuPorRol("CAJERO").map((item) => item.ruta)
    expect(rutas).toEqual(["/", "/productos", "/caja", "/ventas", "/preferencias"])
  })

  it("el bodeguero ve el panel, productos, reportes e inventario", () => {
    const rutas = menuPorRol("BODEGUERO").map((item) => item.ruta)
    expect(rutas).toEqual(["/", "/productos", "/reportes", "/inventario/compras", "/preferencias"])
  })

  it("sin rol no muestra nada", () => {
    expect(menuPorRol(undefined)).toEqual([])
  })

  it("ninguna ruta de administración aparece para el cajero", () => {
    const rutas = menuPorRol("CAJERO").map((item) => item.ruta)
    expect(rutas).not.toContain("/usuarios")
    expect(rutas).not.toContain("/configuracion")
  })
})

describe("regresoParaRuta", () => {
  it.each([
    ["/productos/nuevo", "/productos"],
    ["/productos/32/kardex", "/productos"],
    ["/caja/cierre", "/caja"],
    ["/ventas/17", "/ventas"],
    ["/reportes/stock-bajo", "/reportes"],
    ["/inventario/ajustes", "/inventario/compras"],
    ["/inventario/conteo", "/inventario/compras"],
    ["/inventario/compras", "/"],
    ["/configuracion", "/"],
  ])("regresa de %s a %s sin historial", (ruta, destino) => {
    expect(regresoParaRuta(ruta, "ADMIN")?.ruta).toBe(destino)
  })

  it("vuelve al panel cuando el rol no puede acceder a la sección", () => {
    expect(regresoParaRuta("/reportes/stock-bajo", "CAJERO")?.ruta).toBe("/")
    expect(regresoParaRuta("/caja/cierre", "BODEGUERO")?.ruta).toBe("/")
  })

  it("el panel es el punto de inicio de la aplicación", () => {
    expect(regresoParaRuta("/", "ADMIN")).toBeNull()
  })
})
