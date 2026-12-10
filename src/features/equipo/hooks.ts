import { useQuery } from '@tanstack/react-query'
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
