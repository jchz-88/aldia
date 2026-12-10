import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, type ReactNode } from 'react'
import { Controller, useForm, type Control, type DefaultValues, type FieldValues, type Path, type Resolver } from 'react-hook-form'
import { toast } from 'sonner'
import type { ZodType } from 'zod'
import { Campo } from '@/components/aldia/Campo'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { t } from '@/i18n'
import { mensajeError } from '@/lib/supabase'
import { usePersonas } from '@/features/servicios/hooks'
import {
  ansEsquema, ansFila, documentoEsquema, documentoFila, dotacionEsquema, dotacionFila, obligacionEsquema, obligacionFila,
  SENTIDOS, TIPOS_DOC, TIPOS_OBLIGACION, VENTANAS,
  type AnsForm, type DocumentoForm, type DotacionForm, type ObligacionForm,
} from './esquemas'
import { useCatalogo, useGuardarFila } from './hooks'

const NINGUNO = '__ninguno__'
export type Opcion = { valor: string; texto: string }

/** Select de shadcn conectado a React Hook Form; con `ninguno` acepta vacío. */
function SelectCampo<T extends FieldValues>({ control, name, id, opciones, ninguno }: {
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

/** Marco común: diálogo con formulario validado por Zod que guarda una fila de la definición. */
function DialogoFila<T extends FieldValues>({ abierto, onCerrar, titulo, descripcion, esquema, vacio, inicial, guardar, children }: {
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
function aFormulario<T extends object>(fila: object | undefined, vacio: T): Partial<T> | undefined {
  if (!fila) return undefined
  const r: Record<string, unknown> = {}
  for (const k of Object.keys(vacio)) {
    const v = (fila as Record<string, unknown>)[k]
    r[k] = v === null || v === undefined ? '' : String(v)
  }
  return r as Partial<T>
}

/** En una adenda la vigencia desde es obligatoria (igual que app.proteger_definicion). */
const conVigencia = <T extends { vigencia_desde: string }>(esquema: ZodType<T>, soloAdenda: boolean): ZodType<T> =>
  soloAdenda
    ? (esquema as unknown as ZodType<T> & { refine: (f: (v: T) => boolean, o: object) => ZodType<T> })
        .refine((v) => v.vigencia_desde.trim() !== '', { message: t('nivel1.vigencia_obligatoria'), path: ['vigencia_desde'] })
    : esquema

const opcionesDe = (lista: readonly string[], grupo: string): Opcion[] => lista.map((v) => ({ valor: v, texto: t(`${grupo}.${v}`) }))

// --- Documento ---------------------------------------------------------------

const documentoVacio: DocumentoForm = {
  tipo_doc: 'pliego', titulo: '', numero: '', version: '', fecha: '', vigencia_desde: '', vigencia_hasta: '', descripcion: '',
}

export function DocumentoDialogo({ servicio, abierto, onCerrar, fila, soloAdenda }: {
  servicio: string; abierto: boolean; onCerrar: () => void; fila?: { id: string } & object; soloAdenda: boolean
}) {
  const guardar = useGuardarFila('documentos_contractuales', servicio)
  const inicial = aFormulario(fila, documentoVacio) ?? (soloAdenda ? { tipo_doc: 'adenda' as const } : undefined)
  return (
    <DialogoFila abierto={abierto} onCerrar={onCerrar} esquema={conVigencia(documentoEsquema, soloAdenda)} vacio={documentoVacio} inicial={inicial}
      titulo={fila ? t('nivel1.documentos.editar') : t('nivel1.documentos.nuevo')}
      descripcion={soloAdenda ? t('nivel1.solo_adenda') : undefined}
      guardar={(d) => guardar.mutateAsync({ id: fila?.id, fila: documentoFila(d) })}>
      {(f) => {
        const e = f.formState.errors
        return <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="tipo_doc" etiqueta={t('nivel1.documentos.tipo')}>
              <SelectCampo control={f.control} name="tipo_doc" id="tipo_doc"
                opciones={opcionesDe(soloAdenda ? ['adenda'] : TIPOS_DOC, 'nivel1.tipos_doc')} />
            </Campo>
            <Campo id="numero" etiqueta={t('nivel1.documentos.numero')}>
              <Input id="numero" className="h-11" {...f.register('numero')} />
            </Campo>
          </div>
          <Campo id="titulo" etiqueta={t('nivel1.documentos.titulo')} error={e.titulo?.message}>
            <Input id="titulo" className="h-11" {...f.register('titulo')} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="version" etiqueta={t('nivel1.documentos.version')}>
              <Input id="version" className="h-11" {...f.register('version')} />
            </Campo>
            <Campo id="fecha" etiqueta={t('nivel1.documentos.fecha')}>
              <Input id="fecha" type="date" className="h-11" {...f.register('fecha')} />
            </Campo>
            <Campo id="vigencia_desde" etiqueta={t('nivel1.vigencia_desde')} error={e.vigencia_desde?.message}
              ayuda={soloAdenda ? t('nivel1.vigencia_obligatoria') : undefined}>
              <Input id="vigencia_desde" type="date" className="h-11" {...f.register('vigencia_desde')} />
            </Campo>
            <Campo id="vigencia_hasta" etiqueta={t('nivel1.vigencia_hasta')} error={e.vigencia_hasta?.message}>
              <Input id="vigencia_hasta" type="date" className="h-11" {...f.register('vigencia_hasta')} />
            </Campo>
          </div>
          <Campo id="descripcion" etiqueta={t('nivel1.documentos.descripcion')}>
            <Textarea id="descripcion" rows={3} {...f.register('descripcion')} />
          </Campo>
        </>
      }}
    </DialogoFila>
  )
}

// --- Obligación --------------------------------------------------------------

const obligacionVacia: ObligacionForm = {
  tipo_obligacion: 'ans', descripcion: '', documento_id: '', referencia: '', vigencia_desde: '', vigencia_hasta: '',
  frecuencia: '', responsable_id: '',
}

export function ObligacionDialogo({ servicio, abierto, onCerrar, fila, documentos, soloAdenda }: {
  servicio: string; abierto: boolean; onCerrar: () => void; fila?: { id: string } & object
  documentos: Opcion[]; soloAdenda: boolean
}) {
  const guardar = useGuardarFila('obligaciones', servicio)
  const personas = usePersonas()
  const opcionesPersonas = (personas.data ?? []).filter((p) => p.membresia_activa)
    .map((p) => ({ valor: p.id, texto: p.nombre || p.correo }))
  return (
    <DialogoFila abierto={abierto} onCerrar={onCerrar} esquema={conVigencia(obligacionEsquema, soloAdenda)} vacio={obligacionVacia}
      inicial={aFormulario(fila, obligacionVacia)}
      titulo={fila ? t('nivel1.obligaciones.editar') : t('nivel1.obligaciones.nueva')}
      descripcion={soloAdenda ? t('nivel1.solo_adenda') : undefined}
      guardar={(o) => guardar.mutateAsync({ id: fila?.id, fila: obligacionFila(o) })}>
      {(f) => {
        const e = f.formState.errors
        return <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="tipo_obligacion" etiqueta={t('nivel1.obligaciones.tipo')}>
              <SelectCampo control={f.control} name="tipo_obligacion" id="tipo_obligacion"
                opciones={opcionesDe(TIPOS_OBLIGACION, 'nivel1.tipos_obligacion')} />
            </Campo>
            <Campo id="documento_id" etiqueta={t('nivel1.obligaciones.documento')}>
              <SelectCampo control={f.control} name="documento_id" id="documento_id" opciones={documentos}
                ninguno={soloAdenda ? undefined : t('nivel1.obligaciones.sin_documento')} />
            </Campo>
          </div>
          <Campo id="descripcion" etiqueta={t('nivel1.obligaciones.descripcion')} error={e.descripcion?.message}>
            <Textarea id="descripcion" rows={3} {...f.register('descripcion')} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="referencia" etiqueta={t('nivel1.obligaciones.referencia')} ayuda={t('nivel1.obligaciones.referencia_ayuda')}>
              <Input id="referencia" className="h-11" {...f.register('referencia')} />
            </Campo>
            <Campo id="frecuencia" etiqueta={t('nivel1.obligaciones.frecuencia')}>
              <Input id="frecuencia" className="h-11" {...f.register('frecuencia')} />
            </Campo>
            <Campo id="vigencia_desde" etiqueta={t('nivel1.vigencia_desde')} error={e.vigencia_desde?.message}
              ayuda={soloAdenda ? t('nivel1.vigencia_obligatoria') : undefined}>
              <Input id="vigencia_desde" type="date" className="h-11" {...f.register('vigencia_desde')} />
            </Campo>
            <Campo id="vigencia_hasta" etiqueta={t('nivel1.vigencia_hasta')} error={e.vigencia_hasta?.message}>
              <Input id="vigencia_hasta" type="date" className="h-11" {...f.register('vigencia_hasta')} />
            </Campo>
          </div>
          <Campo id="responsable_id" etiqueta={t('nivel1.obligaciones.responsable')}>
            <SelectCampo control={f.control} name="responsable_id" id="responsable_id" opciones={opcionesPersonas}
              ninguno={t('nivel1.obligaciones.sin_responsable')} />
          </Campo>
        </>
      }}
    </DialogoFila>
  )
}

// --- ANS ---------------------------------------------------------------------

const ansVacio: AnsForm = {
  obligacion_id: '', nombre: '', metrica: '', prioridad: '', meta: '', sentido: 'mayor_igual', unidad: '%',
  ventana: 'mensual', regla_penalidad: '',
}

export function AnsDialogo({ servicio, abierto, onCerrar, fila, obligaciones }: {
  servicio: string; abierto: boolean; onCerrar: () => void; fila?: { id: string } & object; obligaciones: Opcion[]
}) {
  const guardar = useGuardarFila('ans', servicio)
  const metricas = useCatalogo('metrica_ans')
  const prioridades = useCatalogo('prioridad')
  const aOpciones = (l?: string[]) => (l ?? []).map((v) => ({ valor: v, texto: v }))
  const inicial = aFormulario(fila, ansVacio) ?? (obligaciones.length === 1 ? { obligacion_id: obligaciones[0].valor } : undefined)
  return (
    <DialogoFila abierto={abierto} onCerrar={onCerrar} esquema={ansEsquema} vacio={ansVacio} inicial={inicial}
      titulo={fila ? t('nivel1.ans.editar') : t('nivel1.ans.nuevo')}
      guardar={(a) => guardar.mutateAsync({ id: fila?.id, fila: ansFila(a) })}>
      {(f) => {
        const e = f.formState.errors
        return <>
          <Campo id="obligacion_id" etiqueta={t('nivel1.ans.obligacion')} error={e.obligacion_id?.message}>
            <SelectCampo control={f.control} name="obligacion_id" id="obligacion_id" opciones={obligaciones} />
          </Campo>
          <Campo id="nombre" etiqueta={t('nivel1.ans.nombre')} error={e.nombre?.message}>
            <Input id="nombre" className="h-11" {...f.register('nombre')} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="metrica" etiqueta={t('nivel1.ans.metrica')} error={e.metrica?.message}>
              <SelectCampo control={f.control} name="metrica" id="metrica" opciones={aOpciones(metricas.data)} />
            </Campo>
            <Campo id="prioridad" etiqueta={t('nivel1.ans.prioridad')}>
              <SelectCampo control={f.control} name="prioridad" id="prioridad" opciones={aOpciones(prioridades.data)}
                ninguno={t('nivel1.ans.todas')} />
            </Campo>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Campo id="sentido" etiqueta={t('nivel1.ans.sentido')}>
              <SelectCampo control={f.control} name="sentido" id="sentido" opciones={opcionesDe(SENTIDOS, 'nivel1.sentidos')} />
            </Campo>
            <Campo id="meta" etiqueta={t('nivel1.ans.meta')} error={e.meta?.message}>
              <Input id="meta" inputMode="decimal" className="h-11" {...f.register('meta')} />
            </Campo>
            <Campo id="unidad" etiqueta={t('nivel1.ans.unidad')} error={e.unidad?.message}>
              <Input id="unidad" className="h-11" {...f.register('unidad')} />
            </Campo>
          </div>
          <Campo id="ventana" etiqueta={t('nivel1.ans.ventana')}>
            <SelectCampo control={f.control} name="ventana" id="ventana" opciones={opcionesDe(VENTANAS, 'nivel1.ventanas')} />
          </Campo>
          <Campo id="regla_penalidad" etiqueta={t('nivel1.ans.penalidad')} ayuda={t('nivel1.ans.penalidad_ayuda')}>
            <Textarea id="regla_penalidad" rows={2} {...f.register('regla_penalidad')} />
          </Campo>
        </>
      }}
    </DialogoFila>
  )
}

// --- Dotación ----------------------------------------------------------------

const dotacionVacia: DotacionForm = { obligacion_id: '', puesto_nombre: '', cantidad: '', turno: '', certificacion_exigida: '' }

export function DotacionDialogo({ servicio, abierto, onCerrar, fila, obligaciones }: {
  servicio: string; abierto: boolean; onCerrar: () => void; fila?: { id: string } & object; obligaciones: Opcion[]
}) {
  const guardar = useGuardarFila('requisitos_dotacion', servicio)
  const inicial = aFormulario(fila, dotacionVacia) ?? (obligaciones.length === 1 ? { obligacion_id: obligaciones[0].valor } : undefined)
  return (
    <DialogoFila abierto={abierto} onCerrar={onCerrar} esquema={dotacionEsquema} vacio={dotacionVacia} inicial={inicial}
      titulo={fila ? t('nivel1.dotacion.editar') : t('nivel1.dotacion.nueva')}
      guardar={(d) => guardar.mutateAsync({ id: fila?.id, fila: dotacionFila(d) })}>
      {(f) => {
        const e = f.formState.errors
        return <>
          <Campo id="obligacion_id" etiqueta={t('nivel1.dotacion.obligacion')} error={e.obligacion_id?.message}>
            <SelectCampo control={f.control} name="obligacion_id" id="obligacion_id" opciones={obligaciones} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
            <Campo id="puesto_nombre" etiqueta={t('nivel1.dotacion.puesto')} error={e.puesto_nombre?.message}>
              <Input id="puesto_nombre" className="h-11" {...f.register('puesto_nombre')} />
            </Campo>
            <Campo id="cantidad" etiqueta={t('nivel1.dotacion.cantidad')} error={e.cantidad?.message}>
              <Input id="cantidad" inputMode="numeric" className="h-11" {...f.register('cantidad')} />
            </Campo>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="turno" etiqueta={t('nivel1.dotacion.turno')}>
              <Input id="turno" className="h-11" {...f.register('turno')} />
            </Campo>
            <Campo id="certificacion_exigida" etiqueta={t('nivel1.dotacion.certificacion')}>
              <Input id="certificacion_exigida" className="h-11" {...f.register('certificacion_exigida')} />
            </Campo>
          </div>
        </>
      }}
    </DialogoFila>
  )
}
