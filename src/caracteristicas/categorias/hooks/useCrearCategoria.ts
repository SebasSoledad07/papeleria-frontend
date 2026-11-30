import { useMutation, useQueryClient } from "@tanstack/react-query"
import { notificarExito } from "@/lib/notificaciones"
import { apiPost } from "@/api/cliente"
import type { Categoria } from "@/api/tipos"
import { claveCategorias } from "./useCategorias"

export function useCrearCategoria() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (nombre: string) =>
      apiPost<Categoria>("/api/categoria", { nombre }),
    onSuccess: () => notificarExito("Categoría creada."),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: claveCategorias })
    },
  })
}
