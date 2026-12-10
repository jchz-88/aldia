import { CheckCircle2, CircleAlert, Pencil } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { t } from '@/i18n'
import { cn } from '@/lib/utils'

/** Piezas comunes de las fichas por nivel (definición, construcción, equipo, persona). */

export const tarjeta = 'rounded-xl bg-card p-4 shadow-sm md:p-5'

export function Seccion({ titulo, ayuda, accion, children, className }: {
  titulo: string; ayuda?: string; accion?: ReactNode; children: ReactNode; className?: string
}) {
  return (
    <section className={cn(tarjeta, className)}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">{titulo}</h2>
          {ayuda && <p className="text-sm text-muted-foreground">{ayuda}</p>}
        </div>
        {accion}
      </div>
      {children}
    </section>
  )
}

export function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[13px] font-semibold text-muted-foreground">{etiqueta}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  )
}

export function Fila({ inactiva, children, acciones }: { inactiva: boolean; children: ReactNode; acciones?: ReactNode }) {
  return (
    <li className={cn('flex flex-wrap items-start justify-between gap-2 py-3', inactiva && 'opacity-60')}>
      <div className="min-w-0 flex-1">{children}</div>
      {acciones}
    </li>
  )
}

/** Editar y dar de baja o reactivar una fila (baja lógica). */
export function AccionesFila({ editable, activo, onEditar, onActivar }: {
  editable: boolean; activo: boolean; onEditar?: () => void; onActivar?: (activo: boolean) => void
}) {
  if (!editable) return null
  return (
    <div className="flex gap-1">
      {activo && onEditar && <Button variant="ghost" className="h-11" onClick={onEditar}><Pencil /> {t('comun.editar')}</Button>}
      {onActivar && (
        <Button variant="ghost" className="h-11" onClick={() => onActivar(!activo)}>{activo ? t('comun.dar_de_baja') : t('comun.reactivar')}</Button>
      )}
    </div>
  )
}

export type ItemChecklist = { clave: string; ok: boolean; detalle?: string | null }

/** Lista de condiciones de una compuerta con ✓ / ✗ (viene de app.checklist_n2 / n3). */
export function Checklist({ items, textos }: { items: ItemChecklist[]; textos: string }) {
  return (
    <ul className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
      {items.map((i) => (
        <li key={i.clave} className="flex items-start gap-2">
          {i.ok
            ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden="true" />
            : <CircleAlert className="mt-0.5 size-4 shrink-0 text-error" aria-hidden="true" />}
          <span>
            <span className="sr-only">{i.ok ? t('comun.cumplido') : t('comun.pendiente')}: </span>
            <span className={cn(!i.ok && 'font-semibold')}>{t(`${textos}.${i.clave}`)}</span>
            {!i.ok && i.detalle && <span className="block text-muted-foreground">{i.detalle}</span>}
          </span>
        </li>
      ))}
    </ul>
  )
}
