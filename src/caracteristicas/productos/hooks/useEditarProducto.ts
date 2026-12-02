import { useMutation, useQueryClient } from "@tanstack/react-query"
import { notificarExito } from "@/lib/notificaciones"
import { apiPut } from "@/api/cliente"
import type { EntradaProducto, Producto } from "@/api/tipos"

interface Params {
  id: number
  entrada: EntradaProducto
}

// Edición de producto (RF-05); el cambio de precio queda en el historial del
// backend cuando el valor cambia (RN-07).
export function useEditarProducto() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, entrada }: Params) =>
      apiPut<Producto>(`/api/producto/${id}`, entrada),
    onSuccess: (producto) => notificarExito("Producto actualizado.", producto.nombre),
    onSettled: async (_datos, _error, { id }) => {
      // RN-48: refrescar el precio antes de que se pueda reabrir el inactivo para activarlo.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["productos"] }),
        queryClient.invalidateQueries({ queryKey: ["producto", id] }),
        queryClient.invalidateQueries({ queryKey: ["producto-codigo"] }),
      ])
    },
  })
}
