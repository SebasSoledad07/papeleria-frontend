import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { RouterProvider } from "react-router-dom"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ErrorBoundary } from "@/componentes/comunes/ErrorBoundary"
import { Notificaciones } from "@/componentes/comunes/Notificaciones"
import { router } from "@/rutas/router"
import "./index.css"
import "./App.css"

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
})

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <Notificaciones>
          <RouterProvider router={router} />
        </Notificaciones>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>)
