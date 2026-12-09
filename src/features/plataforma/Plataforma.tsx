import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Campo } from '@/components/aldia/Campo'
import { Copiar } from '@/components/aldia/Copiar'
import { EstadoVacio } from '@/components/aldia/EstadoVacio'
import { Hero } from '@/components/aldia/Hero'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { correoEsquema } from '@/features/ingreso/esquemas'
import { t } from '@/i18n'
import { formatoFecha } from '@/lib/fechas'
import { mensajeError, rpc, sinError, supabase } from '@/lib/supabase'

const esquema = z.object({
  nombre: z.string().trim().min(2, t('comun.obligatorio')),
  cuit: z.string().trim(),
  correo: correoEsquema,
})

/** Operación de AlDía (D-007): alta de organizaciones e invitación a su primer Admin. */
export function Plataforma() {
  const queryClient = useQueryClient()
  const [enlace, setEnlace] = useState<string | null>(null)
  const f = useForm({ resolver: zodResolver(esquema), defaultValues: { nombre: '', cuit: '', correo: '' } })

  const organizaciones = useQuery({
    queryKey: ['plataforma', 'organizaciones'],
    queryFn: async () => sinError(await supabase.from('organizaciones').select('id, nombre, cuit, creado_en').order('nombre')),
  })

  const crear = useMutation({
    mutationFn: async ({ nombre, cuit, correo }: z.infer<typeof esquema>) => {
      const org = sinError(await rpc.rpc('crear_organizacion', { nombre, cuit: cuit || undefined }))
      const [inv] = sinError(await rpc.rpc('invitar', { correo, perfil: 'admin_cuenta', org }))
      return `${location.origin}/ingresar?invitacion=${inv.token}`
    },
    onSuccess: (url) => {
      setEnlace(url)
      f.reset()
      queryClient.invalidateQueries({ queryKey: ['plataforma'] })
    },
    onError: (e) => toast.error(mensajeError(e)),
  })

  const e = f.formState.errors
  return (
    <>
      <Hero titulo={t('plataforma.titulo')} subtitulo={t('plataforma.subtitulo')} />
      <div className="grid gap-8 lg:grid-cols-2">
        <section className="rounded-xl bg-card p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-bold">{t('plataforma.nueva')}</h2>
          <form className="space-y-4" noValidate onSubmit={f.handleSubmit((d) => crear.mutate(d))}>
            <Campo id="org-nombre" etiqueta={t('plataforma.nombre')} error={e.nombre?.message}>
              <Input id="org-nombre" className="h-11" {...f.register('nombre')} />
            </Campo>
            <Campo id="org-cuit" etiqueta={t('plataforma.cuit')}>
              <Input id="org-cuit" className="h-11" {...f.register('cuit')} />
            </Campo>
            <Campo id="org-correo" etiqueta={t('plataforma.correo_admin')} error={e.correo?.message}>
              <Input id="org-correo" type="email" className="h-11" {...f.register('correo')} />
            </Campo>
            <Button type="submit" className="h-11 w-full font-semibold" disabled={crear.isPending}>{t('plataforma.crear')}</Button>
          </form>
          {enlace && (
            <div className="mt-5 space-y-2" role="status">
              <p className="text-sm font-semibold">{t('plataforma.creada')}</p>
              <Copiar valor={enlace} etiqueta={t('plataforma.creada')} />
            </div>
          )}
        </section>
        <section>
          <h2 className="mb-3 text-lg font-bold">{t('plataforma.organizaciones')}</h2>
          {(organizaciones.data ?? []).length === 0 ? <EstadoVacio texto={t('plataforma.vacio')} /> : (
            <ul className="space-y-2">
              {organizaciones.data!.map((org) => (
                <li key={org.id} className="flex justify-between gap-2 rounded-xl bg-card px-4 py-3 shadow-sm">
                  <span className="font-semibold">{org.nombre}</span>
                  <span className="text-sm text-muted-foreground">{formatoFecha(org.creado_en)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
