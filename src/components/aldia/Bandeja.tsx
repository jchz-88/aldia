import { Check, ClipboardCopy } from 'lucide-react'
import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import type { Marca } from '@/features/acciones/reglas'
import { aTsv } from '@/features/acciones/reglas'
import { t } from '@/i18n'
import { cn } from '@/lib/utils'

/** Piezas comunes de las bandejas (§17.1): fila clickeable con marca de vencimiento y copiar a Excel. */

const bordes: Record<NonNullable<Marca>, string> = {
  vencido: 'border-l-error',
  pronto: 'border-l-advertencia',
  en_curso: 'border-l-petroleo-300',
}

/** Clases del borde izquierdo según la marca de vencimiento. */
export function claseMarca(marca: Marca): string {
  return cn('border-l-4', marca ? bordes[marca] : 'border-l-transparent')
}

/** Texto accesible de la marca (el color no alcanza solo). */
export function TextoMarca({ marca }: { marca: Marca }) {
  if (!marca) return null
  return <span className="sr-only">{t(`bandeja.marca_${marca}`)}. </span>
}

/** Props para que toda una fila (tr o tarjeta) sea clickeable y accesible con teclado. */
export function filaClickeable(onAbrir: () => void) {
  return {
    role: 'link' as const,
    tabIndex: 0,
    onClick: onAbrir,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onAbrir() }
    },
    className: 'cursor-pointer focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
  }
}

/** Botón «Copiar a Excel»: copia la tabla como texto con tabulaciones. */
export function CopiarExcel({ encabezados, filas }: {
  encabezados: string[]; filas: (string | number | null | undefined)[][]
}) {
  const [copiado, setCopiado] = useState(false)
  return (
    <Button type="button" variant="outline" className="h-11" disabled={filas.length === 0} onClick={async () => {
      await navigator.clipboard.writeText(aTsv(encabezados, filas))
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    }}>
      {copiado ? <Check /> : <ClipboardCopy />} {copiado ? t('bandeja.copiado') : t('bandeja.copiar_excel')}
    </Button>
  )
}

/** Leyenda de las marcas de vencimiento. */
export function LeyendaMarcas({ children }: { children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
      {(['vencido', 'pronto', 'en_curso'] as const).map((m) => (
        <span key={m} className="flex items-center gap-1.5">
          <span className={cn('h-4 w-1 rounded', { vencido: 'bg-error', pronto: 'bg-advertencia', en_curso: 'bg-petroleo-300' }[m])} aria-hidden="true" />
          {t(`bandeja.marca_${m}`)}
        </span>
      ))}
      {children}
    </div>
  )
}
