import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ChipEstado } from '@/components/aldia/ChipEstado'
import { EstadoVacio } from '@/components/aldia/EstadoVacio'
import { Hero } from '@/components/aldia/Hero'
import { useOrganizacion } from '@/app/organizacion'
import { useSesion } from '@/app/sesion'
import { Plataforma } from '@/features/plataforma/Plataforma'
import { t } from '@/i18n'
import { supabase } from '@/lib/supabase'

export function Inicio() {
  const o = useOrganizacion()
  const { sesion } = useSesion()
  const uid = sesion?.user.id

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
            <h2 className="mb-3 text-lg font-bold">{t('inicio.mis_pendientes')}</h2>
            <EstadoVacio texto={t('inicio.pendientes_vacio')} detalle={t('inicio.pendientes_nota')} />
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
