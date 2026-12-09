import type { ReactNode } from 'react'

/** Estado vacío amable. */
export function EstadoVacio({ texto, detalle, accion }: { texto: string; detalle?: string; accion?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed bg-card/60 px-6 py-10 text-center">
      <p className="font-semibold">{texto}</p>
      {detalle && <p className="mt-1 text-sm text-muted-foreground">{detalle}</p>}
      {accion && <div className="mt-4">{accion}</div>}
    </div>
  )
}
