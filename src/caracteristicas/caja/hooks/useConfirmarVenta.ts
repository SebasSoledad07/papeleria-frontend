import { useRef } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { apiPost } from "@/api/cliente"
import type { AutorizacionDescuento, EntradaVenta, Venta } from "@/api/tipos"

export function useConfirmarVenta() {
  const queryClient = useQueryClient()
  const credenciales = useRef<AutorizacionDescuento | undefined>(undefined)
  const mutacion = useMutation({
    // La clave no queda en las variables de TanStack Query ni en una mutación pausada (D-6).
    retry: false,
    networkMode: "always",
    mutationFn: (entrada: EntradaVenta) => {
      const autorizacionDescuento = credenciales.current
      credenciales.current = undefined
      return apiPost<Venta>("/api/venta", { ...entrada, autorizacionDescuento })
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["ventas"] })
      void queryClient.invalidateQueries({ queryKey: ["caja-abierta"] })
    },
  })

  async function enviar(entrada: EntradaVenta, autorizacion?: AutorizacionDescuento) {
    credenciales.current = autorizacion
    try {
      return await mutacion.mutateAsync(entrada)
    } finally {
      credenciales.current = undefined
    }
  }

  return { ...mutacion, enviar }
}
