import { useMutation, useQueryClient } from "@tanstack/react-query"
import { notificarExito } from "@/lib/notificaciones"
import { peticionApi } from "@/api/cliente"
import type { Producto } from "@/api/tipos"

// Reactiva un producto inactivo (RF-07, RN-17).
export function useActivarProducto() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      peticionApi<Producto>(`/api/producto/${id}/activar`, { method: "PUT" }),
    onSuccess: () => notificarExito("Producto reactivado."),
    onSettled: (_datos, _error, id) => {
      void queryClient.invalidateQueries({ queryKey: ["productos"] })
      void queryClient.invalidateQueries({ queryKey: ["producto", id] })
      void queryClient.invalidateQueries({ queryKey: ["producto-codigo"] })
    },
  })
}
