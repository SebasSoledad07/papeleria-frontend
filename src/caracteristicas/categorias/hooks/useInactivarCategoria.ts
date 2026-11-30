import { useMutation, useQueryClient } from "@tanstack/react-query"
import { notificarExito } from "@/lib/notificaciones"
import { apiDelete } from "@/api/cliente"
import { claveCategorias } from "./useCategorias"

export function useInactivarCategoria() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => apiDelete(`/api/categoria/${id}`),
    onSuccess: () => notificarExito("Categoría inactivada."),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: claveCategorias })
    },
  })
}
