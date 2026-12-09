import { RefreshCw, UserPlus, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Cargando } from '@/components/aldia/Cargando'
import { ChipEstado } from '@/components/aldia/ChipEstado'
import { Copiar } from '@/components/aldia/Copiar'
import { EstadoVacio } from '@/components/aldia/EstadoVacio'
import { Hero } from '@/components/aldia/Hero'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useOrganizacion } from '@/app/organizacion'
import { usePersonas } from '@/features/servicios/hooks'
import { t } from '@/i18n'
import { formatoFecha } from '@/lib/fechas'
import { perfilesAsignables } from '@/lib/permisos'
import { mensajeError } from '@/lib/supabase'
import { PerfilDialogo } from './PerfilDialogo'
import { useAsignacionesOrg, useInvitaciones, useRegenerarInvitacion, useRevocarAsignacion, useRevocarInvitacion } from './hooks'

export function Usuarios() {
  const o = useOrganizacion()
  const [dialogo, setDialogo] = useState<{ abierto: boolean; persona?: { id: string; nombre: string } }>({ abierto: false })
  const puedeAlgo = !!o.org && (perfilesAsignables(o.asignaciones, o.permisos, o.org.id, null).length > 0
    || o.servicios.some((s) => perfilesAsignables(o.asignaciones, o.permisos, o.org!.id, s.id).length > 0))

  return (
    <>
      <Hero titulo={t('usuarios.titulo')} subtitulo={t('usuarios.subtitulo', { organizacion: o.org?.nombre ?? '' })}
        acciones={puedeAlgo && (
          <Button className="h-11 font-semibold" onClick={() => setDialogo({ abierto: true })}><UserPlus /> {t('usuarios.invitar')}</Button>
        )} />
      <Tabs defaultValue="personas">
        <TabsList className="mb-4">
          <TabsTrigger value="personas" className="min-h-9 px-4">{t('usuarios.personas')}</TabsTrigger>
          <TabsTrigger value="invitaciones" className="min-h-9 px-4">{t('usuarios.invitaciones')}</TabsTrigger>
        </TabsList>
        <TabsContent value="personas">
          <Personas puedeAsignar={puedeAlgo} onAsignar={(persona) => setDialogo({ abierto: true, persona })} />
        </TabsContent>
        <TabsContent value="invitaciones"><Invitaciones /></TabsContent>
      </Tabs>
      <PerfilDialogo abierto={dialogo.abierto} persona={dialogo.persona} onCerrar={() => setDialogo({ abierto: false })} />
    </>
  )
}

function nombreAlcance(servicios: { id: string; nombre: string }[], servicioId: string | null) {
  return servicioId ? servicios.find((s) => s.id === servicioId)?.nombre ?? '—' : t('comun.toda_la_org')
}

function Personas({ puedeAsignar, onAsignar }: { puedeAsignar: boolean; onAsignar: (p: { id: string; nombre: string }) => void }) {
  const o = useOrganizacion()
  const personas = usePersonas()
  const asignaciones = useAsignacionesOrg()
  const revocar = useRevocarAsignacion()

  if (personas.isPending || asignaciones.isPending) return <Cargando />
  const lista = (personas.data ?? []).filter((p) => p.membresia_activa)
  if (lista.length === 0) return <EstadoVacio texto={t('usuarios.vacio')} />

  return (
    <ul className="space-y-3">
      {lista.map((p) => {
        const suyas = (asignaciones.data ?? []).filter((a) => a.usuario_id === p.id)
        return (
          <li key={p.id} className="rounded-xl bg-card p-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold">{p.nombre || p.correo}</p>
                <p className="text-sm text-muted-foreground">{p.correo}</p>
              </div>
              {puedeAsignar && (
                <Button variant="secondary" className="h-11" onClick={() => onAsignar({ id: p.id, nombre: p.nombre || p.correo })}>
                  {t('usuarios.asignar')}
                </Button>
              )}
            </div>
            {suyas.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">{t('usuarios.sin_perfiles')}</p> : (
              <ul className="mt-3 flex flex-wrap gap-2">
                {suyas.map((a) => {
                  const puedeQuitar = !!o.org && perfilesAsignables(o.asignaciones, o.permisos, o.org.id, a.servicio_id, a.equipo_id).includes(a.perfil as never)
                  return (
                    <li key={a.id} className="inline-flex items-center gap-1 rounded-full bg-petroleo-50 py-1 pr-1 pl-3 text-sm text-petroleo-700">
                      <span><strong>{t(`perfiles.${a.perfil}`)}</strong> · {nombreAlcance(o.servicios, a.servicio_id)}
                        {a.hasta && <> · {t('usuarios.hasta_obligatorio')} {formatoFecha(a.hasta)}</>}</span>
                      {puedeQuitar && (
                        <Button variant="ghost" size="icon-sm" className="size-8 rounded-full" aria-label={`${t('usuarios.revocar')}: ${t(`perfiles.${a.perfil}`)}`}
                          onClick={() => revocar.mutate(a.id, {
                            onSuccess: () => toast.success(t('usuarios.revocado')),
                            onError: (e) => toast.error(mensajeError(e)),
                          })}>
                          <X />
                        </Button>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function Invitaciones() {
  const o = useOrganizacion()
  const invitaciones = useInvitaciones()
  const regenerar = useRegenerarInvitacion()
  const revocar = useRevocarInvitacion()
  const [enlace, setEnlace] = useState<{ url: string; correo: string } | null>(null)

  if (invitaciones.isPending) return <Cargando />
  const lista = invitaciones.data ?? []
  if (lista.length === 0) return <EstadoVacio texto={t('usuarios.invitaciones_vacio')} />

  return (
    <>
      <ul className="space-y-3">
        {lista.map((i) => {
          const vencida = i.estado === 'pendiente' && new Date(i.vence_en) <= new Date()
          const estado = vencida ? 'vencida' : i.estado
          return (
            <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-card p-4 shadow-sm">
              <div className="min-w-0">
                <p className="font-semibold">{i.correo}</p>
                <p className="text-sm text-muted-foreground">
                  {t(`perfiles.${i.perfil}`)} · {nombreAlcance(o.servicios, i.servicio_id)} · {t('usuarios.vence')} {formatoFecha(i.vence_en)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ChipEstado estado={estado} texto={t(`estados_invitacion.${estado}`)} />
                {i.estado === 'pendiente' && (
                  <>
                    <Button variant="ghost" className="h-11" onClick={() => regenerar.mutate(i.id, {
                      onSuccess: (url) => setEnlace({ url, correo: i.correo }),
                      onError: (e) => toast.error(mensajeError(e)),
                    })}><RefreshCw /> {t('usuarios.regenerar')}</Button>
                    <Button variant="ghost" className="h-11" onClick={() => revocar.mutate(i.id, {
                      onSuccess: () => toast.success(t('usuarios.invitacion_revocada')),
                      onError: (e) => toast.error(mensajeError(e)),
                    })}>{t('usuarios.revocar_invitacion')}</Button>
                  </>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      <Dialog open={!!enlace} onOpenChange={(v) => !v && setEnlace(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('usuarios.enlace_titulo')}</DialogTitle>
            <DialogDescription>{t('usuarios.enlace_texto', { correo: enlace?.correo ?? '' })}</DialogDescription>
          </DialogHeader>
          {enlace && <Copiar valor={enlace.url} etiqueta={t('usuarios.enlace_titulo')} />}
          <DialogFooter><Button className="h-11" variant="secondary" onClick={() => setEnlace(null)}>{t('comun.cerrar')}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
