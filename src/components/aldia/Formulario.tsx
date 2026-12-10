import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, type ReactNode } from 'react'
import { Controller, useForm, type Control, type DefaultValues, type FieldValues, type Path, type Resolver } from 'react-hook-form'
import { toast } from 'sonner'
import type { ZodType } from 'zod'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { t } from '@/i18n'
import { mensajeError } from '@/lib/supabase'

/** Piezas comunes de los formularios en diálogo (React Hook Form + Zod). */

const NINGUNO = '__ninguno__'
export type Opcion = { valor: string; texto: string }

export const opcionesDe = (lista: readonly string[], grupo: string): Opcion[] =>
  lista.map((v) => ({ valor: v, texto: t(`${grupo}.${v}`) }))

/** Select de shadcn conectado a React Hook Form; con `ninguno` acepta vacío. */
export function SelectCampo<T extends FieldValues>({ control, name, id, opciones, ninguno }: {
  control: Control<T>; name: Path<T>; id: string; opciones: Opcion[]; ninguno?: string
}) {
  return (
    <Controller control={control} name={name} render={({ field }) => (
      <Select value={field.value || (ninguno ? NINGUNO : '')} onValueChange={(v) => field.onChange(v === NINGUNO ? '' : v)}>
        <SelectTrigger id={id} className="h-11 w-full"><SelectValue placeholder={t('nivel1.elegi')} /></SelectTrigger>
        <SelectContent>
          {ninguno && <SelectItem value={NINGUNO}>{ninguno}</SelectItem>}
          {opciones.map((o) => <SelectItem key={o.valor} value={o.valor}>{o.texto}</SelectItem>)}
        </SelectContent>
      </Select>
    )} />
  )
}

/** Diálogo con formulario validado por Zod que guarda una fila. */
export function DialogoFila<T extends FieldValues>({ abierto, onCerrar, titulo, descripcion, esquema, vacio, inicial, guardar, children }: {
  abierto: boolean; onCerrar: () => void; titulo: string; descripcion?: string
  esquema: ZodType<T>; vacio: T; inicial?: Partial<T>
  guardar: (datos: T) => Promise<unknown>
  children: (f: ReturnType<typeof useForm<T>>) => ReactNode
}) {
  const f = useForm<T>({ resolver: zodResolver(esquema as never) as unknown as Resolver<T>, defaultValues: vacio as DefaultValues<T> })
  useEffect(() => {
    if (abierto) f.reset({ ...vacio, ...inicial } as T)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto])

  return (
    <Dialog open={abierto} onOpenChange={(v) => !v && onCerrar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          {descripcion && <DialogDescription>{descripcion}</DialogDescription>}
        </DialogHeader>
        <form id="form-fila" className="space-y-4" noValidate onSubmit={f.handleSubmit(async (datos) => {
          try {
            await guardar(datos)
            toast.success(t('comun.guardado'))
            onCerrar()
          } catch (e) {
            toast.error(mensajeError(e))
          }
        })}>
          {children(f)}
        </form>
        <DialogFooter>
          <Button variant="outline" className="h-11" onClick={onCerrar}>{t('comun.cancelar')}</Button>
          <Button type="submit" form="form-fila" className="h-11 font-semibold" disabled={f.formState.isSubmitting}>{t('comun.guardar')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Convierte una fila de la base (con nulos y números) en valores de formulario (texto). */
export function aFormulario<T extends object>(fila: object | undefined, vacio: T): Partial<T> | undefined {
  if (!fila) return undefined
  const r: Record<string, unknown> = {}
  for (const k of Object.keys(vacio)) {
    const v = (fila as Record<string, unknown>)[k]
    const base = (vacio as Record<string, unknown>)[k]
    if (Array.isArray(base)) r[k] = Array.isArray(v) ? v.map(String) : []
    else if (typeof base === 'boolean') r[k] = Boolean(v)
    else r[k] = v === null || v === undefined ? '' : String(v)
  }
  return r as Partial<T>
}
