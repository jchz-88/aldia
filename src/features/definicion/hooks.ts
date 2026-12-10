import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useOrganizacion } from '@/app/organizacion'
import { rpc, sinError, supabase } from '@/lib/supabase'

// Las claves arrancan con 'servicios' para que cualquier cambio del servicio refresque todo.
const clave = (servicio: string, ...resto: unknown[]) => ['servicios', 'nivel1', servicio, ...resto]

export function useServicio(id: string) {
  return useQuery({
    queryKey: clave(id, 'ficha'),
    queryFn: async () => {
      const r = await supabase.from('servicios')
        .select('id, organizacion_id, codigo, nombre, cliente_nombre, cliente_area, estado, pm_id, fecha_inicio, fecha_fin, activo, pm:usuarios!servicios_pm_id_fkey(nombre)')
        .eq('id', id).maybeSingle()
      if (r.error) throw r.error
      return r.data
    },
  })
}

export function useDocumentos(servicio: string) {
  return useQuery({
    queryKey: clave(servicio, 'documentos'),
    queryFn: async () =>
      sinError(await supabase.from('documentos_contractuales')
        .select('id, tipo_doc, titulo, numero, version, fecha, vigencia_desde, vigencia_hasta, descripcion, congelado, activo')
        .eq('servicio_id', servicio).order('creado_en')),
  })
}

export function useObligaciones(servicio: string) {
  return useQuery({
    queryKey: clave(servicio, 'obligaciones'),
    queryFn: async () =>
      sinError(await supabase.from('obligaciones')
        .select('id, codigo, documento_id, tipo_obligacion, descripcion, referencia, vigencia_desde, vigencia_hasta, frecuencia, responsable_id, congelado, activo, responsable:usuarios!obligaciones_responsable_id_fkey(nombre)')
        .eq('servicio_id', servicio).order('codigo')),
  })
}

export function useAns(servicio: string) {
  return useQuery({
    queryKey: clave(servicio, 'ans'),
    queryFn: async () =>
      sinError(await supabase.from('ans')
        .select('id, codigo, obligacion_id, nombre, metrica, prioridad, meta, sentido, unidad, ventana, regla_penalidad, congelado, activo')
        .eq('servicio_id', servicio).order('codigo')),
  })
}

export function useDotacion(servicio: string) {
  return useQuery({
    queryKey: clave(servicio, 'dotacion'),
    queryFn: async () =>
      sinError(await supabase.from('requisitos_dotacion')
        .select('id, obligacion_id, puesto_nombre, cantidad, turno, certificacion_exigida, congelado, activo')
        .eq('servicio_id', servicio).order('creado_en')),
  })
}

export function useAprobaciones(servicio: string) {
  return useQuery({
    queryKey: clave(servicio, 'aprobaciones'),
    queryFn: async () =>
      sinError(await supabase.from('aprobaciones')
        .select('id, compuerta, resultado, solicitado_en, comentario_solicitud, resuelto_en, comentario, solicitante:usuarios!aprobaciones_solicitado_por_fkey(nombre), resolutor:usuarios!aprobaciones_resuelto_por_fkey(nombre)')
        .eq('servicio_id', servicio).order('solicitado_en', { ascending: false })),
  })
}

export function useIndicadores(servicio: string, habilitado: boolean) {
  return useQuery({
    queryKey: clave(servicio, 'indicadores'),
    enabled: habilitado,
    queryFn: async () =>
      sinError(await supabase.from('indicadores')
        .select('id, codigo, ans_id, nombre, formula, unidad, frecuencia, meta, sentido, fuente, activo')
        .eq('servicio_id', servicio).eq('activo', true).order('codigo')),
  })
}

/** Valores activos de un catálogo de la organización actual. */
export function useCatalogo(catalogo: string) {
  const { org } = useOrganizacion()
  return useQuery({
    queryKey: ['configuracion', 'catalogo', org?.id, catalogo],
    enabled: !!org,
    queryFn: async () =>
      sinError(await supabase.from('catalogos').select('valor, color')
        .eq('organizacion_id', org!.id).eq('catalogo', catalogo).eq('activo', true).order('orden')).map((c) => c.valor),
  })
}

// --- Escrituras de la definición ---------------------------------------------

type Tabla = 'documentos_contractuales' | 'obligaciones' | 'ans' | 'requisitos_dotacion'

/** Alta o edición de una fila de la definición (RLS y app.proteger_definicion validan). */
export function useGuardarFila(tabla: Tabla, servicio: string) {
  const { org } = useOrganizacion()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, fila }: { id?: string; fila: Record<string, unknown> }): Promise<{ id: string }> => {
      // Los tipos generados no se llevan bien con una tabla variable: la forma la valida Zod antes.
      const t = supabase.from(tabla) as unknown as {
        update: (f: object) => { eq: (c: string, v: string) => { select: (s: string) => { single: () => PromiseLike<{ data: { id: string } | null; error: unknown }> } } }
        insert: (f: object) => { select: (s: string) => { single: () => PromiseLike<{ data: { id: string } | null; error: unknown }> } }
      }
      if (id) return sinError(await t.update(fila).eq('id', id).select('id').single())
      return sinError(await t.insert({ ...fila, organizacion_id: org!.id, servicio_id: servicio }).select('id').single())
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: clave(servicio) }),
  })
}

export function useBajaFila(tabla: Tabla, servicio: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, activo }: { id: string; activo: boolean }) =>
      sinError(await supabase.from(tabla).update({ activo }).eq('id', id)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: clave(servicio) }),
  })
}

export type AccionCircuito =
  | 'enviar_revision' | 'aprobar_n1' | 'observar_n1'
  | 'pedir_n2' | 'aprobar_n2' | 'observar_n2'
  | 'habilitar_n3' | 'suspender' | 'reanudar' | 'finalizar'

export function useTransicion(servicio: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ accion, comentario }: { accion: AccionCircuito; comentario?: string }) =>
      sinError(await rpc.rpc('servicio_transicion', { servicio, accion, comentario: comentario || undefined })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['servicios'] }),
  })
}

// --- Archivos de los documentos (bucket «adjuntos») -----------------------------

export function useArchivos(servicio: string) {
  return useQuery({
    queryKey: clave(servicio, 'archivos'),
    queryFn: async () =>
      sinError(await supabase.from('adjuntos').select('id, ref_id, nombre, tamano, ruta_storage, creado_en')
        .eq('servicio_id', servicio).eq('entidad', 'documentos_contractuales').eq('activo', true).order('creado_en')),
  })
}

export function useSubirArchivo(servicio: string) {
  const { org } = useOrganizacion()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ documento, archivo }: { documento: string; archivo: File }) => {
      const limpio = archivo.name.normalize('NFD').replace(/[^\w.-]+/g, '_')
      const ruta = `${org!.id}/documentos_contractuales/${documento}/${Date.now()}-${limpio}`
      sinError(await supabase.from('adjuntos').insert({
        organizacion_id: org!.id, servicio_id: servicio, modulo: 'nivel1', entidad: 'documentos_contractuales',
        ref_id: documento, ruta_storage: ruta, nombre: archivo.name, tamano: archivo.size, tipo_mime: archivo.type || null,
      }))
      const subida = await supabase.storage.from('adjuntos').upload(ruta, archivo, { contentType: archivo.type || undefined })
      if (subida.error) throw subida.error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: clave(servicio, 'archivos') }),
  })
}

export async function abrirArchivo(ruta: string) {
  const r = await supabase.storage.from('adjuntos').createSignedUrl(ruta, 60)
  if (r.error) throw r.error
  window.open(r.data.signedUrl, '_blank', 'noopener')
}

// --- Normas y exclusiones (config_servicio) ------------------------------------

export function useNormasServicio(servicio: string) {
  return useQuery({
    queryKey: clave(servicio, 'normas'),
    queryFn: async () => {
      const [normas, aplicadas, requisitos, aplicabilidad] = await Promise.all([
        supabase.from('normas').select('id, codigo, nombre, version').eq('activa', true).order('codigo'),
        supabase.from('servicio_normas').select('id, norma_id, activo').eq('servicio_id', servicio),
        supabase.from('requisitos').select('id, norma_id, clausula, titulo, resumen, orden').eq('activo', true).order('orden'),
        supabase.from('requisito_aplicabilidad').select('id, requisito_id, aplica, justificacion, activo').eq('servicio_id', servicio),
      ])
      return {
        normas: sinError(normas), aplicadas: sinError(aplicadas),
        requisitos: sinError(requisitos), aplicabilidad: sinError(aplicabilidad),
      }
    },
  })
}

export function useAplicarNorma(servicio: string) {
  const { org } = useOrganizacion()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ norma, existente, aplica }: { norma: string; existente?: string; aplica: boolean }) => {
      if (existente) return sinError(await supabase.from('servicio_normas').update({ activo: aplica }).eq('id', existente))
      return sinError(await supabase.from('servicio_normas').insert({ organizacion_id: org!.id, servicio_id: servicio, norma_id: norma }))
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: clave(servicio, 'normas') }),
  })
}

export function useExclusion(servicio: string) {
  const { org } = useOrganizacion()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ requisito, existente, aplica, justificacion }: {
      requisito: string; existente?: string; aplica: boolean; justificacion: string | null
    }) => {
      const fila = { aplica, justificacion, activo: true }
      if (existente) return sinError(await supabase.from('requisito_aplicabilidad').update(fila).eq('id', existente))
      return sinError(await supabase.from('requisito_aplicabilidad')
        .insert({ ...fila, organizacion_id: org!.id, servicio_id: servicio, requisito_id: requisito }))
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: clave(servicio, 'normas') }),
  })
}
