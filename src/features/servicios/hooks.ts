import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useOrganizacion } from '@/app/organizacion'
import { sinError, supabase } from '@/lib/supabase'
import type { ServicioForm } from './esquemas'

export function useServicios() {
  const { org } = useOrganizacion()
  return useQuery({
    queryKey: ['servicios', 'lista', org?.id],
    enabled: !!org,
    queryFn: async () =>
      sinError(await supabase.from('servicios')
        .select('id, codigo, nombre, cliente_nombre, cliente_area, estado, pm_id, fecha_inicio, fecha_fin, activo, pm:usuarios!servicios_pm_id_fkey(nombre)')
        .eq('organizacion_id', org!.id).order('codigo')),
  })
}

/** Personas activas de la organización (para elegir PM, asignar perfiles, etc.). */
export function usePersonas() {
  const { org } = useOrganizacion()
  return useQuery({
    queryKey: ['organizacion', 'personas', org?.id],
    enabled: !!org,
    queryFn: async () => {
      const filas = sinError(await supabase.from('membresias')
        .select('id, activo, usuario:usuarios!membresias_usuario_id_fkey(id, nombre, correo, activo)')
        .eq('organizacion_id', org!.id))
      return filas.flatMap((m) => (m.usuario ? [{ ...m.usuario, membresia_activa: m.activo }] : []))
        .sort((a, b) => (a.nombre || a.correo).localeCompare(b.nombre || b.correo, 'es'))
    },
  })
}

export function useGuardarServicio() {
  const { org } = useOrganizacion()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, datos }: { id?: string; datos: ServicioForm }): Promise<{ codigo: string }> => {
      const fila = {
        nombre: datos.nombre,
        cliente_nombre: datos.cliente_nombre,
        cliente_area: datos.cliente_area || null,
        pm_id: datos.pm_id || null,
        fecha_inicio: datos.fecha_inicio || null,
        fecha_fin: datos.fecha_fin || null,
      }
      if (id) return sinError(await supabase.from('servicios').update(fila).eq('id', id).select('codigo').single())
      return sinError(await supabase.from('servicios').insert({ ...fila, organizacion_id: org!.id }).select('codigo').single())
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['servicios'] }),
  })
}

export function useActivarServicio() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, activo }: { id: string; activo: boolean }) =>
      sinError(await supabase.from('servicios').update({ activo }).eq('id', id)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['servicios'] }),
  })
}
