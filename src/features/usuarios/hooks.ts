import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useOrganizacion } from '@/app/organizacion'
import { rpc, sinError, supabase } from '@/lib/supabase'

export function useAsignacionesOrg() {
  const { org } = useOrganizacion()
  return useQuery({
    queryKey: ['organizacion', 'asignaciones_org', org?.id],
    enabled: !!org,
    queryFn: async () =>
      sinError(await supabase.from('asignaciones')
        .select('id, usuario_id, perfil, servicio_id, equipo_id, desde, hasta, activo')
        .eq('organizacion_id', org!.id).eq('activo', true).order('creado_en')),
  })
}

export function useInvitaciones() {
  const { org } = useOrganizacion()
  return useQuery({
    queryKey: ['organizacion', 'invitaciones', org?.id],
    enabled: !!org,
    queryFn: async () =>
      sinError(await supabase.from('invitaciones')
        .select('id, correo, perfil, servicio_id, estado, vence_en, creado_en')
        .eq('organizacion_id', org!.id).order('creado_en', { ascending: false })),
  })
}

export type DatosPerfil = { perfil: string; servicio: string | null; desde: string; hasta: string | null }

function invalidarOrg(queryClient: ReturnType<typeof useQueryClient>) {
  return queryClient.invalidateQueries({ queryKey: ['organizacion'] })
}

export function useInvitar() {
  const { org } = useOrganizacion()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (d: DatosPerfil & { correo: string }) => {
      const [inv] = sinError(await rpc.rpc('invitar', {
        correo: d.correo, perfil: d.perfil, org: org!.id,
        servicio: d.servicio ?? undefined, desde: d.desde, hasta: d.hasta ?? undefined,
      }))
      return `${location.origin}/ingresar?invitacion=${inv.token}`
    },
    onSuccess: () => invalidarOrg(queryClient),
  })
}

export function useRegenerarInvitacion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const token = sinError(await rpc.rpc('regenerar_invitacion', { invitacion: id }))
      return `${location.origin}/ingresar?invitacion=${token}`
    },
    onSuccess: () => invalidarOrg(queryClient),
  })
}

export function useRevocarInvitacion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => sinError(await rpc.rpc('revocar_invitacion', { invitacion: id })),
    onSuccess: () => invalidarOrg(queryClient),
  })
}

export function useAsignar() {
  const { org } = useOrganizacion()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (d: DatosPerfil & { usuario: string }) =>
      sinError(await rpc.rpc('asignar', {
        usuario: d.usuario, perfil: d.perfil, org: org!.id,
        servicio: d.servicio ?? undefined, desde: d.desde, hasta: d.hasta ?? undefined,
      })),
    onSuccess: () => invalidarOrg(queryClient),
  })
}

export function useRevocarAsignacion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => sinError(await rpc.rpc('revocar_asignacion', { asignacion: id })),
    onSuccess: () => invalidarOrg(queryClient),
  })
}
