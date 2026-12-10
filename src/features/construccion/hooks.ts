import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useOrganizacion } from '@/app/organizacion'
import type { ItemChecklist } from '@/components/aldia/Ficha'
import type { Opcion } from '@/components/aldia/Formulario'
import { usePersonas } from '@/features/servicios/hooks'
import { rpc, sinError, supabase } from '@/lib/supabase'

// Las claves arrancan con 'servicios' para que una transición del servicio refresque todo.
export const claveN2 = (servicio: string, ...resto: unknown[]) => ['servicios', 'nivel2', servicio, ...resto]
const claveOrg = (org: string | undefined, ...resto: unknown[]) => ['servicios', 'organizacion', org, ...resto]

export function useChecklist(servicio: string, compuerta: 'n2' | 'n3', habilitado: boolean) {
  return useQuery({
    queryKey: ['servicios', 'checklist', servicio, compuerta],
    enabled: habilitado,
    queryFn: async () =>
      sinError(await rpc.rpc(compuerta === 'n2' ? 'checklist_n2' : 'checklist_n3', { servicio })) as unknown as ItemChecklist[],
  })
}

export function useTurnos(servicio: string) {
  return useQuery({
    queryKey: claveN2(servicio, 'turnos'),
    queryFn: async () =>
      sinError(await supabase.from('turnos').select('id, nombre, dias, hora_desde, hora_hasta, activo')
        .eq('servicio_id', servicio).order('hora_desde')),
  })
}

export function useEquipos(servicio: string) {
  return useQuery({
    queryKey: claveN2(servicio, 'equipos'),
    queryFn: async () =>
      sinError(await supabase.from('equipos')
        .select('id, nombre, turno_id, lider_id, activo, lider:usuarios!equipos_lider_id_fkey(nombre, correo)')
        .eq('servicio_id', servicio).order('nombre')),
  })
}

export function usePuestos() {
  const { org } = useOrganizacion()
  return useQuery({
    queryKey: claveOrg(org?.id, 'puestos'),
    enabled: !!org,
    queryFn: async () =>
      sinError(await supabase.from('puestos').select('id, nombre, mision, responsabilidades, activo')
        .eq('organizacion_id', org!.id).order('nombre')),
  })
}

export function useCompetencias() {
  const { org } = useOrganizacion()
  return useQuery({
    queryKey: claveOrg(org?.id, 'competencias'),
    enabled: !!org,
    queryFn: async () =>
      sinError(await supabase.from('competencias').select('id, nombre, categoria, niveles_descriptos, activo')
        .eq('organizacion_id', org!.id).order('nombre')),
  })
}

export function usePuestoCompetencias() {
  const { org } = useOrganizacion()
  return useQuery({
    queryKey: claveOrg(org?.id, 'puesto_competencias'),
    enabled: !!org,
    queryFn: async () =>
      sinError(await supabase.from('puesto_competencias').select('id, puesto_id, competencia_id, nivel_requerido, critica, activo')
        .eq('organizacion_id', org!.id).eq('activo', true)),
  })
}

export function useRequisitosDotacion(servicio: string) {
  return useQuery({
    queryKey: claveN2(servicio, 'requisitos_dotacion'),
    queryFn: async () =>
      sinError(await supabase.from('requisitos_dotacion')
        .select('id, puesto_nombre, cantidad, turno, certificacion_exigida, puesto_id, turno_id, activo')
        .eq('servicio_id', servicio).eq('activo', true).order('creado_en')),
  })
}

export function useCatalogoServicios(servicio: string) {
  return useQuery({
    queryKey: claveN2(servicio, 'catalogo_servicios'),
    queryFn: async () =>
      sinError(await supabase.from('catalogo_servicios').select('id, nombre, canal, horario, descripcion, activo')
        .eq('servicio_id', servicio).order('nombre')),
  })
}

export function useIndicadoresN2(servicio: string) {
  return useQuery({
    queryKey: claveN2(servicio, 'indicadores'),
    queryFn: async () =>
      sinError(await supabase.from('indicadores')
        .select('id, codigo, ans_id, nombre, formula, unidad, frecuencia, meta, sentido, umbral_alerta, fuente, responsable_id, activo, responsable:usuarios!indicadores_responsable_id_fkey(nombre, correo)')
        .eq('servicio_id', servicio).order('codigo')),
  })
}

export function usePlanTransicion(servicio: string) {
  return useQuery({
    queryKey: claveN2(servicio, 'plan_transicion'),
    queryFn: async () =>
      sinError(await supabase.from('plan_transicion')
        .select('id, codigo, titulo, descripcion, responsable_id, fecha_limite, estado, activo, responsable:usuarios!plan_transicion_responsable_id_fkey(nombre, correo)')
        .eq('servicio_id', servicio).order('codigo')),
  })
}

// --- Escrituras genéricas (RLS y los triggers de la base validan) -----------------

export type TablaN2 = 'turnos' | 'equipos' | 'puestos' | 'competencias' | 'puesto_competencias'
  | 'catalogo_servicios' | 'indicadores' | 'plan_transicion' | 'requisitos_dotacion'
export type TablaN3 = 'miembros' | 'certificaciones_persona' | 'eval_competencias'
const DE_ORGANIZACION: (TablaN2 | TablaN3)[] = ['puestos', 'competencias', 'puesto_competencias', 'certificaciones_persona', 'eval_competencias']

type TablaSuelta = {
  update: (f: object) => { eq: (c: string, v: string) => { select: (s: string) => { single: () => PromiseLike<{ data: { id: string } | null; error: unknown }> } } }
  insert: (f: object) => { select: (s: string) => { single: () => PromiseLike<{ data: { id: string } | null; error: unknown }> } }
}

/** Alta o edición de una fila. Suma organización (y servicio, si la tabla es del servicio) en el alta. */
export function useGuardar(tabla: TablaN2 | TablaN3, servicio: string) {
  const { org } = useOrganizacion()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, fila }: { id?: string; fila: Record<string, unknown> }): Promise<{ id: string }> => {
      // Los tipos generados no se llevan bien con una tabla variable: la forma la valida Zod antes.
      const t = supabase.from(tabla) as unknown as TablaSuelta
      if (id) return sinError(await t.update(fila).eq('id', id).select('id').single())
      const base = DE_ORGANIZACION.includes(tabla) ? { organizacion_id: org!.id } : { organizacion_id: org!.id, servicio_id: servicio }
      return sinError(await t.insert({ ...fila, ...base }).select('id').single())
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['servicios'] }),
  })
}

export function useBaja(tabla: TablaN2 | TablaN3) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, activo, extra }: { id: string; activo: boolean; extra?: Record<string, unknown> }) => {
      const t = supabase.from(tabla) as unknown as { update: (f: object) => { eq: (c: string, v: string) => PromiseLike<{ data: unknown; error: unknown }> } }
      return sinError(await t.update({ activo, ...extra }).eq('id', id))
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['servicios'] }),
  })
}

export function useTareaTransicion(servicio: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ tarea, estado }: { tarea: string; estado: string }) =>
      sinError(await rpc.rpc('tarea_transicion', { tarea, estado_nuevo: estado })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: claveN2(servicio) }),
  })
}

/** Personas activas de la organización como opciones de un select. */
export function useOpcionesPersonas(): Opcion[] {
  const personas = usePersonas()
  return (personas.data ?? []).filter((p) => p.membresia_activa).map((p) => ({ valor: p.id, texto: p.nombre || p.correo }))
}
