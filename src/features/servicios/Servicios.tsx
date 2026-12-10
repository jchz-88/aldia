import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Cargando } from '@/components/aldia/Cargando'
import { ChipEstado } from '@/components/aldia/ChipEstado'
import { EstadoVacio } from '@/components/aldia/EstadoVacio'
import { Hero } from '@/components/aldia/Hero'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useOrganizacion } from '@/app/organizacion'
import { t } from '@/i18n'
import { formatoFecha } from '@/lib/fechas'
import { mensajeError } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { ServicioDialogo } from './ServicioDialogo'
import { useActivarServicio, useServicios } from './hooks'

type Servicio = NonNullable<ReturnType<typeof useServicios>['data']>[number]

export function Servicios() {
  const o = useOrganizacion()
  const servicios = useServicios()
  const activar = useActivarServicio()
  const [dialogo, setDialogo] = useState<{ abierto: boolean; servicio?: Servicio }>({ abierto: false })

  // Igual que las políticas de servicios: crean Admin cuenta y Dirección; editan además quien configura el servicio.
  const puedeCrear = o.puede('organizacion', 'C') || o.puede('nivel1', 'A')
  const puedeEditar = (id: string) => puedeCrear || o.puede('config_servicio', 'C', id)

  const lista = servicios.data ?? []
  const nuevo = puedeCrear && (
    <Button className="h-11 font-semibold" onClick={() => setDialogo({ abierto: true })}><Plus /> {t('servicios.nuevo')}</Button>
  )

  return (
    <>
      <Hero titulo={t('servicios.titulo')} subtitulo={t('servicios.subtitulo', { organizacion: o.org?.nombre ?? '' })} acciones={nuevo} />
      {servicios.isPending ? <Cargando /> : lista.length === 0 ? (
        <EstadoVacio texto={puedeCrear ? t('servicios.vacio') : t('servicios.vacio_sin_permiso')} accion={nuevo} />
      ) : (
        <>
          {/* Escritorio: tabla */}
          <div className="hidden overflow-hidden rounded-xl bg-card shadow-sm md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('servicios.codigo')}</TableHead>
                  <TableHead>{t('servicios.nombre')}</TableHead>
                  <TableHead>{t('servicios.cliente')}</TableHead>
                  <TableHead>{t('servicios.pm')}</TableHead>
                  <TableHead>{t('servicios.inicio')}</TableHead>
                  <TableHead>{t('servicios.estado')}</TableHead>
                  <TableHead><span className="sr-only">{t('comun.editar')}</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lista.map((s) => (
                  <TableRow key={s.id} className={cn(!s.activo && 'opacity-60')}>
                    <TableCell className="font-mono text-[13px]">{s.codigo}</TableCell>
                    <TableCell className="font-semibold"><NombreServicio s={s} /></TableCell>
                    <TableCell>{s.cliente_nombre}{s.cliente_area && <span className="text-muted-foreground"> · {s.cliente_area}</span>}</TableCell>
                    <TableCell>{s.pm?.nombre ?? <span className="text-muted-foreground">{t('servicios.sin_pm')}</span>}</TableCell>
                    <TableCell>{formatoFecha(s.fecha_inicio)}</TableCell>
                    <TableCell>
                      {s.activo ? <ChipEstado estado={s.estado} texto={t(`estados_servicio.${s.estado}`)} />
                        : <ChipEstado tono="neutro" texto={t('servicios.dado_de_baja')} />}
                    </TableCell>
                    <TableCell className="text-right">
                      {puedeEditar(s.id) && <Acciones s={s} onEditar={() => setDialogo({ abierto: true, servicio: s })}
                        onActivar={(activo) => activar.mutate({ id: s.id, activo }, { onError: (e) => toast.error(mensajeError(e)) })} />}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {/* Celular: tarjetas */}
          <ul className="space-y-3 md:hidden">
            {lista.map((s) => (
              <li key={s.id} className={cn('rounded-xl bg-card p-4 shadow-sm', !s.activo && 'opacity-60')}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[13px] text-muted-foreground">{s.codigo}</p>
                    <p className="font-semibold"><NombreServicio s={s} /></p>
                    <p className="text-sm text-muted-foreground">{s.cliente_nombre} · {s.pm?.nombre ?? t('servicios.sin_pm')}</p>
                  </div>
                  {s.activo ? <ChipEstado estado={s.estado} texto={t(`estados_servicio.${s.estado}`)} />
                    : <ChipEstado tono="neutro" texto={t('servicios.dado_de_baja')} />}
                </div>
                {puedeEditar(s.id) && <div className="mt-3"><Acciones s={s} onEditar={() => setDialogo({ abierto: true, servicio: s })}
                  onActivar={(activo) => activar.mutate({ id: s.id, activo }, { onError: (e) => toast.error(mensajeError(e)) })} /></div>}
              </li>
            ))}
          </ul>
        </>
      )}
      <ServicioDialogo abierto={dialogo.abierto} servicio={dialogo.servicio} onCerrar={() => setDialogo({ abierto: false })} />
    </>
  )
}

/** Nombre con enlace a la definición si el perfil ve el nivel 1 del servicio. */
function NombreServicio({ s }: { s: Servicio }) {
  const o = useOrganizacion()
  if (!s.activo || !o.puede('nivel1', 'V', s.id)) return <>{s.nombre}</>
  return (
    <Link to={`/s/${s.id}/definicion`} className="inline-flex min-h-11 items-center text-petroleo-700 underline-offset-4 hover:underline"
      title={t('servicios.ver_definicion')} onClick={() => o.elegirServicio(s.id)}>
      {s.nombre}
    </Link>
  )
}

function Acciones({ s, onEditar, onActivar }: { s: Servicio; onEditar: () => void; onActivar: (activo: boolean) => void }) {
  return (
    <div className="flex justify-end gap-1">
      <Button variant="ghost" className="h-11" onClick={onEditar}><Pencil /> {t('comun.editar')}</Button>
      <Button variant="ghost" className="h-11" onClick={() => onActivar(!s.activo)}>
        {s.activo ? t('comun.dar_de_baja') : t('comun.reactivar')}
      </Button>
    </div>
  )
}
