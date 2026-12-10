import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useOrganizacion } from '@/app/organizacion'
import { sinError, supabase } from '@/lib/supabase'

// Las claves arrancan con 'servicios' para que una transición del servicio refresque todo.
const claveN3 = (servicio: string, ...resto: unknown[]) => ['servicios', 'nivel3', servicio, ...resto]

export function useMiembros(servicio: string) {
  return useQuery({
    queryKey: claveN3(servicio, 'miembros'),
    queryFn: async () =>
      sinError(await supabase.from('miembros')
        .select('id, usuario_id, equipo_id, puesto_id, coordinador_id, fecha_ingreso, fecha_egreso, alias_herramienta, activo, persona:usuarios!miembros_usuario_id_fkey(nombre, correo), coordinador:usuarios!miembros_coordinador_id_fkey(nombre, correo)')
        .eq('servicio_id', servicio).order('fecha_ingreso')),
  })
}

export function useDotacionReal(servicio: string) {
  return useQuery({
    queryKey: claveN3(servicio, 'dotacion'),
    queryFn: async () =>
      sinError(await supabase.from('v_dotacion')
        .select('turno_id, turno_nombre, puesto_id, puesto_nombre, exigida, real, faltante')
        .eq('servicio_id', servicio)),
  })
}

/** Certificaciones (con estado) de un grupo de personas. */
export function useCertificaciones(servicio: string, usuarios: string[]) {
  return useQuery({
    queryKey: claveN3(servicio, 'certificaciones', usuarios),
    enabled: usuarios.length > 0,
    queryFn: async () =>
      sinError(await supabase.from('v_certificaciones')
        .select('id, usuario_id, nombre, emisor, fecha, vence, estado, activo')
        .in('usuario_id', usuarios).order('vence', { ascending: true, nullsFirst: false })),
  })
}

export function useUsuario(id: string) {
  return useQuery({
    queryKey: ['organizacion', 'usuario', id],
    queryFn: async () => {
      const r = await supabase.from('usuarios').select('id, nombre, correo, telefono').eq('id', id).maybeSingle()
      if (r.error) throw r.error
      return r.data
    },
  })
}

export function useEvaluaciones(servicio: string, usuario: string) {
  return useQuery({
    queryKey: claveN3(servicio, 'evaluaciones', usuario),
    queryFn: async () =>
      sinError(await supabase.from('eval_competencias')
        .select('id, competencia_id, nivel_actual, fecha, comentario, creado_en, evaluador:usuarios!eval_competencias_evaluador_id_fkey(nombre, correo)')
        .eq('usuario_id', usuario).order('fecha', { ascending: false }).order('creado_en', { ascending: false })),
  })
}

// --- Archivos de las certificaciones (bucket «adjuntos», sin servicio) ---------------

export function useArchivosCertificaciones(usuario: string, certificaciones: string[]) {
  return useQuery({
    queryKey: ['servicios', 'nivel3', 'archivos_certificaciones', usuario, certificaciones],
    enabled: certificaciones.length > 0,
    queryFn: async () =>
      sinError(await supabase.from('adjuntos').select('id, ref_id, nombre, ruta_storage, subido_por, creado_en')
        .eq('entidad', 'certificaciones_persona').in('ref_id', certificaciones).eq('activo', true).order('creado_en')),
  })
}

export function useSubirArchivoCertificacion() {
  const { org } = useOrganizacion()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ certificacion, archivo }: { certificacion: string; archivo: File }) => {
      const limpio = archivo.name.normalize('NFD').replace(/[^\w.-]+/g, '_')
      const ruta = `${org!.id}/certificaciones_persona/${certificacion}/${Date.now()}-${limpio}`
      sinError(await supabase.from('adjuntos').insert({
        organizacion_id: org!.id, servicio_id: null, modulo: 'nivel3', entidad: 'certificaciones_persona',
        ref_id: certificacion, ruta_storage: ruta, nombre: archivo.name, tamano: archivo.size, tipo_mime: archivo.type || null,
      }))
      const subida = await supabase.storage.from('adjuntos').upload(ruta, archivo, { contentType: archivo.type || undefined })
      if (subida.error) throw subida.error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['servicios', 'nivel3', 'archivos_certificaciones'] }),
  })
}

export function useQuitarArchivo() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => sinError(await supabase.from('adjuntos').update({ activo: false }).eq('id', id)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['servicios', 'nivel3', 'archivos_certificaciones'] }),
  })
}
