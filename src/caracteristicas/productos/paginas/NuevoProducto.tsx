import { CameraIcon, ScanLineIcon } from "lucide-react"
import { useMemo, useState } from "react"
import { ProblemaApi } from "@/api/errores"
import type { EntradaProducto, Producto } from "@/api/tipos"
import { useSesion } from "@/caracteristicas/autenticacion"
import { useCategorias } from "@/caracteristicas/categorias"
import { AvisoError } from "@/componentes/comunes/AvisoError"
import { PaginaTitulo } from "@/componentes/comunes/PaginaTitulo"
import { Button } from "@/componentes/ui/button"
import { CamaraEscaner, CampoCodigo, FotoEscaner } from "@/escaner"
import { ProductoDialogo } from "../componentes/ProductoDialogo"
import { useProductoPorCodigo } from "../hooks/useProductoPorCodigo"
import { useProductosInactivos } from "../hooks/useProductos"
import { useSugerencia } from "../hooks/useSugerencia"

function esNoEncontrado(error: unknown): boolean {
  return error instanceof ProblemaApi && error.estado === 404
}

// Compara nombres ignorando acentos y mayúsculas, para prefill de categoría
// desde la sugerencia del catálogo externo (RN-16).
function mismoNombre(a: string, b: string): boolean {
  const limpiar = (texto: string) =>
    texto.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").trim()
  return limpiar(a) === limpiar(b)
}

interface Dialogo {
  producto?: Producto
  porDefecto?: Partial<EntradaProducto>
  aviso?: string
}

export function NuevoProducto() {
  const [codigo, setCodigo] = useState<string | null>(null)
  const [cameraActiva, setCameraActiva] = useState(false)
  // Código cuyo diálogo ya se cerró: no se vuelve a abrir hasta un nuevo
  // escaneo. Todo es derivado de las queries, sin efectos (react-hooks v6).
  const [descartado, setDescartado] = useState<string | null>(null)

  const categorias = useCategorias()
  const sesion = useSesion()
  const busqueda = useProductoPorCodigo(codigo)
  const noRegistrado =
    busqueda.isError && esNoEncontrado(busqueda.error) && codigo !== null
  // RN-17 y RN-48: la búsqueda por código solo entrega activos.
  const buscarInactivo = noRegistrado && sesion.data?.rol === "ADMIN"
  const inactivos = useProductosInactivos(buscarInactivo)
  // RN-14: la API guarda UPC-A como EAN-13.
  const codigoNormalizado = codigo?.length === 12 ? `0${codigo}` : codigo
  const inactivo = buscarInactivo
    ? inactivos.data?.find((p) => p.codigoBarras === codigoNormalizado)
    : undefined
  const buscarSugerencia = noRegistrado && sesion.isSuccess &&
    (!buscarInactivo || (inactivos.isSuccess && !inactivo))
  const sugerencia = useSugerencia(codigo, buscarSugerencia)

  const encontrado = busqueda.isSuccess ? busqueda.data : inactivo
  const sugerido = buscarSugerencia && sugerencia.isSuccess ? sugerencia.data : undefined
  const esAdmin = sesion.data?.rol === "ADMIN"

  const dialogo = useMemo<Dialogo | null>(() => {
    if (codigo === null || codigo === descartado) return null
    if (encontrado) {
      return {
        producto: encontrado,
        aviso: encontrado.activo
          ? "Este código ya está registrado. Puedes editarlo aquí."
          : "Este código ya está registrado y el producto está inactivo. Edítalo o reactívalo.",
      }
    }
    if (sugerido) {
      // Código nuevo: sugerencia del catálogo externo (RF-02, RN-16).
      const categoriaNombre = sugerido.categoria
      const categoria = categoriaNombre
        ? categorias.data?.find((c) => mismoNombre(c.nombre, categoriaNombre))
        : undefined
      return {
        porDefecto: {
          codigoBarras: codigo,
          nombre: sugerido.nombre ?? undefined,
          marca: sugerido.marca ?? undefined,
          categoriaId: categoria?.id,
        },
        aviso: esAdmin
          ? "Revisa los datos sugeridos por el catálogo y completa el precio."
          : "Revisa los datos sugeridos por el catálogo. El producto quedará pendiente de precio y activación.",
      }
    }
    return null
  }, [codigo, descartado, encontrado, sugerido, categorias.data, esAdmin])

  function manejarCodigo(leido: string) {
    setDescartado(null)
    setCodigo(leido)
    setCameraActiva(false)
  }

  function cerrar() {
    setDescartado(codigo)
  }

  const consultando =
    codigo !== null &&
    dialogo === null &&
    (busqueda.isFetching ||
      (buscarInactivo && inactivos.isPending) ||
      busqueda.isPending ||
      (noRegistrado && sesion.isPending) ||
      (buscarSugerencia && sugerencia.isPending))

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PaginaTitulo
        titulo="Nuevo producto"
        descripcion="Escanea el código de barras para autocompletar los datos. Si no está registrado, se consulta el catálogo externo."
      />

      <section className="space-y-4 rounded-xl border bg-card/60 p-4 sm:p-5">
        <div className="flex items-center gap-2 text-sm font-medium">
          <span className="flex size-8 items-center justify-center rounded-md bg-primary/10 text-primary">
            <ScanLineIcon className="size-4" aria-hidden />
          </span>
          Escanear producto
        </div>
        <CampoCodigo
          marcador="Escanea o escribe el código de barras…"
          onCodigo={manejarCodigo}
        />
        <div className="flex flex-wrap gap-3">
          {cameraActiva ? (
            <div className="w-full max-w-md">
              <CamaraEscaner
                onCodigo={manejarCodigo}
                cerrarTrasLectura
                alCerrar={() => setCameraActiva(false)}
              />
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={() => setCameraActiva(true)}
            >
              <CameraIcon className="size-4" aria-hidden />
              Leer con la cámara
            </Button>
          )}
          <FotoEscaner onCodigo={manejarCodigo} />
        </div>
        {consultando ? (
          <p className="text-sm text-muted-foreground" aria-live="polite">
            Consultando el código…
          </p>
        ) : null}
        {busqueda.isError && !noRegistrado ? (
          <AvisoError error={busqueda.error} />
        ) : null}
        {buscarInactivo && inactivos.isError ? <AvisoError error={inactivos.error} /> : null}
        {buscarSugerencia && sugerencia.isError ? (
          <AvisoError error={sugerencia.error} />
        ) : null}
      </section>

      {dialogo ? (
        <ProductoDialogo {...dialogo} onCerrar={cerrar} />
      ) : null}
    </div>
  )
}
