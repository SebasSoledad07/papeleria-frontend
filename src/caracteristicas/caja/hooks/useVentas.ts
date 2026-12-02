import { useQuery } from "@tanstack/react-query"
import { apiGet } from "@/api/cliente"
import type { Venta } from "@/api/tipos"

const DESFASE_BOGOTA = "-05:00"

export function useVentas(filtros: {
  desde?: string
  hasta?: string
  consecutivo?: number
}) {
  const params = new URLSearchParams()
  // RF-27, RN-39: la API usa límites inclusivos y PostgreSQL guarda microsegundos.
  if (filtros.desde) params.set("desde", `${filtros.desde}T00:00:00${DESFASE_BOGOTA}`)
  if (filtros.hasta) params.set("hasta", `${filtros.hasta}T23:59:59.999999${DESFASE_BOGOTA}`)
  if (filtros.consecutivo !== undefined) params.set("consecutivo", String(filtros.consecutivo))
  const qs = params.toString()
  return useQuery({
    queryKey: ["ventas", qs],
    queryFn: () =>
      apiGet<Venta[]>(`/api/venta${qs ? `?${qs}` : ""}`),
  })
}
