import { Toast } from "@base-ui/react/toast"

export const notificaciones = Toast.createToastManager()

export function notificarExito(titulo: string, descripcion?: string) {
  notificaciones.add({ title: titulo, description: descripcion, type: "exito" })
}

export function notificarError(titulo: string, descripcion?: string) {
  notificaciones.add({
    title: titulo,
    description: descripcion,
    type: "error",
    priority: "high",
    timeout: 0,
  })
}
