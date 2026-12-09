import type { ReactNode } from 'react'
import { Label } from '@/components/ui/label'

/** Etiqueta + control + mensaje de error, con ids enlazados para lectores de pantalla. */
export function Campo({ id, etiqueta, error, ayuda, children }: {
  id: string; etiqueta: string; error?: string; ayuda?: string; children: ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{etiqueta}</Label>
      {children}
      {ayuda && !error && <p id={`${id}-ayuda`} className="text-[13px] text-muted-foreground">{ayuda}</p>}
      {error && <p id={`${id}-error`} role="alert" className="text-[13px] font-medium text-error">{error}</p>}
    </div>
  )
}
