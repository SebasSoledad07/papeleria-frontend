import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiGet, apiPost } from "@/api/cliente"
import { ProblemaApi } from "@/api/errores"
import type { ConteoDetalle, ConteoFisicoResultado, ConteoSesion } from "@/api/tipos"

const ruta = "/api/inventario/conteo-fisico/sesiones"
const clave = ["conteo-fisico", "abierta"] as const

async function consultarAbierta() {
  try {
    return await apiGet<ConteoSesion>(`${ruta}/abierta`)
  } catch (error) {
    if (error instanceof ProblemaApi && error.estado === 404) return null
    throw error
  }
}

type AccionConteo =
  | { tipo: "abrir" }
  | { tipo: "capturar"; sesionId: number; productoId: number; cantidadContada: number }
  | { tipo: "aplicar" | "cancelar"; sesionId: number }

// RN-46: la sesión abierta y las diferencias de las capturas vienen del servidor.
export function useConteoFisico() {
  const queryClient = useQueryClient()
  const consulta = useQuery({ queryKey: clave, queryFn: consultarAbierta })
  const escritura = useMutation({
    mutationFn: async (accion: AccionConteo) => {
      switch (accion.tipo) {
        case "abrir":
          try {
            await apiPost<ConteoSesion>(ruta, undefined)
          } catch (error) {
            if (!(error instanceof ProblemaApi && error.codigo === "CONTEO_YA_ABIERTO")) throw error
          }
          return undefined
        case "capturar":
          await apiPost<ConteoDetalle>(
            `${ruta}/${accion.sesionId}/productos/${accion.productoId}`,
            { cantidadContada: accion.cantidadContada },
          )
          return undefined
        case "cancelar":
          await apiPost<ConteoSesion>(`${ruta}/${accion.sesionId}/cancelar`, undefined)
          return undefined
        case "aplicar":
          return apiPost<ConteoFisicoResultado>(`${ruta}/${accion.sesionId}/aplicar`, undefined)
      }
    },
    onSettled: async (resultado, error, accion) => {
      if (error == null && (accion.tipo === "aplicar" || accion.tipo === "cancelar")) {
        queryClient.setQueryData(clave, null)
      }
      if (resultado && accion.tipo === "aplicar") {
        for (const recurso of ["productos", "producto-codigo", "kardex", "panel", "reporte"]) {
          void queryClient.invalidateQueries({ queryKey: [recurso] })
        }
      }
      await queryClient.invalidateQueries({ queryKey: clave })
    },
  })
  return { consulta, escritura }
}
