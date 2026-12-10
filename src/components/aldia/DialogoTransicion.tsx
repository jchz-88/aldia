import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { t } from '@/i18n'

/**
 * Confirmación de una transición con comentario. Los textos salen de `<textos>.titulo_<accion>`,
 * `detalle_<accion>` y `confirmar_<accion>`.
 */
export function DialogoTransicion({ accion, textos, obligatorio, onCerrar, onConfirmar, pendiente }: {
  accion: string | null; textos: string; obligatorio: boolean
  onCerrar: () => void; onConfirmar: (comentario: string) => void; pendiente: boolean
}) {
  const [comentario, setComentario] = useState('')
  const faltaComentario = obligatorio && comentario.trim() === ''
  const cerrar = () => { onCerrar(); setComentario('') }
  return (
    <Dialog open={!!accion} onOpenChange={(v) => { if (!v) cerrar() }}>
      <DialogContent className="sm:max-w-lg">
        {accion && <>
          <DialogHeader>
            <DialogTitle>{t(`${textos}.titulo_${accion}`)}</DialogTitle>
            <DialogDescription>{t(`${textos}.detalle_${accion}`)}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="comentario">{obligatorio ? t(`${textos}.comentario_obligatorio_${accion}`) : t('nivel1.circuito.comentario')}</Label>
            <Textarea id="comentario" rows={3} value={comentario} onChange={(e) => setComentario(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" className="h-11" onClick={cerrar}>{t('comun.cancelar')}</Button>
            <Button className="h-11 font-semibold" disabled={pendiente || faltaComentario}
              onClick={() => { onConfirmar(comentario); setComentario('') }}>
              {t(`${textos}.confirmar_${accion}`)}
            </Button>
          </DialogFooter>
        </>}
      </DialogContent>
    </Dialog>
  )
}
