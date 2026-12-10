import { Lock } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router'
import { useOrganizacion } from '@/app/organizacion'
import { nivelHabilitado } from '@/features/definicion/reglas'
import { t } from '@/i18n'
import { cn } from '@/lib/utils'

const RUTAS = { 1: 'definicion', 2: 'construccion', 3: 'equipo' } as const
const MODULOS = { 1: 'nivel1', 2: 'nivel2', 3: 'nivel3' } as const

/** Los tres niveles del servicio: candado con motivo si no está habilitado, enlace si se puede entrar. */
export function Niveles({ servicio, estado, actual }: { servicio: string; estado: string; actual: 1 | 2 | 3 }) {
  const o = useOrganizacion()
  const { servicioActual, servicios, elegirServicio } = o
  const niveles = [1, 2, 3] as const
  // Entrar a un servicio por enlace lo deja como servicio actual (menú y selector lo siguen).
  useEffect(() => {
    if (servicioActual?.id !== servicio && servicios.some((x) => x.id === servicio)) elegirServicio(servicio)
  }, [servicio, servicioActual?.id, servicios, elegirServicio])
  return (
    <ol className="mb-4 grid gap-2 sm:grid-cols-3" aria-label={t('nivel1.niveles')}>
      {niveles.map((n) => {
        const h = nivelHabilitado(n, estado)
        const entra = h.habilitado && n !== actual && o.puede(MODULOS[n], 'V', servicio)
        const contenido = <>
          <span className={cn('grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold',
            h.habilitado ? 'bg-petroleo-700 text-white' : 'bg-muted-foreground/20')}>
            {h.habilitado ? n : <Lock className="size-4" aria-hidden="true" />}
          </span>
          <span className="min-w-0">
            <span className="block font-semibold">{t(`nivel1.nivel_${n}`)}</span>
            <span className="block text-[13px]">
              {h.habilitado ? (n === actual ? t('nivel1.estas_aca') : entra ? t('nivel1.ir') : t('nivel1.habilitado')) : t(`nivel1.bloqueo_${h.motivo}`)}
            </span>
          </span>
        </>
        const clase = cn('flex items-start gap-3 rounded-xl border p-3',
          n === actual ? 'border-petroleo-600 bg-card' : h.habilitado ? 'bg-card' : 'bg-muted/60 text-muted-foreground')
        return (
          <li key={n}>
            {entra
              ? <Link to={`/s/${servicio}/${RUTAS[n]}`} className={cn(clase, 'min-h-11 transition-colors hover:border-petroleo-600')}>{contenido}</Link>
              : <div className={clase} aria-current={n === actual ? 'step' : undefined}>{contenido}</div>}
          </li>
        )
      })}
    </ol>
  )
}
