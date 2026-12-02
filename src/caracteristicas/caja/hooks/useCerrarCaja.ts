import { useMutation, useQueryClient } from "@tanstack/react-query"
import { notificarExito } from "@/lib/notificaciones"
import { apiPost } from "@/api/cliente"
import type { Caja, CierreCaja } from "@/api/tipos"

export function useCerrarCaja() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (datos: { id: number; entrada: CierreCaja }) =>
      apiPost<Caja>(`/api/caja/${datos.id}/cerrar`, datos.entrada),
    onSuccess: () => notificarExito("Caja cerrada."),
    onSettled: (_resultado, _error, { id }) => {
      void queryClient.invalidateQueries({ queryKey: ["caja-abierta"] })
      void queryClient.invalidateQueries({ queryKey: ["caja", id] })
    },
  })
}
