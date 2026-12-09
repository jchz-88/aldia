import { Skeleton } from '@/components/ui/skeleton'
import { t } from '@/i18n'

export function Cargando({ filas = 3 }: { filas?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label={t('comun.cargando')}>
      {Array.from({ length: filas }, (_, i) => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}
    </div>
  )
}
