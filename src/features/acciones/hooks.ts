import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useOrganizacion } from '@/app/organizacion'
import type { ItemChecklist } from '@/components/aldia/Ficha'
import { rpc, sinError, supabase } from '@/lib/supabase'
import type { Analisis } from './reglas'

// Todas las claves del motor arrancan con 'acciones': cualquier cambio refresca bandejas,
// fichas, pendientes y calendario.
const clave = (...resto: unknown[]) => ['acciones', ...resto]

const COLUMNAS_ACCION = 'id, codigo, servicio_id, organizacion_id, titulo, tipo_accion, origen, origen_id, descripcion, contencion, responsable_id, metodo_analisis, analisis, causa_raiz, fecha_plan, metodo_verificacion, fecha_verificacion, eficaz, verificador_id, verificado_en, ronda, motivo_cancelacion, cerrada_en, pdf_adjunto_id, estado, activo, creado_en, vencida, proximo_vencimiento, tareas_total, tareas_hechas, avance, responsable_nombre, verificador_nombre'

export function useInvalidarMotor() {
  const queryClient = useQueryClient()
  return () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ['acciones'] }),
    queryClient.invalidateQueries({ queryKey: ['comunicacion'] }),
  ])
}

// --- Eventos -----------------------------------------------------------------------

export function useEventos(servicio: string) {
  return useQuery({
    queryKey: clave('eventos', servicio),
    queryFn: async () =>
      sinError(await supabase.from('eventos')
        .select('id, codigo, tipo_evento, descripcion, fecha_ocurrencia, ticket, contencion, reportado_por, clasificacion, gravedad, requiere_accion, accion_id, motivo_cierre, estado, creado_en, reportante:usuarios!eventos_reportado_por_fkey(nombre, correo), accion:acciones!eventos_accion_id_organizacion_id_fkey(codigo, estado)')
        .eq('servicio_id', servicio).eq('activo', true).order('creado_en', { ascending: false })),
  })
}
export type Evento = NonNullable<ReturnType<typeof useEventos>['data']>[number]

export type DatosEvento = {
  tipo_evento: string; descripcion: string; fecha_ocurrencia: string; ticket: string; contencion: string
}

export function useRegistrarEvento(servicio: string) {
  const { org } = useOrganizacion()
  const invalidar = useInvalidarMotor()
  return useMutation({
    mutationFn: async (d: DatosEvento) => {
      const r = await supabase.from('eventos').insert({
        organizacion_id: org!.id, servicio_id: servicio, tipo_evento: d.tipo_evento, descripcion: d.descripcion.trim(),
        fecha_ocurrencia: new Date(d.fecha_ocurrencia).toISOString(), ticket: d.ticket.trim() || null,
        contencion: d.contencion.trim() || null,
      }).select('id, codigo').single()
      if (r.error) throw r.error
      return r.data
    },
    onSuccess: invalidar,
  })
}

export function useEventoTransicion() {
  const invalidar = useInvalidarMotor()
  return useMutation({
    mutationFn: async ({ evento, accion, datos }: { evento: string; accion: string; datos: Record<string, unknown> }) =>
      sinError(await rpc.rpc('evento_transicion', { evento, accion, datos: datos as never })),
    onSuccess: invalidar,
  })
}

// --- Acciones ----------------------------------------------------------------------

export function useAcciones(servicio: string) {
  return useQuery({
    queryKey: clave('lista', servicio),
    queryFn: async () =>
      sinError(await supabase.from('v_acciones').select(COLUMNAS_ACCION)
        .eq('servicio_id', servicio).eq('activo', true).order('creado_en', { ascending: false })),
  })
}
export type Accion = NonNullable<ReturnType<typeof useAcciones>['data']>[number]

export function useAccion(id: string) {
  return useQuery({
    queryKey: clave('ficha', id),
    queryFn: async () => {
      const r = await supabase.from('v_acciones').select(COLUMNAS_ACCION).eq('id', id).maybeSingle()
      if (r.error) throw r.error
      return r.data
    },
  })
}

export function useEventoDeAccion(evento: string | null) {
  return useQuery({
    queryKey: clave('evento_origen', evento),
    enabled: !!evento,
    queryFn: async () => {
      const r = await supabase.from('eventos')
        .select('id, codigo, tipo_evento, descripcion, fecha_ocurrencia, ticket, clasificacion, gravedad, reportante:usuarios!eventos_reportado_por_fkey(nombre, correo)')
        .eq('id', evento!).maybeSingle()
      if (r.error) throw r.error
      return r.data
    },
  })
}

export function useTareas(accion: string) {
  return useQuery({
    queryKey: clave('tareas', accion),
    queryFn: async () =>
      sinError(await supabase.from('v_tareas')
        .select('id, titulo, descripcion, responsable_id, responsable_nombre, fecha_limite, avance, fecha_hecha, estado, ronda, activo, vencida')
        .eq('accion_id', accion).order('ronda').order('creado_en')),
  })
}
export type Tarea = NonNullable<ReturnType<typeof useTareas>['data']>[number]

export function useChecklistAccion(accion: string, estado: string) {
  return useQuery({
    queryKey: clave('checklist', accion, estado),
    enabled: estado === 'en_analisis' || estado === 'en_ejecucion',
    queryFn: async () => sinError(await rpc.rpc('checklist_accion', { accion })) as unknown as ItemChecklist[],
  })
}

export function useHistorial(entidad: string, id: string) {
  return useQuery({
    queryKey: clave('historial', entidad, id),
    queryFn: async () =>
      sinError(await supabase.from('historial')
        .select('id, accion, estado_anterior, estado_nuevo, detalle, fecha, usuario:usuarios(nombre, correo)')
        .eq('entidad', entidad).eq('ref_id', id).order('fecha', { ascending: true }).order('id')),
  })
}

export type DatosAccion = {
  titulo?: string; tipo_accion?: string; descripcion?: string; contencion?: string | null
  responsable_id?: string | null; metodo_analisis?: string | null; analisis?: Analisis; causa_raiz?: string | null
  fecha_plan?: string | null; metodo_verificacion?: string | null; fecha_verificacion?: string | null
}

export function useCrearAccion(servicio: string) {
  const { org } = useOrganizacion()
  const invalidar = useInvalidarMotor()
  return useMutation({
    mutationFn: async (d: Required<Pick<DatosAccion, 'titulo' | 'descripcion'>> & DatosAccion & { origen: string }) => {
      const r = await supabase.from('acciones').insert({
        organizacion_id: org!.id, servicio_id: servicio, titulo: d.titulo, descripcion: d.descripcion,
        tipo_accion: d.tipo_accion ?? 'correctiva', origen: d.origen, contencion: d.contencion || null,
        responsable_id: d.responsable_id || null, fecha_plan: d.fecha_plan || null,
      }).select('id').single()
      if (r.error) throw r.error
      return r.data
    },
    onSuccess: invalidar,
  })
}

export function useGuardarAccion(id: string) {
  const invalidar = useInvalidarMotor()
  return useMutation({
    mutationFn: async (d: DatosAccion) =>
      sinError(await supabase.from('acciones').update(d as never).eq('id', id)),
    onSuccess: invalidar,
  })
}

export function useAccionTransicion() {
  const invalidar = useInvalidarMotor()
  return useMutation({
    mutationFn: async ({ accion, paso, datos = {} }: { accion: string; paso: string; datos?: Record<string, unknown> }) =>
      sinError(await rpc.rpc('accion_transicion', { accion, paso, datos: datos as never })),
    onSuccess: invalidar,
  })
}

export type DatosTarea = { titulo: string; descripcion: string; responsable_id: string; fecha_limite: string }

export function useGuardarTarea(accion: { id: string; servicio_id: string; organizacion_id: string }) {
  const invalidar = useInvalidarMotor()
  return useMutation({
    mutationFn: async (d: DatosTarea & { id?: string }) => {
      const fila = { titulo: d.titulo.trim(), descripcion: d.descripcion.trim() || null,
        responsable_id: d.responsable_id || null, fecha_limite: d.fecha_limite || null }
      if (d.id) return sinError(await supabase.from('tareas').update(fila).eq('id', d.id))
      return sinError(await supabase.from('tareas').insert({
        ...fila, accion_id: accion.id, servicio_id: accion.servicio_id, organizacion_id: accion.organizacion_id,
      }))
    },
    onSuccess: invalidar,
  })
}

export function useBajaTarea() {
  const invalidar = useInvalidarMotor()
  return useMutation({
    mutationFn: async ({ id, activo }: { id: string; activo: boolean }) =>
      sinError(await supabase.from('tareas').update({ activo }).eq('id', id)),
    onSuccess: invalidar,
  })
}

export function useActualizarTarea() {
  const invalidar = useInvalidarMotor()
  return useMutation({
    mutationFn: async (d: { tarea: string; estado?: string; avance?: number; comentario?: string }) =>
      sinError(await rpc.rpc('tarea_accion_actualizar', {
        tarea: d.tarea, estado_nuevo: d.estado, avance_nuevo: d.avance, comentario: d.comentario || undefined,
      })),
    onSuccess: invalidar,
  })
}

// --- PDF de la acción cerrada (D-031) ------------------------------------------------

export function useGenerarPdf() {
  const invalidar = useInvalidarMotor()
  return useMutation({
    mutationFn: async (accion: string) => {
      const r = await supabase.functions.invoke('generar-pdf', { body: { accion_id: accion } })
      if (r.error) throw r.error
      return r.data as { adjunto_id: string }
    },
    onSuccess: invalidar,
  })
}

export function useAbrirAdjunto() {
  return useMutation({
    mutationFn: async (adjunto: string) => {
      const a = await supabase.from('adjuntos').select('ruta_storage').eq('id', adjunto).single()
      if (a.error) throw a.error
      const r = await supabase.storage.from('adjuntos').createSignedUrl(a.data.ruta_storage, 300)
      if (r.error) throw r.error
      window.open(r.data.signedUrl, '_blank', 'noopener')
    },
  })
}

// --- Mis pendientes, calendario, enlaces e inicio -----------------------------------

export function useMisPendientes() {
  const { org } = useOrganizacion()
  return useQuery({
    queryKey: clave('pendientes', org?.id),
    enabled: !!org,
    queryFn: async () => sinError(await rpc.rpc('mis_pendientes')),
  })
}
export type Pendiente = NonNullable<ReturnType<typeof useMisPendientes>['data']>[number]

/** Acciones y tareas abiertas del servicio con fecha en el rango (para quien ve todo el módulo). */
export function useVencimientosServicio(servicio: string | undefined, desde: string, hasta: string, habilitado: boolean) {
  return useQuery({
    queryKey: clave('calendario', servicio, desde, hasta),
    enabled: !!servicio && habilitado,
    queryFn: async () => {
      const [acciones, tareas] = await Promise.all([
        supabase.from('v_acciones').select('id, codigo, titulo, estado, proximo_vencimiento, servicio_id')
          .eq('servicio_id', servicio!).eq('activo', true).gte('proximo_vencimiento', desde).lte('proximo_vencimiento', hasta),
        supabase.from('v_tareas').select('id, titulo, estado, fecha_limite, accion_id, servicio_id')
          .eq('servicio_id', servicio!).eq('activo', true).neq('estado', 'hecha').gte('fecha_limite', desde).lte('fecha_limite', hasta),
      ])
      return { acciones: sinError(acciones), tareas: sinError(tareas) }
    },
  })
}

export function useResolverEnlace(entidad: string, id: string) {
  return useQuery({
    queryKey: ['enlace', entidad, id],
    queryFn: async () => sinError(await rpc.rpc('resolver_enlace', { entidad, id })) as string | null,
  })
}

export function usePantallaInicio(habilitado: boolean) {
  return useQuery({
    queryKey: ['organizacion', 'pantalla_inicio'],
    enabled: habilitado,
    staleTime: Infinity,
    queryFn: async () => sinError(await rpc.rpc('pantalla_inicio')) as string,
  })
}

/** Personas del servicio para elegir responsables (app.personas_servicio): solo nombre. */
export function useOpcionesResponsables(servicio: string | undefined) {
  const q = useQuery({
    queryKey: clave('personas', servicio),
    enabled: !!servicio,
    queryFn: async () => sinError(await rpc.rpc('personas_servicio', { servicio: servicio! })),
  })
  return (q.data ?? []).map((p) => ({ valor: p.id, texto: p.nombre }))
}
