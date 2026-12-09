import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Campo } from '@/components/aldia/Campo'
import { Copiar } from '@/components/aldia/Copiar'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useOrganizacion } from '@/app/organizacion'
import { correoEsquema } from '@/features/ingreso/esquemas'
import { t } from '@/i18n'
import { hoyIso } from '@/lib/fechas'
import { perfilesAsignables } from '@/lib/permisos'
import { mensajeError } from '@/lib/supabase'
import { useAsignar, useInvitar } from './hooks'

const TODA = '__toda__'

const base = z.object({
  correo: z.string(),
  perfil: z.string().min(1, t('comun.obligatorio')),
  servicio: z.string(),
  desde: z.string().min(1, t('comun.obligatorio')),
  hasta: z.string(),
})

function esquema(conCorreo: boolean) {
  return base
    .refine((d) => !conCorreo || correoEsquema.safeParse(d.correo).success, { message: t('comun.correo_invalido'), path: ['correo'] })
    .refine((d) => d.perfil !== 'auditor' || d.hasta !== '', { message: t('validacion.hasta_auditor'), path: ['hasta'] })
    .refine((d) => !d.hasta || d.hasta >= d.desde, { message: t('validacion.hasta_antes'), path: ['hasta'] })
}

type Form = z.infer<typeof base>

/**
 * Invitar a una persona nueva (con correo) o asignar un perfil a alguien de la organización.
 * Solo ofrece los perfiles que el usuario puede asignar en el alcance elegido.
 */
export function PerfilDialogo({ abierto, onCerrar, persona }: {
  abierto: boolean; onCerrar: () => void; persona?: { id: string; nombre: string }
}) {
  const o = useOrganizacion()
  const invitar = useInvitar()
  const asignar = useAsignar()
  const [enlace, setEnlace] = useState<{ url: string; correo: string } | null>(null)
  const f = useForm<Form>({
    resolver: zodResolver(esquema(!persona)),
    defaultValues: { correo: '', perfil: '', servicio: TODA, desde: hoyIso(), hasta: '' },
  })

  useEffect(() => {
    if (abierto) { f.reset({ correo: '', perfil: '', servicio: TODA, desde: hoyIso(), hasta: '' }); setEnlace(null) }
  }, [abierto, f])

  const servicio = f.watch('servicio')
  const servicioId = servicio === TODA ? null : servicio
  const asignables = o.org ? perfilesAsignables(o.asignaciones, o.permisos, o.org.id, servicioId) : []
  const perfil = f.watch('perfil')

  useEffect(() => {
    if (perfil && !asignables.includes(perfil as never)) f.setValue('perfil', '')
  }, [servicio]) // Solo al cambiar el alcance: el perfil elegido puede dejar de ser asignable.

  const enviar = f.handleSubmit((d) => {
    const datos = { perfil: d.perfil, servicio: servicioId, desde: d.desde, hasta: d.hasta || null }
    if (persona) {
      asignar.mutate({ ...datos, usuario: persona.id }, {
        onSuccess: () => { toast.success(t('usuarios.asignado')); onCerrar() },
        onError: (e) => toast.error(mensajeError(e)),
      })
    } else {
      const correo = d.correo.trim().toLowerCase()
      invitar.mutate({ ...datos, correo }, {
        onSuccess: (url) => setEnlace({ url, correo }),
        onError: (e) => toast.error(mensajeError(e)),
      })
    }
  })

  const e = f.formState.errors
  return (
    <Dialog open={abierto} onOpenChange={(v) => !v && onCerrar()}>
      <DialogContent className="sm:max-w-lg">
        {enlace ? (
          <>
            <DialogHeader>
              <DialogTitle>{t('usuarios.enlace_titulo')}</DialogTitle>
              <DialogDescription>{t('usuarios.enlace_texto', { correo: enlace.correo })}</DialogDescription>
            </DialogHeader>
            <Copiar valor={enlace.url} etiqueta={t('usuarios.enlace_titulo')} />
            <DialogFooter><Button className="h-11" variant="secondary" onClick={onCerrar}>{t('comun.cerrar')}</Button></DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{persona ? `${t('usuarios.asignar')} · ${persona.nombre}` : t('usuarios.invitar_titulo')}</DialogTitle>
              <DialogDescription>{t('usuarios.invitar_ayuda')}</DialogDescription>
            </DialogHeader>
            <form id="form-perfil" className="space-y-4" noValidate onSubmit={enviar}>
              {!persona && (
                <Campo id="inv-correo" etiqueta={t('usuarios.correo')} error={e.correo?.message}>
                  <Input id="inv-correo" type="email" className="h-11" {...f.register('correo')} />
                </Campo>
              )}
              <Campo id="inv-servicio" etiqueta={t('usuarios.alcance')}>
                <Controller control={f.control} name="servicio" render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="inv-servicio" className="h-11 w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={TODA}>{t('comun.toda_la_org')}</SelectItem>
                      {o.servicios.map((s) => <SelectItem key={s.id} value={s.id}>{s.codigo} · {s.nombre}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )} />
              </Campo>
              <Campo id="inv-perfil" etiqueta={t('usuarios.perfil')}
                error={e.perfil?.message ?? (asignables.length === 0 ? t('usuarios.sin_perfiles_asignables') : undefined)}>
                <Controller control={f.control} name="perfil" render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange} disabled={asignables.length === 0}>
                    <SelectTrigger id="inv-perfil" className="h-11 w-full"><SelectValue placeholder={t('usuarios.perfil')} /></SelectTrigger>
                    <SelectContent>
                      {asignables.map((p) => <SelectItem key={p} value={p}>{t(`perfiles.${p}`)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )} />
              </Campo>
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo id="inv-desde" etiqueta={t('usuarios.desde')} error={e.desde?.message}>
                  <Input id="inv-desde" type="date" className="h-11" {...f.register('desde')} />
                </Campo>
                <Campo id="inv-hasta" etiqueta={perfil === 'auditor' ? t('usuarios.hasta_obligatorio') : t('usuarios.hasta')} error={e.hasta?.message}>
                  <Input id="inv-hasta" type="date" className="h-11" {...f.register('hasta')} />
                </Campo>
              </div>
            </form>
            <DialogFooter>
              <Button variant="outline" className="h-11" onClick={onCerrar}>{t('comun.cancelar')}</Button>
              <Button type="submit" form="form-perfil" className="h-11 font-semibold"
                disabled={invitar.isPending || asignar.isPending || asignables.length === 0}>
                {persona ? t('usuarios.asignar') : t('usuarios.invitar')}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
