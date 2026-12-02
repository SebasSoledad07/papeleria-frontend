import { useMutation, useQueryClient } from "@tanstack/react-query"
import { notificarExito } from "@/lib/notificaciones"
import { peticionApi } from "@/api/cliente"
import type { Producto } from "@/api/tipos"

// Inactiva el producto en lugar de eliminarlo (RF-07, RN-17).
export function useInactivarProducto() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      peticionApi<Producto>(`/api/producto/${id}/inactivar`, { method: "PUT" }),
    onSuccess: () => notificarExito("Producto inactivado."),
    onSettled: (_datos, _error, id) => {
      void queryClient.invalidateQueries({ queryKey: ["productos"] })
      void queryClient.invalidateQueries({ queryKey: ["producto", id] })
      void queryClient.invalidateQueries({ queryKey: ["producto-codigo"] })
    },
  })
}
