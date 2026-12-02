import { aProblemaApi, ErrorSinConexion, ProblemaApi } from "./errores"

const BASE = import.meta.env.VITE_API_URL ?? ""
const CABECERA_CSRF = "X-XSRF-TOKEN"
const METODOS_SEGUROS = new Set(["GET", "HEAD", "OPTIONS", "TRACE"])
let consultaCsrf: Promise<string> | undefined

type Encabezados = Record<string, string>

export type OpcionesPeticion = Omit<RequestInit, "headers"> & {
  headers?: Encabezados
}

export function urlApi(ruta: string): string {
  return `${BASE}${ruta}`
}

async function enviar(ruta: string, opciones: RequestInit): Promise<Response> {
  let respuesta: Response
  try {
    respuesta = await fetch(urlApi(ruta), {
      ...opciones,
      credentials: "include",
    })
  } catch {
    throw new ErrorSinConexion()
  }
  if (!respuesta.ok) throw await aProblemaApi(respuesta)
  return respuesta
}

async function consultarTokenCsrf(): Promise<string> {
  const respuesta = await enviar("/api/auth/csrf", { cache: "no-store" })
  const token = respuesta.headers.get(CABECERA_CSRF)
  if (!token) {
    throw new ProblemaApi(502, "El servidor no entregó el token de seguridad.", undefined, "/api/auth/csrf")
  }
  return token
}

function obtenerTokenCsrf(): Promise<string> {
  // Compartir solo solicitudes en curso evita emitir dos cookies si llegan escrituras a la vez.
  consultaCsrf ??= consultarTokenCsrf().finally(() => {
    consultaCsrf = undefined
  })
  return consultaCsrf
}

async function solicitarApi(ruta: string, opciones: OpcionesPeticion = {}): Promise<Response> {
  const metodo = (opciones.method ?? "GET").toUpperCase()
  const headers = new Headers(opciones.headers)
  if (opciones.body != null && !(opciones.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }
  // RN-49: el servidor renueva el token tras login y logout. Cada escritura lo consulta antes de enviarse.
  if (!METODOS_SEGUROS.has(metodo)) {
    headers.set(CABECERA_CSRF, await obtenerTokenCsrf())
  }
  return enviar(ruta, { ...opciones, method: metodo, headers })
}

export async function peticionApi<T>(ruta: string, opciones?: OpcionesPeticion): Promise<T> {
  const respuesta = await solicitarApi(ruta, opciones)
  if (respuesta.status === 204) return undefined as T
  const texto = await respuesta.text()
  if (texto.trim() === "") return undefined as T
  return JSON.parse(texto) as T
}

export async function apiDescargar(ruta: string): Promise<Blob> {
  const respuesta = await solicitarApi(ruta)
  return respuesta.blob()
}

export function apiGet<T>(ruta: string): Promise<T> {
  return peticionApi<T>(ruta)
}

export function apiPost<T>(ruta: string, cuerpo: unknown): Promise<T> {
  return peticionApi<T>(ruta, { method: "POST", body: JSON.stringify(cuerpo) })
}

export function apiPut<T>(ruta: string, cuerpo: unknown): Promise<T> {
  return peticionApi<T>(ruta, { method: "PUT", body: JSON.stringify(cuerpo) })
}

export function apiDelete(ruta: string): Promise<void> {
  return peticionApi<void>(ruta, { method: "DELETE" })
}

export function apiSubir<T>(ruta: string, datos: FormData): Promise<T> {
  return peticionApi<T>(ruta, { method: "POST", body: datos })
}
