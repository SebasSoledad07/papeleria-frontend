import type { ReactNode } from "react"
import { Toast } from "@base-ui/react/toast"
import { AlertTriangleIcon, CircleCheckIcon, XIcon } from "lucide-react"
import { notificaciones } from "@/lib/notificaciones"

function BandejaNotificaciones() {
  const { toasts } = Toast.useToastManager()

  return (
    <Toast.Portal>
      <Toast.Viewport
        aria-label="Notificaciones"
        className="pointer-events-none fixed inset-x-4 top-4 z-[100] grid gap-2 sm:inset-x-auto sm:right-6 sm:w-96"
      >
        {toasts.map((aviso) => {
          const esError = aviso.type === "error"
          const Icono = esError ? AlertTriangleIcon : CircleCheckIcon
          return (
            <Toast.Root
              key={aviso.id}
              toast={aviso}
              className="pointer-events-auto rounded-xl border bg-card text-card-foreground shadow-lg data-[limited]:hidden"
            >
              <Toast.Content className="flex items-start gap-3 p-3.5">
                <Icono
                  className={esError ? "mt-0.5 size-5 shrink-0 text-destructive" : "mt-0.5 size-5 shrink-0 text-success"}
                  aria-hidden
                />
                <div className="min-w-0 flex-1">
                  <Toast.Title className="text-sm font-semibold" />
                  {aviso.description ? (
                    <Toast.Description className="mt-1 text-sm break-words text-muted-foreground" />
                  ) : null}
                </div>
                <Toast.Close
                  aria-label="Cerrar notificación"
                  className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <XIcon className="size-4" aria-hidden />
                </Toast.Close>
              </Toast.Content>
            </Toast.Root>
          )
        })}
      </Toast.Viewport>
    </Toast.Portal>
  )
}

export function Notificaciones({ children }: { children: ReactNode }) {
  return (
    <Toast.Provider toastManager={notificaciones} timeout={6000}>
      {children}
      <BandejaNotificaciones />
    </Toast.Provider>
  )
}
