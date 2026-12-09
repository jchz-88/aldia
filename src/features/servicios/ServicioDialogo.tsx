import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Campo } from '@/components/aldia/Campo'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { t } from '@/i18n'
import { mensajeError } from '@/lib/supabase'
import { servicioEsquema, type ServicioForm } from './esquemas'
import { useGuardarServicio, usePersonas } from './hooks'

const SIN_PM = '__sin_pm__'
const vacio: ServicioForm = { nombre: '', cliente_nombre: '', cliente_area: '', pm_id: '', fecha_inicio: '', fecha_fin: '' }

export function ServicioDialogo({ abierto, onCerrar, servicio }: {
  abierto: boolean; onCerrar: () => void; servicio?: { id: string } & Partial<Record<keyof ServicioForm, string | null>>
}) {
  const personas = usePersonas()
  const guardar = useGuardarServicio()
  const f = useForm<ServicioForm>({ resolver: zodResolver(servicioEsquema), defaultValues: vacio })

  useEffect(() => {
    if (!abierto) return
    f.reset(servicio ? Object.fromEntries(Object.keys(vacio).map((k) => [k, servicio[k as keyof ServicioForm] ?? ''])) as ServicioForm : vacio)
  }, [abierto, servicio, f])

  const e = f.formState.errors
  return (
    <Dialog open={abierto} onOpenChange={(v) => !v && onCerrar()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>{servicio ? t('servicios.editar') : t('servicios.nuevo')}</DialogTitle></DialogHeader>
        <form id="form-servicio" className="space-y-4" noValidate onSubmit={f.handleSubmit((datos) =>
          guardar.mutate({ id: servicio?.id, datos }, {
            onSuccess: (r) => { toast.success(servicio ? t('comun.guardado') : t('servicios.creado', { codigo: r.codigo })); onCerrar() },
            onError: (err) => toast.error(mensajeError(err)),
          }))}>
          <Campo id="nombre" etiqueta={t('servicios.nombre')} error={e.nombre?.message}>
            <Input id="nombre" className="h-11" {...f.register('nombre')} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="cliente_nombre" etiqueta={t('servicios.cliente')} error={e.cliente_nombre?.message}>
              <Input id="cliente_nombre" className="h-11" {...f.register('cliente_nombre')} />
            </Campo>
            <Campo id="cliente_area" etiqueta={t('servicios.cliente_area')}>
              <Input id="cliente_area" className="h-11" {...f.register('cliente_area')} />
            </Campo>
          </div>
          <Campo id="pm_id" etiqueta={t('servicios.pm')}>
            <Controller control={f.control} name="pm_id" render={({ field }) => (
              <Select value={field.value || SIN_PM} onValueChange={(v) => field.onChange(v === SIN_PM ? '' : v)}>
                <SelectTrigger id="pm_id" className="h-11 w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={SIN_PM}>{t('servicios.sin_pm')}</SelectItem>
                  {(personas.data ?? []).filter((p) => p.membresia_activa).map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.nombre || p.correo}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="fecha_inicio" etiqueta={t('servicios.inicio')}>
              <Input id="fecha_inicio" type="date" className="h-11" {...f.register('fecha_inicio')} />
            </Campo>
            <Campo id="fecha_fin" etiqueta={t('servicios.fin')} error={e.fecha_fin?.message}>
              <Input id="fecha_fin" type="date" className="h-11" {...f.register('fecha_fin')} />
            </Campo>
          </div>
        </form>
        <DialogFooter>
          <Button variant="outline" className="h-11" onClick={onCerrar}>{t('comun.cancelar')}</Button>
          <Button type="submit" form="form-servicio" className="h-11 font-semibold" disabled={guardar.isPending}>{t('comun.guardar')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
