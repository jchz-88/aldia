import { useQuery } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSesion } from '@/app/sesion'
import { puede as puedeRegla, veMasQueLoPropio, type Asignacion, type Modulo, type Permiso, type Verbo } from '@/lib/permisos'
import { rpc, sinError, supabase } from '@/lib/supabase'

export type Organizacion = { id: string; nombre: string }
export type ServicioResumen = { id: string; codigo: string; nombre: string; estado: string; activo: boolean }

type ContextoOrg = {
  cargando: boolean
  usuario: { id: string; nombre: string; correo: string } | null
  organizaciones: Organizacion[]
  org: Organizacion | null
  elegirOrg: (id: string) => void
  asignaciones: Asignacion[]
  permisos: Permiso[]
  esOperador: boolean
  servicios: ServicioResumen[]
  servicioActual: ServicioResumen | null
  elegirServicio: (id: string | null) => void
  /** ¿Puede <verbo> en <modulo> en la organización actual (y el servicio, si se indica)? */
  puede: (modulo: Modulo, verbo: Verbo, servicio?: string | null) => boolean
  /** ¿Ve el módulo más allá de lo propio? (falso para agente y cliente). */
  veTodo: (modulo: Modulo, servicio?: string | null) => boolean
}

const Contexto = createContext<ContextoOrg | null>(null)

const CLAVE_ORG = 'aldia.org'
const CLAVE_SERVICIO = 'aldia.servicio'

/** Organización y servicio actuales, asignaciones vigentes y matriz de permisos del usuario. */
export function OrganizacionProvider({ children }: { children: ReactNode }) {
  const { sesion } = useSesion()
  const uid = sesion?.user.id ?? null

  const usuario = useQuery({
    queryKey: ['organizacion', 'yo', uid],
    enabled: !!uid,
    queryFn: async () =>
      sinError(await supabase.from('usuarios').select('id, nombre, correo').eq('id', uid!).single()),
  })

  const organizaciones = useQuery({
    queryKey: ['organizacion', 'mias', uid],
    enabled: !!uid,
    queryFn: async () => {
      const filas = sinError(
        await supabase.from('membresias').select('organizacion:organizaciones(id, nombre)')
          .eq('usuario_id', uid!).eq('activo', true),
      )
      return filas.flatMap((f) => (f.organizacion ? [f.organizacion] : []))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    },
  })

  const asignaciones = useQuery({
    queryKey: ['organizacion', 'asignaciones', uid],
    enabled: !!uid,
    queryFn: async () => sinError(await rpc.rpc('mis_asignaciones')),
  })

  const esOperador = useQuery({
    queryKey: ['organizacion', 'operador', uid],
    enabled: !!uid,
    queryFn: async () => sinError(await rpc.rpc('es_operador')),
  })

  const [orgId, setOrgId] = useState<string | null>(() => localStorage.getItem(CLAVE_ORG))
  const lista = useMemo(() => organizaciones.data ?? [], [organizaciones.data])
  const org = lista.find((o) => o.id === orgId) ?? lista[0] ?? null

  const permisos = useQuery({
    queryKey: ['organizacion', 'permisos', org?.id],
    enabled: !!org,
    queryFn: async () =>
      sinError(await supabase.from('perfil_permisos').select('perfil, modulo, verbo, activo').eq('organizacion_id', org!.id)),
  })

  const servicios = useQuery({
    queryKey: ['servicios', 'resumen', org?.id],
    enabled: !!org,
    queryFn: async () =>
      sinError(await supabase.from('servicios').select('id, codigo, nombre, estado, activo')
        .eq('organizacion_id', org!.id).order('nombre')),
  })

  const [servicioId, setServicioId] = useState<string | null>(() => localStorage.getItem(CLAVE_SERVICIO))
  const listaServicios = useMemo(() => (servicios.data ?? []).filter((s) => s.activo), [servicios.data])
  const servicioActual = listaServicios.find((s) => s.id === servicioId) ?? null

  useEffect(() => {
    if (org) localStorage.setItem(CLAVE_ORG, org.id)
  }, [org])

  const elegirOrg = useCallback((id: string) => {
    setOrgId(id)
    setServicioId(null)
    localStorage.removeItem(CLAVE_SERVICIO)
  }, [])

  const elegirServicio = useCallback((id: string | null) => {
    setServicioId(id)
    if (id) localStorage.setItem(CLAVE_SERVICIO, id)
    else localStorage.removeItem(CLAVE_SERVICIO)
  }, [])

  const valor = useMemo<ContextoOrg>(() => {
    const asig = asignaciones.data ?? []
    const perm = permisos.data ?? []
    return {
      cargando: !uid || usuario.isPending || organizaciones.isPending || asignaciones.isPending || esOperador.isPending
        || (!!org && permisos.isPending),
      usuario: usuario.data ?? null,
      organizaciones: lista,
      org,
      elegirOrg,
      asignaciones: asig,
      permisos: perm,
      esOperador: esOperador.data ?? false,
      servicios: listaServicios,
      servicioActual,
      elegirServicio,
      puede: (modulo, verbo, servicio = null) => !!org && puedeRegla(asig, perm, org.id, servicio, modulo, verbo),
      veTodo: (modulo, servicio = null) => !!org && veMasQueLoPropio(asig, perm, org.id, servicio, modulo),
    }
  }, [uid, usuario.isPending, usuario.data, organizaciones.isPending, asignaciones.isPending, asignaciones.data,
      esOperador.isPending, esOperador.data, permisos.isPending, permisos.data, lista, org, elegirOrg,
      listaServicios, servicioActual, elegirServicio])

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

export function useOrganizacion() {
  const c = useContext(Contexto)
  if (!c) throw new Error('useOrganizacion fuera de OrganizacionProvider')
  return c
}

/** Entrar a un servicio por enlace lo deja como servicio actual (el menú y el selector lo siguen). */
export function useSincronizarServicio(servicio: string | undefined) {
  const { servicioActual, servicios, elegirServicio } = useOrganizacion()
  useEffect(() => {
    if (servicio && servicioActual?.id !== servicio && servicios.some((x) => x.id === servicio)) elegirServicio(servicio)
  }, [servicio, servicioActual?.id, servicios, elegirServicio])
}
