import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Link, Navigate } from 'react-router'
import { claseMarca, TextoMarca } from '@/components/aldia/Bandeja'
import { ChipEstado } from '@/components/aldia/ChipEstado'
import { EstadoVacio } from '@/components/aldia/EstadoVacio'
import { Hero } from '@/components/aldia/Hero'
import { useOrganizacion } from '@/app/organizacion'
import { useSesion } from '@/app/sesion'
import { useMisPendientes, usePantallaInicio } from '@/features/acciones/hooks'
import { marcaVencimiento, porFecha } from '@/features/acciones/reglas'
import { Plataforma } from '@/features/plataforma/Plataforma'
import { formatoFecha, hoyIso } from '@/lib/fechas'
import { cn } from '@/lib/utils'
import { t } from '@/i18n'
import { supabase } from '@/lib/supabase'

const CLAVE_INICIO = 'aldia.inicio_resuelto'

export function Inicio() {
  const o = useOrganizacion()
  const { sesion } = useSesion()
  const uid = sesion?.user.id
  // Pantalla de inicio por perfil (D-025): solo la primera vez que se entra en la sesión.
  const resuelto = sessionStorage.getItem(CLAVE_INICIO) === uid
  const inicio = usePantallaInicio(!!uid && !!o.org && !resuelto)
  const pendientes = useMisPendientes()
  useEffect(() => {
    if (uid && inicio.data) sessionStorage.setItem(CLAVE_INICIO, uid)
  }, [uid, inicio.data])

  const sinLeer = useQuery({
    queryKey: ['comunicacion', 'sin_leer', uid],
    enabled: !!uid,
    queryFn: async () => {
      const r = await supabase.from('notificaciones').select('id', { count: 'exact', head: true }).eq('leida', false)
      if (r.error) throw r.error
      return r.count ?? 0
    },
  })

  if (!o.org) return o.esOperador ? <Plataforma /> : null
  if (!resuelto && inicio.data && inicio.data !== '/') return <Navigate to={inicio.data} replace />
  const hoy = hoyIso()
  const proximos = [...(pendientes.data ?? [])].sort(porFecha).slice(0, 5)

  const nombre = o.usuario?.nombre?.split(' ')[0]
  const enOperacion = o.servicios.filter((s) => s.estado === 'en_operacion').length
  const misAsignaciones = o.asignaciones.filter((a) => a.organizacion_id === o.org!.id)

  return (
    <>
      <Hero titulo={nombre ? t('inicio.hola', { nombre }) : t('inicio.hola_sin_nombre')}
        subtitulo={t('inicio.subtitulo', { organizacion: o.org.nombre })} />

      <section className="grid gap-3 sm:grid-cols-3" aria-label="KPI">
        <Kpi etiqueta={t('inicio.kpi_servicios')} valor={String(o.servicios.length)} />
        <Kpi etiqueta={t('inicio.kpi_en_operacion')} valor={t('comun.de', { a: enOperacion, b: o.servicios.length })} />
        <Kpi etiqueta={t('inicio.kpi_avisos')} valor={String(sinLeer.data ?? 0)} />
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section>
          <h2 className="mb-3 text-lg font-bold">{t('inicio.mis_servicios')}</h2>
          {o.servicios.length === 0 ? <EstadoVacio texto={t('inicio.mis_servicios_vacio')} /> : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {o.servicios.map((s) => (
                <li key={s.id}>
                  <Link to="/servicios" onClick={() => o.elegirServicio(s.id)}
                    className="block rounded-xl bg-card p-4 shadow-sm transition-shadow hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
                    <p className="font-mono text-[13px] text-muted-foreground">{s.codigo}</p>
                    <p className="mt-0.5 font-semibold">{s.nombre}</p>
                    <ChipEstado className="mt-3" estado={s.estado} texto={t(`estados_servicio.${s.estado}`)} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-8">
          <section>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold">{t('inicio.mis_pendientes')}</h2>
              {(pendientes.data?.length ?? 0) > 0 && (
                <Link to="/mis-pendientes" className="text-sm font-semibold text-petroleo-700 hover:underline">
                  {t('inicio.ver_todos', { n: pendientes.data!.length })}
                </Link>
              )}
            </div>
            {proximos.length === 0 ? <EstadoVacio texto={t('inicio.pendientes_vacio')} /> : (
              <ul className="space-y-2">
                {proximos.map((p) => {
                  const marca = marcaVencimiento(p.fecha, hoy)
                  return (
                    <li key={`${p.tipo}-${p.ref_id}`}>
                      <Link to={p.destino} className={cn('block rounded-xl bg-card px-4 py-3 shadow-sm hover:shadow-md', claseMarca(marca))}>
                        <TextoMarca marca={marca} />
                        <p className="text-[13px] text-muted-foreground">{t(`pendientes.verbos.${p.verbo}`)}{p.codigo && ` · ${p.codigo}`}</p>
                        <p className="font-semibold">{p.titulo}</p>
                        {p.fecha && <p className={cn('text-[13px]', marca === 'vencido' ? 'font-semibold text-error' : 'text-muted-foreground')}>
                          {t(marca === 'vencido' ? 'mapa.vencio' : 'mapa.vence', { fecha: formatoFecha(p.fecha) })}</p>}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
          <section>
            <h2 className="mb-3 text-lg font-bold">{t('inicio.mis_perfiles')}</h2>
            <ul className="space-y-2">
              {misAsignaciones.map((a) => (
                <li key={`${a.perfil}-${a.servicio_id}-${a.equipo_id}`} className="flex items-center justify-between gap-2 rounded-xl bg-card px-4 py-3 shadow-sm">
                  <span className="font-semibold">{t(`perfiles.${a.perfil}`)}</span>
                  <span className="truncate text-sm text-muted-foreground">
                    {a.servicio_id ? o.servicios.find((s) => s.id === a.servicio_id)?.nombre ?? '—' : t('comun.toda_la_org')}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
      {o.esOperador && <div className="mt-10"><Plataforma /></div>}
    </>
  )
}

function Kpi({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="rounded-xl bg-card p-4 shadow-sm">
      <p className="text-sm text-muted-foreground">{etiqueta}</p>
      <p className="mt-1 text-2xl font-extrabold tracking-tight">{valor}</p>
    </div>
  )
}
