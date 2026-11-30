import { useMutation, useQueryClient } from "@tanstack/react-query"
import { notificarExito } from "@/lib/notificaciones"
import { apiPost } from "@/api/cliente"
import type { EntradaUsuario, Usuario } from "@/api/tipos"
import { claveUsuarios } from "./useUsuarios"

export function useCrearUsuario() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (entrada: EntradaUsuario) =>
      apiPost<Usuario>("/api/usuario", entrada),
    onSuccess: () => notificarExito("Usuario creado."),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: claveUsuarios })
    },
  })
}
