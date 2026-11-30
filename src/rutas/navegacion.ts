import type { LucideIcon } from "lucide-react"
import {
  LayoutDashboardIcon,
  PackageIcon,
  SettingsIcon,
  TagsIcon,
  BarChart3Icon,
  ReceiptIcon,
  ShoppingCartIcon,
  SlidersHorizontalIcon,
  TruckIcon,
  UsersIcon,
  WarehouseIcon,
} from "lucide-react"
import type { Rol } from "@/api/tipos"
import { matchPath } from "react-router-dom"

export interface ElementoMenu {
  ruta: string
  etiqueta: string
  icono: LucideIcon
  roles: Rol[]
}

// El menú es comodidad: solo lista las pantallas ya construidas y oculta las
// que el rol no puede usar. El backend vuelve a validar cada petición.
export const menu: ElementoMenu[] = [
  {
    ruta: "/",
    etiqueta: "Panel",
    icono: LayoutDashboardIcon,
    roles: ["ADMIN", "CAJERO", "BODEGUERO"],
  },
  {
    ruta: "/productos",
    etiqueta: "Productos",
    icono: PackageIcon,
    roles: ["ADMIN", "CAJERO", "BODEGUERO"],
  },
  {
    ruta: "/caja",
    etiqueta: "Caja",
    icono: ShoppingCartIcon,
    roles: ["ADMIN", "CAJERO"],
  },
  {
    ruta: "/ventas",
    etiqueta: "Ventas",
    icono: ReceiptIcon,
    roles: ["ADMIN", "CAJERO"],
  },
  {
    ruta: "/reportes",
    etiqueta: "Reportes",
    icono: BarChart3Icon,
    roles: ["ADMIN", "BODEGUERO"],
  },
  {
    ruta: "/inventario/compras",
    etiqueta: "Inventario",
    icono: WarehouseIcon,
    roles: ["ADMIN", "BODEGUERO"],
  },
  { ruta: "/usuarios", etiqueta: "Usuarios", icono: UsersIcon, roles: ["ADMIN"] },
  {
    ruta: "/categorias",
    etiqueta: "Categorías",
    icono: TagsIcon,
    roles: ["ADMIN"],
  },
  {
    ruta: "/proveedores",
    etiqueta: "Proveedores",
    icono: TruckIcon,
    roles: ["ADMIN"],
  },
  {
    ruta: "/configuracion",
    etiqueta: "Configuración",
    icono: SettingsIcon,
    roles: ["ADMIN"],
  },
  {
    ruta: "/preferencias",
    etiqueta: "Preferencias",
    icono: SlidersHorizontalIcon,
    roles: ["ADMIN", "CAJERO", "BODEGUERO"],
  },
]

export function menuPorRol(rol: Rol | undefined): ElementoMenu[] {
  if (!rol) return []
  return menu.filter((item) => item.roles.includes(rol))
}

const seccionesDeRegreso = [
  { paginas: ["/productos/nuevo", "/productos/:id/kardex"], ruta: "/productos", etiqueta: "Volver a Productos" },
  { paginas: ["/caja/cierre"], ruta: "/caja", etiqueta: "Volver a Caja" },
  { paginas: ["/ventas/:id"], ruta: "/ventas", etiqueta: "Volver a Ventas" },
  { paginas: ["/reportes/:nombre"], ruta: "/reportes", etiqueta: "Volver a Reportes" },
  { paginas: ["/inventario/ajustes", "/inventario/conteo"], ruta: "/inventario/compras", etiqueta: "Volver a Inventario" },
]

export function regresoParaRuta(ruta: string, rol: Rol | undefined) {
  if (ruta === "/") return null

  const seccion = seccionesDeRegreso.find(({ paginas }) => paginas.some((pagina) => matchPath(pagina, ruta)))
  if (seccion && menuPorRol(rol).some((elemento) => elemento.ruta === seccion.ruta)) {
    return { ruta: seccion.ruta, etiqueta: seccion.etiqueta }
  }

  return { ruta: "/", etiqueta: "Volver al panel" }
}
