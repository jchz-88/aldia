import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { t } from '@/i18n'

/** Campo de solo lectura con botón para copiar (enlaces de invitación). */
export function Copiar({ valor, etiqueta }: { valor: string; etiqueta: string }) {
  const [copiado, setCopiado] = useState(false)
  return (
    <div className="flex gap-2">
      <Input readOnly value={valor} aria-label={etiqueta} className="h-11 font-mono text-[13px]" onFocus={(e) => e.target.select()} />
      <Button type="button" variant="secondary" className="h-11 px-4" onClick={async () => {
        await navigator.clipboard.writeText(valor)
        setCopiado(true)
        setTimeout(() => setCopiado(false), 2000)
      }}>
        {copiado ? <Check /> : <Copy />} {copiado ? t('comun.copiado') : t('comun.copiar')}
      </Button>
    </div>
  )
}
