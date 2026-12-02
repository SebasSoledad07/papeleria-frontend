import { useQuery } from "@tanstack/react-query"
import { apiGet } from "@/api/cliente"
import type { Caja } from "@/api/tipos"

export function useCajaPorId(id: number | undefined) {
  return useQuery({
    queryKey: ["caja", id],
    queryFn: () => apiGet<Caja>(`/api/caja/${id}`),
    enabled: id !== undefined,
  })
}
