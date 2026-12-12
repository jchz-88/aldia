import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useOrganizacion } from '@/app/organizacion'
import { sinError, supabase } from '@/lib/supabase'

const CLAVE = 'configuracion'

function useInvalidar() {
  const queryClient = useQueryClient()
  return () => Promise.all([
    queryClient.invalidateQueries({ queryKey: [CLAVE] }),
    queryClient.invalidateQueries({ queryKey: ['organizacion', 'permisos'] }),
  ])
}

// --- Permisos ---------------------------------------------------------------

export function usePermisosOrg() {
  const { org } = useOrganizacion()
  return useQuery({
    queryKey: [CLAVE, 'permisos', org?.id],
    enabled: !!org,
    queryFn: async () =>
      sinError(await supabase.from('perfil_permisos').select('id, perfil, modulo, verbo, activo').eq('organizacion_id', org!.id)),
  })
}

export function useCambiarPermiso() {
  const { org } = useOrganizacion()
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: async (d: { id?: string; perfil: string; modulo: string; verbo: string; activo: boolean }) => {
      if (d.id) return sinError(await supabase.from('perfil_permisos').update({ activo: d.activo }).eq('id', d.id))
      return sinError(await supabase.from('perfil_permisos')
        .insert({ organizacion_id: org!.id, perfil: d.perfil, modulo: d.modulo, verbo: d.verbo }))
    },
    onSettled: invalidar,
  })
}

// --- Catálogos --------------------------------------------------------------

export function useCatalogos() {
  const { org } = useOrganizacion()
  return useQuery({
    queryKey: [CLAVE, 'catalogos', org?.id],
    enabled: !!org,
    queryFn: async () =>
      sinError(await supabase.from('catalogos').select('id, catalogo, valor, orden, activo')
        .eq('organizacion_id', org!.id).order('catalogo').order('orden').order('valor')),
  })
}

export function useGuardarCatalogo() {
  const { org } = useOrganizacion()
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: async (d: { id?: string; catalogo?: string; valor?: string; orden?: number; activo?: boolean }) => {
      if (d.id) return sinError(await supabase.from('catalogos').update({ activo: d.activo }).eq('id', d.id))
      return sinError(await supabase.from('catalogos')
        .insert({ organizacion_id: org!.id, catalogo: d.catalogo!, valor: d.valor!, orden: d.orden ?? 0 }))
    },
    onSettled: invalidar,
  })
}

// --- Parámetros -------------------------------------------------------------

export function useParametros() {
  const { org } = useOrganizacion()
  return useQuery({
    queryKey: [CLAVE, 'parametros', org?.id],
    enabled: !!org,
    queryFn: async () =>
      sinError(await supabase.from('parametros').select('id, organizacion_id, servicio_id, clave, valor_num, valor_texto, descripcion, activo')
        .or(`organizacion_id.is.null,organizacion_id.eq.${org!.id}`).is('servicio_id', null).order('clave')),
  })
}

export function useGuardarParametro() {
  const { org } = useOrganizacion()
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: async (d: { id?: string; clave: string; valor_num?: number | null; valor_texto?: string | null }) => {
      const valor = d.valor_texto !== undefined ? { valor_texto: d.valor_texto } : { valor_num: d.valor_num ?? null }
      const vacio = Object.values(valor)[0] === null
      if (d.id) {
        return sinError(await supabase.from('parametros')
          .update(vacio ? { activo: false } : { ...valor, activo: true }).eq('id', d.id))
      }
      if (vacio) return null
      return sinError(await supabase.from('parametros').insert({ organizacion_id: org!.id, clave: d.clave, ...valor }))
    },
    onSettled: invalidar,
  })
}

// --- Feriados ---------------------------------------------------------------

export function useFeriados() {
  const { org } = useOrganizacion()
  return useQuery({
    queryKey: [CLAVE, 'feriados', org?.id],
    enabled: !!org,
    queryFn: async () =>
      sinError(await supabase.from('feriados').select('id, fecha, nombre, activo').eq('organizacion_id', org!.id).order('fecha')),
  })
}

export function useGuardarFeriado() {
  const { org } = useOrganizacion()
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: async (d: { id?: string; fecha?: string; nombre?: string; activo?: boolean }) => {
      if (d.id) return sinError(await supabase.from('feriados').update({ activo: d.activo }).eq('id', d.id))
      return sinError(await supabase.from('feriados').insert({ organizacion_id: org!.id, fecha: d.fecha!, nombre: d.nombre! }))
    },
    onSettled: invalidar,
  })
}

// --- Plantillas de aviso ----------------------------------------------------

export function usePlantillas() {
  const { org } = useOrganizacion()
  return useQuery({
    queryKey: [CLAVE, 'plantillas', org?.id],
    enabled: !!org,
    queryFn: async () =>
      sinError(await supabase.from('plantillas_aviso').select('id, tipo, asunto, cuerpo, canales, activo')
        .eq('organizacion_id', org!.id).order('tipo')),
  })
}

export function useGuardarPlantilla() {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: async (d: { id: string; asunto: string; cuerpo: string; canales: string[]; activo: boolean }) =>
      sinError(await supabase.from('plantillas_aviso')
        .update({ asunto: d.asunto, cuerpo: d.cuerpo, canales: d.canales, activo: d.activo }).eq('id', d.id)),
    onSettled: invalidar,
  })
}

// --- Registro de cambios ----------------------------------------------------

export function useCambios() {
  const { org } = useOrganizacion()
  return useQuery({
    queryKey: [CLAVE, 'cambios', org?.id],
    enabled: !!org,
    queryFn: async () =>
      sinError(await supabase.from('config_cambios').select('id, tabla, campo, valor_anterior, valor_nuevo, fecha, usuario:usuarios(nombre, correo)')
        .eq('organizacion_id', org!.id).order('fecha', { ascending: false }).limit(100)),
  })
}
