import { useMutation, useQueryClient } from "@tanstack/react-query"
import { notificarExito } from "@/lib/notificaciones"
import { apiPost } from "@/api/cliente"

export function useAnularVenta() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (datos: { id: number; motivo: string }) =>
      apiPost<void>(`/api/venta/${datos.id}/anular`, { motivo: datos.motivo }),
    onSuccess: () => notificarExito("Venta anulada."),
    onSettled: (_d, _e, datos) => {
      void queryClient.invalidateQueries({ queryKey: ["venta", datos.id] })
      void queryClient.invalidateQueries({ queryKey: ["ventas"] })
    },
  })
}
