import { useMutation, useQueryClient } from "@tanstack/react-query"
import { notificarExito } from "@/lib/notificaciones"
import { apiPost } from "@/api/cliente"
import type { Venta } from "@/api/tipos"

export function useAnularVenta() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (datos: { id: number; motivo: string }) =>
      apiPost<Venta>(`/api/venta/${datos.id}/anular`, { motivo: datos.motivo }),
    onSuccess: (venta) => {
      queryClient.setQueryData(["venta", venta.id], venta)
      for (const recurso of ["ventas", "caja-abierta", "productos", "producto-codigo", "kardex", "panel", "reporte"]) {
        void queryClient.invalidateQueries({ queryKey: [recurso] })
      }
      notificarExito("Venta anulada.")
    },
    onSettled: (_d, _e, datos) => {
      void queryClient.invalidateQueries({ queryKey: ["venta", datos.id] })
      void queryClient.invalidateQueries({ queryKey: ["caja"] })
    },
  })
}
