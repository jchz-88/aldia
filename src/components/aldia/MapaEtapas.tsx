import { Check, MapPin } from 'lucide-react'
import type { ReactNode } from 'react'
import { t } from '@/i18n'
import { formatoFecha } from '@/lib/fechas'
import { cn } from '@/lib/utils'

/**
 * Mapa de etapas de una ficha con circuito (§17.1): el circuito arriba, la etapa actual marcada
 * («estás acá»), quién actúa ahora y el panel «Qué sigue» con el próximo paso y su vencimiento.
 * `etapas` son claves de `<textos>.<clave>`; `actual` puede no estar en la lista (p. ej. cancelada),
 * y entonces se muestra `aparte` en lugar del recorrido.
 */
export function MapaEtapas({ etapas, actual, textos, quien, sigue, fecha, vencido, aparte, acciones }: {
  etapas: readonly string[]; actual: string; textos: string
  quien?: string | null; sigue?: string | null; fecha?: string | null; vencido?: boolean
  aparte?: ReactNode; acciones?: ReactNode
}) {
  const i = etapas.indexOf(actual)
  return (
    <section className="mb-6 rounded-xl bg-card p-4 shadow-sm md:p-5" aria-label={t('mapa.titulo')}>
      {i < 0 && aparte ? aparte : (
        <ol className="flex flex-wrap items-center gap-x-1 gap-y-2">
          {etapas.map((e, n) => {
            const hecha = n < i
            const ahora = n === i
            return (
              <li key={e} className="flex items-center gap-1" aria-current={ahora ? 'step' : undefined}>
                {n > 0 && <span className={cn('h-0.5 w-4 rounded sm:w-8', hecha || ahora ? 'bg-petroleo-500' : 'bg-border')} aria-hidden="true" />}
                <span className={cn('flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold',
                  ahora ? 'bg-petroleo-700 text-white' : hecha ? 'bg-petroleo-50 text-petroleo-700' : 'bg-muted text-muted-foreground')}>
                  {hecha && <Check className="size-3.5" aria-hidden="true" />}
                  {ahora && <MapPin className="size-3.5" aria-hidden="true" />}
                  {t(`${textos}.${e}`)}
                  {ahora && <span className="sr-only"> ({t('mapa.estas_aca')})</span>}
                </span>
              </li>
            )
          })}
        </ol>
      )}
      {(sigue || quien || acciones) && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-secondary p-3 text-secondary-foreground">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold uppercase tracking-wide opacity-70">{t('mapa.que_sigue')}</p>
            {sigue && <p className="font-semibold">{sigue}</p>}
            <p className="text-sm">
              {quien && <>{t('mapa.actua', { quien })}</>}
              {quien && fecha && ' · '}
              {fecha && <span className={cn(vencido && 'font-semibold text-error')}>
                {t(vencido ? 'mapa.vencio' : 'mapa.vence', { fecha: formatoFecha(fecha) })}
              </span>}
            </p>
          </div>
          {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
        </div>
      )}
    </section>
  )
}
