import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { apiGet } from "@/api/cliente"
import type { Producto } from "@/api/tipos"
import { useProductos } from "@/caracteristicas/productos/hooks/useProductos"
import { AvisoError } from "@/componentes/comunes/AvisoError"
import { Campo } from "@/componentes/comunes/Campo"
import { PaginaTitulo } from "@/componentes/comunes/PaginaTitulo"
import { PantallaCarga } from "@/componentes/comunes/PantallaCarga"
import { Button } from "@/componentes/ui/button"
import { Input } from "@/componentes/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/componentes/ui/table"
import { CampoCodigo } from "@/escaner/CampoCodigo"
import { useConteoFisico } from "../hooks/useConteoFisico"

export function Conteo() {
  const { consulta, escritura } = useConteoFisico()
  const [aviso, setAviso] = useState("")

  return (
    <div className="space-y-6">
      <PaginaTitulo titulo="Conteo físico" descripcion="Registra y revisa las cantidades contadas antes de aplicar los ajustes." />
      {aviso ? <p role="status" className="text-sm text-muted-foreground">{aviso}</p> : null}
      {escritura.isError ? <AvisoError error={escritura.error} /> : null}
      {consulta.isPending ? <PantallaCarga /> : null}
      {consulta.isError ? (
        <div className="space-y-3">
          <AvisoError error={consulta.error} />
          <Button variant="outline" onClick={() => void consulta.refetch()}>Volver a consultar</Button>
        </div>
      ) : null}
      {consulta.isSuccess && (consulta.data ? (
        <SesionAbierta key={consulta.data.id} sesion={consulta.data} escritura={escritura} alCerrar={setAviso} />
      ) : (
        <Button disabled={escritura.isPending} onClick={() => {
          setAviso("")
          escritura.mutate({ tipo: "abrir" })
        }}>
          Iniciar conteo
        </Button>
      ))}
    </div>
  )
}

type Conteo = ReturnType<typeof useConteoFisico>

function SesionAbierta({ sesion, escritura, alCerrar }: {
  sesion: NonNullable<Conteo["consulta"]["data"]>
  escritura: Conteo["escritura"]
  alCerrar: (aviso: string) => void
}) {
  const { id, detalles } = sesion
  const productos = useProductos("")
  const [seleccion, setSeleccion] = useState<{ id: number; nombre: string } | null>(null)
  const [cantidad, setCantidad] = useState("")
  const [confirmacion, setConfirmacion] = useState<"aplicar" | "cancelar" | null>(null)
  const busqueda = useMutation({
    mutationFn: (codigo: string) => apiGet<Producto>(`/api/producto/codigo/${encodeURIComponent(codigo)}`),
    onSuccess: (producto) => seleccionar(producto.id, producto.nombre),
  })
  const ocupado = escritura.isPending || busqueda.isPending
  const cantidadValida = /^\d+$/.test(cantidad) && Number(cantidad) <= 2_147_483_647

  function seleccionar(productoId: number, nombre: string) {
    setSeleccion({ id: productoId, nombre })
    const captura = detalles.find((detalle) => detalle.productoId === productoId)
    setCantidad(captura ? String(captura.cantidadContada) : "")
  }

  async function guardar() {
    if (!seleccion || !cantidadValida || ocupado) return
    try {
      await escritura.mutateAsync({
        tipo: "capturar",
        sesionId: id,
        productoId: seleccion.id,
        cantidadContada: Number(cantidad),
      })
      setSeleccion(null)
    } catch {
      // El aviso de la mutación conserva el error y la cantidad para corregirla.
    }
  }

  async function cerrar() {
    if (!confirmacion || ocupado) return
    try {
      const resultado = await escritura.mutateAsync({ tipo: confirmacion, sesionId: id })
      alCerrar(resultado
        ? `Conteo aplicado. Ajustes registrados: ${resultado.ajustesAplicados}.`
        : "Conteo cancelado.")
    } catch {
      // El servidor puede rechazar el cierre si otro dispositivo cerró la sesión.
    }
  }

  return (
    <>
      <p className="text-sm text-muted-foreground">Sesión de conteo #{id}</p>
      {busqueda.isError ? <AvisoError error={busqueda.error} /> : null}
      <div>
        <label className="text-sm font-medium" htmlFor="escaneo">Escanear producto</label>
        <CampoCodigo
          id="escaneo"
          marcador="Escanea o escribe el código…"
          deshabilitado={ocupado || seleccion !== null || confirmacion !== null}
          onCodigo={(codigo) => busqueda.mutate(codigo)}
        />
      </div>
      {seleccion ? (
        <form className="space-y-3 rounded-xl border bg-card p-4" onSubmit={(evento) => {
          evento.preventDefault()
          void guardar()
        }}>
          <p className="font-medium">{seleccion.nombre}</p>
          <Campo etiqueta="Cantidad contada" htmlPara="cantidad-contada">
            <Input
              id="cantidad-contada"
              autoFocus
              inputMode="numeric"
              value={cantidad}
              onChange={(evento) => setCantidad(evento.target.value)}
              disabled={ocupado}
            />
          </Campo>
          <div className="flex gap-2">
            <Button type="submit" disabled={ocupado || !cantidadValida}>Guardar captura</Button>
            <Button type="button" variant="outline" disabled={ocupado} onClick={() => setSeleccion(null)}>Volver</Button>
          </div>
        </form>
      ) : null}
      {detalles.length === 0 ? (
        <p className="rounded-xl border border-dashed bg-card/40 p-10 text-center text-sm text-muted-foreground">
          Aún no hay productos contados.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Producto</TableHead>
              <TableHead>Stock al contar</TableHead>
              <TableHead>Contado</TableHead>
              <TableHead>Diferencia</TableHead>
              <TableHead>Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {detalles.map((detalle) => {
              const producto = productos.data?.find((item) => item.id === detalle.productoId)
              const nombre = producto?.nombre ?? `Producto #${detalle.productoId}`
              return (
                <TableRow key={detalle.productoId}>
                  <TableCell>{nombre}</TableCell>
                  <TableCell>{detalle.stockAlContar}</TableCell>
                  <TableCell>{detalle.cantidadContada}</TableCell>
                  <TableCell>{detalle.diferencia}</TableCell>
                  <TableCell>
                    <Button variant="outline" size="sm" aria-label={`Editar captura de ${nombre}`}
                      disabled={ocupado || seleccion !== null || confirmacion !== null}
                      onClick={() => seleccionar(detalle.productoId, nombre)}>
                      Editar captura
                    </Button>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}
      {confirmacion ? (
        <div className="space-y-3 rounded-xl border bg-card p-4">
          <p>{confirmacion === "aplicar" ? "Se aplicarán las diferencias mostradas." : "Se cerrará la sesión sin ajustar el inventario."}</p>
          <div className="flex gap-2">
            <Button variant="outline" disabled={ocupado} onClick={() => setConfirmacion(null)}>Volver</Button>
            <Button disabled={ocupado} onClick={() => void cerrar()}>
              {confirmacion === "aplicar" ? "Confirmar ajustes" : "Confirmar cancelación"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button disabled={ocupado || seleccion !== null || detalles.length === 0} onClick={() => setConfirmacion("aplicar")}>
            Aplicar conteo
          </Button>
          <Button variant="outline" disabled={ocupado || seleccion !== null} onClick={() => setConfirmacion("cancelar")}>
            Cancelar conteo
          </Button>
        </div>
      )}
    </>
  )
}
