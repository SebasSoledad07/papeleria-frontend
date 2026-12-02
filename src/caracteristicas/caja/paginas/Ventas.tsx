import { useState } from "react"
import { Link } from "react-router-dom"
import { AvisoError } from "@/componentes/comunes/AvisoError"
import { Campo } from "@/componentes/comunes/Campo"
import { PaginaTitulo } from "@/componentes/comunes/PaginaTitulo"
import { PantallaCarga } from "@/componentes/comunes/PantallaCarga"
import { Button } from "@/componentes/ui/button"
import { Input } from "@/componentes/ui/input"
import { formatearDinero, formatearFechaHora } from "@/lib/formato"
import { useVentas } from "../hooks/useVentas"

export function Ventas() {
  const [consecutivo, setConsecutivo] = useState("")
  const [desde, setDesde] = useState("")
  const [hasta, setHasta] = useState("")
  const [filtros, setFiltros] = useState<{
    desde?: string
    hasta?: string
    consecutivo?: number
  }>({})

  const ventas = useVentas(filtros)

  if (ventas.isPending) return <PantallaCarga />

  return (
    <div className="space-y-6">
      <PaginaTitulo titulo="Ventas" descripcion="Consulta de ventas registradas." />
      {ventas.isError ? <AvisoError error={ventas.error} /> : null}
      <form className="flex flex-wrap items-end gap-2" onSubmit={(evento) => {
        evento.preventDefault()
        setFiltros({
          consecutivo: consecutivo ? Number(consecutivo) : undefined,
          desde: desde || undefined,
          hasta: hasta || undefined,
        })
      }}>
        <Campo etiqueta="Consecutivo" htmlPara="ventas-consecutivo">
          <Input
            id="ventas-consecutivo"
            inputMode="numeric"
            placeholder="Consecutivo"
            value={consecutivo}
            onChange={(evento) => setConsecutivo(evento.target.value.replace(/\D/g, ""))}
          />
        </Campo>
        <Campo etiqueta="Desde" htmlPara="ventas-desde">
          <Input id="ventas-desde" type="date" value={desde}
            onChange={(evento) => setDesde(evento.target.value)} />
        </Campo>
        <Campo etiqueta="Hasta" htmlPara="ventas-hasta">
          <Input id="ventas-hasta" type="date" value={hasta}
            onChange={(evento) => setHasta(evento.target.value)} />
        </Campo>
        <Button type="submit">Buscar</Button>
      </form>
      <div className="rounded-xl border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b">
              <th className="p-2 text-left">#</th>
              <th className="p-2 text-left">Fecha</th>
              <th className="p-2 text-left">Cajero</th>
              <th className="p-2 text-right">Total</th>
              <th className="p-2 text-left">Estado</th>
              <th className="p-2" />
            </tr>
          </thead>
          <tbody>
            {(ventas.data ?? []).map((v) => (
              <tr key={v.id} className="border-b last:border-0">
                <td className="p-2">{v.consecutivo}</td>
                <td className="p-2">{formatearFechaHora(v.fecha)}</td>
                <td className="p-2">{v.usuarioNombre}</td>
                <td className="p-2 text-right">{formatearDinero(v.total)}</td>
                <td className="p-2">{v.estado}</td>
                <td className="p-2">
                  <Link to={`/ventas/${v.id}`}>Ver</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
