import { ArrowRight, CheckCircle2, FileDown, Pencil, Plus, ShieldCheck, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { Cargando } from '@/components/aldia/Cargando'
import { Campo } from '@/components/aldia/Campo'
import { ChipEstado } from '@/components/aldia/ChipEstado'
import { DialogoTransicion } from '@/components/aldia/DialogoTransicion'
import { EstadoVacio } from '@/components/aldia/EstadoVacio'
import { Checklist, Dato, Seccion } from '@/components/aldia/Ficha'
import { DialogoFila, opcionesDe, SelectCampo, aFormulario } from '@/components/aldia/Formulario'
import { Hero } from '@/components/aldia/Hero'
import { MapaEtapas } from '@/components/aldia/MapaEtapas'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useOrganizacion, useSincronizarServicio } from '@/app/organizacion'
import { t } from '@/i18n'
import { formatoFecha, formatoFechaHora } from '@/lib/fechas'
import { mensajeError } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { EstadoAccion } from './Acciones'
import {
  useAbrirAdjunto, useAccion, useAccionTransicion, useActualizarTarea, useBajaTarea, useChecklistAccion,
  useEventoDeAccion, useGenerarPdf, useGuardarAccion, useGuardarTarea, useHistorial, useOpcionesResponsables, useTareas, type Accion, type Tarea,
} from './hooks'
import {
  editableAccion, ETAPAS_ACCION, llevaAccion, METODOS_ANALISIS, pasosAccion, planEditable, queSigue, quienActua,
  RAMAS_ISHIKAWA, TIPOS_ACCION, type Analisis, type Ctx, type Paso,
} from './reglas'

const alError = { onError: (e: unknown) => toast.error(mensajeError(e)) }

export function FichaAccion() {
  const { id = '', aid = '' } = useParams()
  const o = useOrganizacion()
  const accion = useAccion(aid)
  const tareas = useTareas(aid)
  const personas = useOpcionesResponsables(id)
  useSincronizarServicio(id)

  if (accion.isPending || tareas.isPending) return <Cargando />
  const a = accion.data
  if (!a) return <EstadoVacio texto={t('acciones.no_encontrada')} detalle={t('acciones.no_encontrada_detalle')} />

  const ctx: Ctx = { yo: o.usuario?.id, gestiona: o.puede('acciones', 'G', a.servicio_id), aprueba: o.puede('acciones', 'A', a.servicio_id) }
  const nombre = (uid: string | null) => personas.find((p) => p.valor === uid)?.texto ?? '—'
  const listaTareas = tareas.data ?? []

  return (
    <>
      <Hero titulo={a.titulo} subtitulo={`${a.codigo} · ${t(`tipos_accion.${a.tipo_accion}`)}`}
        acciones={<EstadoAccion a={a} />} />
      <Mapa a={a} tareas={listaTareas} ctx={ctx} nombre={nombre} />
      <Tabs defaultValue={a.estado === 'en_ejecucion' ? 'plan' : a.estado === 'en_verificacion' || a.estado === 'cerrada' ? 'verificacion' : 'analisis'}>
        <div className="mb-4 overflow-x-auto overflow-y-hidden">
          <TabsList className="h-auto">
            {(['origen', 'analisis', 'plan', 'verificacion', 'historial'] as const).map((p) => (
              <TabsTrigger key={p} value={p} className="min-h-9 px-3">{t(`acciones.pestanas.${p}`)}</TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent value="origen"><Origen a={a} ctx={ctx} nombre={nombre} /></TabsContent>
        <TabsContent value="analisis"><AnalisisGuiado a={a} ctx={ctx} /></TabsContent>
        <TabsContent value="plan"><Plan a={a} tareas={listaTareas} ctx={ctx} nombre={nombre} /></TabsContent>
        <TabsContent value="verificacion"><Verificacion a={a} ctx={ctx} nombre={nombre} /></TabsContent>
        <TabsContent value="historial"><Historial entidad="acciones" id={a.id} /></TabsContent>
      </Tabs>
    </>
  )
}

// --- Mapa de etapas, «Qué sigue» y pasos ----------------------------------------------

const ICONOS: Record<Paso, typeof ArrowRight> = {
  iniciar_analisis: ArrowRight, pasar_a_ejecucion: ArrowRight, pasar_a_verificacion: ArrowRight,
  verificar: ShieldCheck, cancelar: XCircle,
}

function Mapa({ a, tareas, ctx, nombre }: { a: Accion; tareas: Tarea[]; ctx: Ctx; nombre: (u: string | null) => string }) {
  const transicion = useAccionTransicion()
  const checklist = useChecklistAccion(a.id, a.estado)
  const [dialogo, setDialogo] = useState<Paso | null>(null)
  const pasos = pasosAccion(a, tareas, ctx)
  const sigue = queSigue(a)
  const quien = quienActua(a.estado)
  const textoQuien = quien === 'responsable' ? (a.responsable_nombre ?? nombre(a.responsable_id)) : quien === 'calidad' ? t('acciones.quien_calidad') : null
  const falta = checklist.data?.some((i) => !i.ok)

  const confirmar = (paso: Paso, comentario: string) =>
    transicion.mutate({ accion: a.id, paso, datos: comentario ? { comentario } : {} }, {
      ...alError, onSuccess: () => { toast.success(t(`acciones.hecho_${paso}`)); setDialogo(null) },
    })

  return (
    <>
      <MapaEtapas etapas={ETAPAS_ACCION} actual={a.estado} textos="estados_accion"
        quien={textoQuien} sigue={t(`acciones.sigue.${sigue.clave}`)} fecha={sigue.fecha} vencido={!!a.vencida}
        aparte={<p className="font-semibold text-muted-foreground">{t('acciones.cancelada_aparte', { motivo: a.motivo_cancelacion ?? '' })}</p>}
        acciones={pasos.map((p) => {
          const Icono = ICONOS[p]
          return (
            <Button key={p} variant={p === 'cancelar' ? 'outline' : 'default'} className="h-11 font-semibold"
              disabled={transicion.isPending || (falta && p.startsWith('pasar_a'))} onClick={() => setDialogo(p)}>
              <Icono /> {t(`acciones.pasos.${p}`)}
            </Button>
          )
        })} />
      {checklist.data && checklist.data.length > 0 && (
        <section className="-mt-3 mb-6 rounded-xl bg-card p-4 shadow-sm">
          <p className="font-semibold">{t(`acciones.checklist.titulo_${a.estado}`)}</p>
          <Checklist items={checklist.data} textos="acciones.checklist" />
        </section>
      )}
      <DialogoTransicion accion={dialogo === 'verificar' ? null : dialogo} textos="acciones.dialogo"
        obligatorio={dialogo === 'cancelar'} pendiente={transicion.isPending}
        onCerrar={() => setDialogo(null)} onConfirmar={(c) => dialogo && confirmar(dialogo, c)} />
      <DialogoVerificar a={a} abierto={dialogo === 'verificar'} onCerrar={() => setDialogo(null)} />
    </>
  )
}

function DialogoVerificar({ a, abierto, onCerrar }: { a: Accion; abierto: boolean; onCerrar: () => void }) {
  const transicion = useAccionTransicion()
  const pdf = useGenerarPdf()
  const [eficaz, setEficaz] = useState<boolean | null>(null)
  const [comentario, setComentario] = useState('')
  const cerrar = () => { setEficaz(null); setComentario(''); onCerrar() }
  return (
    <Dialog open={abierto} onOpenChange={(v) => !v && cerrar()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('acciones.verificar.titulo')}</DialogTitle>
          <DialogDescription>{t('acciones.verificar.detalle', { metodo: a.metodo_verificacion ?? '—' })}</DialogDescription>
        </DialogHeader>
        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="mb-2 text-sm font-semibold">{t('acciones.verificar.pregunta')}</legend>
          {[true, false].map((v) => (
            <Button key={String(v)} type="button" variant={eficaz === v ? 'default' : 'outline'} aria-pressed={eficaz === v}
              className="h-auto min-h-11 justify-start whitespace-normal py-2 text-left" onClick={() => setEficaz(v)}>
              {v ? <CheckCircle2 /> : <XCircle />}
              <span><span className="block font-semibold">{t(v ? 'acciones.verificar.eficaz' : 'acciones.verificar.no_eficaz')}</span>
                <span className="block text-[13px] opacity-80">{t(v ? 'acciones.verificar.eficaz_ayuda' : 'acciones.verificar.no_eficaz_ayuda', { ronda: a.ronda + 1 })}</span></span>
            </Button>
          ))}
        </fieldset>
        <div className="space-y-1.5">
          <Label htmlFor="ver-comentario">{t('acciones.verificar.evidencia')}</Label>
          <Textarea id="ver-comentario" rows={3} value={comentario} onChange={(e) => setComentario(e.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="outline" className="h-11" onClick={cerrar}>{t('comun.cancelar')}</Button>
          <Button className="h-11 font-semibold" disabled={eficaz === null || !comentario.trim() || transicion.isPending}
            onClick={() => transicion.mutate({ accion: a.id, paso: 'verificar', datos: { eficaz, comentario } }, {
              ...alError,
              onSuccess: () => {
                toast.success(t(eficaz ? 'acciones.hecho_cerrada' : 'acciones.hecho_reabierta'))
                if (eficaz) pdf.mutate(a.id, { onError: () => toast.error(t('acciones.pdf.error')) })
                cerrar()
              },
            })}>
            {t('acciones.verificar.confirmar')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// --- Origen y datos ----------------------------------------------------------------

const esquemaDatos = z.object({
  titulo: z.string().trim().min(1, t('comun.obligatorio')),
  descripcion: z.string().trim().min(1, t('comun.obligatorio')),
  contencion: z.string(),
  tipo_accion: z.string().min(1),
  responsable_id: z.string(),
})
type Datos = z.infer<typeof esquemaDatos>
const VACIO_DATOS: Datos = { titulo: '', descripcion: '', contencion: '', tipo_accion: 'correctiva', responsable_id: '' }

function Origen({ a, ctx, nombre }: { a: Accion; ctx: Ctx; nombre: (u: string | null) => string }) {
  const evento = useEventoDeAccion(a.origen === 'evento' ? a.origen_id : null)
  const guardar = useGuardarAccion(a.id)
  const personas = useOpcionesResponsables(a.servicio_id)
  const [editar, setEditar] = useState(false)
  const edita = llevaAccion(a, ctx) && editableAccion(a.estado) === 'todo'
  const e = evento.data

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Seccion titulo={t('acciones.origen.titulo')}>
        <dl className="grid gap-3">
          <Dato etiqueta={t('acciones.campos.origen')}>{t(`origenes.${a.origen}`)}</Dato>
          {e && <>
            <Dato etiqueta={t('acciones.origen.evento')}>
              <Link className="font-semibold text-petroleo-700 underline-offset-2 hover:underline" to={`/s/${a.servicio_id}/eventos?evento=${e.id}`}>
                {e.codigo} · {e.tipo_evento}
              </Link>
            </Dato>
            <Dato etiqueta={t('eventos.campos.fecha')}>{formatoFechaHora(e.fecha_ocurrencia)}</Dato>
            <Dato etiqueta={t('eventos.reporto')}>{e.reportante?.nombre || e.reportante?.correo || '—'}</Dato>
            <Dato etiqueta={t('eventos.clasificacion')}>{e.clasificacion} · {t(`gravedad.${e.gravedad}`)}</Dato>
            {e.ticket && <Dato etiqueta={t('eventos.campos.ticket')}>{e.ticket}</Dato>}
          </>}
        </dl>
      </Seccion>
      <Seccion titulo={t('acciones.datos.titulo')}
        accion={edita && <Button variant="ghost" className="h-11" onClick={() => setEditar(true)}><Pencil /> {t('comun.editar')}</Button>}>
        <dl className="grid gap-3">
          <Dato etiqueta={t('acciones.campos.descripcion')}><p className="whitespace-pre-line">{a.descripcion}</p></Dato>
          <Dato etiqueta={t('acciones.campos.contencion')}>{a.contencion || '—'}</Dato>
          <Dato etiqueta={t('acciones.campos.responsable')}>{(a.responsable_nombre ?? nombre(a.responsable_id))}</Dato>
          <Dato etiqueta={t('acciones.campos.creada')}>{formatoFecha(a.creado_en)}</Dato>
        </dl>
      </Seccion>
      <DialogoFila abierto={editar} onCerrar={() => setEditar(false)} titulo={t('acciones.datos.editar')}
        esquema={esquemaDatos} vacio={VACIO_DATOS} inicial={aFormulario(a, VACIO_DATOS)}
        guardar={(d) => guardar.mutateAsync({
          titulo: d.titulo, descripcion: d.descripcion, contencion: d.contencion || null, tipo_accion: d.tipo_accion,
          ...(ctx.gestiona ? { responsable_id: d.responsable_id || null } : {}),
        })}>
        {(f) => <>
          <Campo id="dat-titulo" etiqueta={t('acciones.campos.titulo')} error={f.formState.errors.titulo?.message}>
            <Input id="dat-titulo" className="h-11" {...f.register('titulo')} />
          </Campo>
          <Campo id="dat-desc" etiqueta={t('acciones.campos.descripcion')} error={f.formState.errors.descripcion?.message}>
            <Textarea id="dat-desc" rows={3} {...f.register('descripcion')} />
          </Campo>
          <Campo id="dat-cont" etiqueta={t('acciones.campos.contencion')}>
            <Textarea id="dat-cont" rows={2} {...f.register('contencion')} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="dat-tipo" etiqueta={t('acciones.campos.tipo')}>
              <SelectCampo control={f.control} name="tipo_accion" id="dat-tipo" opciones={opcionesDe(TIPOS_ACCION, 'tipos_accion')} />
            </Campo>
            {ctx.gestiona && (
              <Campo id="dat-resp" etiqueta={t('acciones.campos.responsable')}>
                <SelectCampo control={f.control} name="responsable_id" id="dat-resp" opciones={personas} />
              </Campo>
            )}
          </div>
        </>}
      </DialogoFila>
    </div>
  )
}

// --- Análisis guiado (5 porqués, Ishikawa o libre) ---------------------------------------

function AnalisisGuiado({ a, ctx }: { a: Accion; ctx: Ctx }) {
  const guardar = useGuardarAccion(a.id)
  const edita = llevaAccion(a, ctx) && editableAccion(a.estado) === 'todo'
  const inicial = (a.analisis ?? {}) as Analisis
  const [metodo, setMetodo] = useState<string>(a.metodo_analisis ?? 'cinco_porques')
  const [analisis, setAnalisis] = useState<Analisis>(inicial)
  const [causa, setCausa] = useState(a.causa_raiz ?? '')
  useEffect(() => {
    setMetodo(a.metodo_analisis ?? 'cinco_porques'); setAnalisis((a.analisis ?? {}) as Analisis); setCausa(a.causa_raiz ?? '')
  }, [a.metodo_analisis, a.analisis, a.causa_raiz])

  const porques = [...(analisis.porques ?? []), '', '', '', '', ''].slice(0, 5)
  const cambiado = metodo !== (a.metodo_analisis ?? 'cinco_porques') || JSON.stringify(analisis) !== JSON.stringify(inicial)
    || causa !== (a.causa_raiz ?? '')

  if (!edita) {
    return (
      <Seccion titulo={t('acciones.analisis.titulo')}>
        {!a.metodo_analisis ? <EstadoVacio texto={t('acciones.analisis.vacio')} /> : (
          <dl className="grid gap-3">
            <Dato etiqueta={t('acciones.analisis.metodo')}>{t(`metodos_analisis.${a.metodo_analisis}`)}</Dato>
            {a.metodo_analisis === 'cinco_porques' && (inicial.porques ?? []).filter(Boolean).map((p, i) => (
              <Dato key={i} etiqueta={t('acciones.analisis.porque_n', { n: i + 1 })}>{p}</Dato>
            ))}
            {a.metodo_analisis === 'ishikawa' && RAMAS_ISHIKAWA.map((r) => (inicial.ishikawa?.[r] ?? []).length > 0 && (
              <Dato key={r} etiqueta={t(`ishikawa.${r}`)}>{inicial.ishikawa![r]!.join(' · ')}</Dato>
            ))}
            {a.metodo_analisis === 'libre' && <Dato etiqueta={t('acciones.analisis.libre')}><p className="whitespace-pre-line">{inicial.libre}</p></Dato>}
            <Dato etiqueta={t('acciones.analisis.causa')}><p className="font-semibold">{a.causa_raiz || '—'}</p></Dato>
          </dl>
        )}
      </Seccion>
    )
  }

  return (
    <Seccion titulo={t('acciones.analisis.titulo')} ayuda={t('acciones.analisis.ayuda')}>
      <div className="space-y-5">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t('acciones.analisis.metodo')}</legend>
          <div className="flex flex-wrap gap-2">
            {METODOS_ANALISIS.map((m) => (
              <Button key={m} type="button" variant={metodo === m ? 'default' : 'outline'} aria-pressed={metodo === m}
                className="h-11" onClick={() => setMetodo(m)}>{t(`metodos_analisis.${m}`)}</Button>
            ))}
          </div>
        </fieldset>

        {metodo === 'cinco_porques' && (
          <ol className="space-y-2">
            {porques.map((p, i) => (
              <li key={i} className="grid gap-1.5" style={{ paddingLeft: `${i * 0.75}rem` }}>
                <Label htmlFor={`porque-${i}`}>{t('acciones.analisis.porque_n', { n: i + 1 })}</Label>
                <Input id={`porque-${i}`} className="h-11" value={p}
                  placeholder={i === 0 ? t('acciones.analisis.porque_ayuda') : ''}
                  onChange={(e) => { const n = [...porques]; n[i] = e.target.value; setAnalisis({ ...analisis, porques: n }) }} />
              </li>
            ))}
          </ol>
        )}

        {metodo === 'ishikawa' && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {RAMAS_ISHIKAWA.map((r) => (
              <div key={r} className="grid gap-1.5">
                <Label htmlFor={`ish-${r}`}>{t(`ishikawa.${r}`)}</Label>
                <Textarea id={`ish-${r}`} rows={3} placeholder={t('acciones.analisis.ishikawa_ayuda')}
                  value={(analisis.ishikawa?.[r] ?? []).join('\n')}
                  onChange={(e) => setAnalisis({ ...analisis, ishikawa: { ...analisis.ishikawa, [r]: e.target.value.split('\n') } })} />
              </div>
            ))}
          </div>
        )}

        {metodo === 'libre' && (
          <div className="grid gap-1.5">
            <Label htmlFor="an-libre">{t('acciones.analisis.libre')}</Label>
            <Textarea id="an-libre" rows={5} value={analisis.libre ?? ''} onChange={(e) => setAnalisis({ ...analisis, libre: e.target.value })} />
          </div>
        )}

        <div className="grid gap-1.5">
          <Label htmlFor="an-causa">{t('acciones.analisis.causa')}</Label>
          <Textarea id="an-causa" rows={2} value={causa} onChange={(e) => setCausa(e.target.value)} />
          <p className="text-[13px] text-muted-foreground">{t('acciones.analisis.causa_ayuda')}</p>
        </div>

        <Button className="h-11 font-semibold" disabled={!cambiado || guardar.isPending}
          onClick={() => {
            const limpio: Analisis = {
              ...(analisis.porques ? { porques: analisis.porques.map((x) => x.trim()) } : {}),
              ...(analisis.ishikawa ? { ishikawa: Object.fromEntries(Object.entries(analisis.ishikawa)
                .map(([k, v]) => [k, (v ?? []).map((x) => x.trim()).filter(Boolean)])) } : {}),
              ...(analisis.libre ? { libre: analisis.libre.trim() } : {}),
            }
            guardar.mutate({ metodo_analisis: metodo, analisis: limpio, causa_raiz: causa.trim() || null },
              { ...alError, onSuccess: () => toast.success(t('comun.guardado')) })
          }}>
          {t('acciones.analisis.guardar')}
        </Button>
      </div>
    </Seccion>
  )
}

// --- Plan: tareas, fecha del plan y cómo se verifica ------------------------------------

const esquemaTarea = z.object({
  titulo: z.string().trim().min(1, t('comun.obligatorio')),
  descripcion: z.string(),
  responsable_id: z.string().min(1, t('comun.obligatorio')),
  fecha_limite: z.string().min(1, t('comun.obligatorio')),
})
type DatosTareaForm = z.infer<typeof esquemaTarea>
const VACIA_TAREA: DatosTareaForm = { titulo: '', descripcion: '', responsable_id: '', fecha_limite: '' }

function Plan({ a, tareas, ctx, nombre }: { a: Accion; tareas: Tarea[]; ctx: Ctx; nombre: (u: string | null) => string }) {
  const guardarTarea = useGuardarTarea(a)
  const baja = useBajaTarea()
  const actualizar = useActualizarTarea()
  const personas = useOpcionesResponsables(a.servicio_id)
  const [dialogo, setDialogo] = useState<{ tarea?: Tarea } | null>(null)
  const [avance, setAvance] = useState<Tarea | null>(null)
  const arma = llevaAccion(a, ctx) && planEditable(a.estado)
  const enEjecucion = a.estado === 'en_ejecucion'
  const activas = tareas.filter((x) => x.activo)

  return (
    <div className="space-y-4">
      <FechasPlan a={a} ctx={ctx} />
      <Seccion titulo={t('acciones.plan.titulo')} ayuda={t('acciones.plan.ayuda')}
        accion={arma && <Button className="h-11 font-semibold" onClick={() => setDialogo({})}><Plus /> {t('acciones.plan.nueva')}</Button>}>
        {activas.length === 0 ? <EstadoVacio texto={t('acciones.plan.vacio')} /> : (
          <ul className="divide-y">
            {tareas.map((x) => {
              const mueve = enEjecucion && x.activo && (x.responsable_id === ctx.yo || llevaAccion(a, ctx))
              return (
                <li key={x.id} className={cn('flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between', !x.activo && 'opacity-60')}>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{x.titulo}</p>
                    {x.descripcion && <p className="text-sm text-muted-foreground">{x.descripcion}</p>}
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                      <ChipEstado estado={x.estado} texto={t(`estados_tarea.${x.estado}`)} />
                      {x.vencida && <ChipEstado tono="error" texto={t('acciones.vencida')} />}
                      {a.ronda > 1 && <span className="text-muted-foreground">{t('acciones.ronda', { n: x.ronda })}</span>}
                      <span>{(x.responsable_nombre ?? nombre(x.responsable_id))}</span>
                      <span className={cn(x.vencida && 'font-semibold text-error')}>{t('acciones.plan.limite', { fecha: formatoFecha(x.fecha_limite) })}</span>
                    </p>
                    <div className="mt-2 h-2 max-w-xs overflow-hidden rounded-full bg-muted" role="progressbar"
                      aria-valuenow={x.avance} aria-valuemin={0} aria-valuemax={100} aria-label={t('acciones.plan.avance')}>
                      <div className="h-full rounded-full bg-petroleo-500" style={{ width: `${x.avance}%` }} />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {mueve && x.estado !== 'hecha' && <>
                      <Button variant="secondary" className="h-11" onClick={() => setAvance(x)}>{t('acciones.plan.actualizar')}</Button>
                      <Button className="h-11" disabled={actualizar.isPending}
                        onClick={() => actualizar.mutate({ tarea: x.id, estado: 'hecha' }, { ...alError, onSuccess: () => toast.success(t('acciones.plan.hecha_ok')) })}>
                        <CheckCircle2 /> {t('acciones.plan.marcar_hecha')}
                      </Button>
                    </>}
                    {mueve && x.estado === 'hecha' && (
                      <Button variant="ghost" className="h-11" onClick={() => actualizar.mutate({ tarea: x.id, estado: 'en_curso', avance: 90 }, alError)}>
                        {t('acciones.plan.reabrir')}
                      </Button>
                    )}
                    {arma && x.activo && x.estado !== 'hecha' && (
                      <Button variant="ghost" className="h-11" onClick={() => setDialogo({ tarea: x })}><Pencil /> {t('comun.editar')}</Button>
                    )}
                    {arma && x.estado !== 'hecha' && (
                      <Button variant="ghost" className="h-11" onClick={() => baja.mutate({ id: x.id, activo: !x.activo }, alError)}>
                        {x.activo ? t('comun.dar_de_baja') : t('comun.reactivar')}
                      </Button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Seccion>

      <DialogoFila abierto={!!dialogo} onCerrar={() => setDialogo(null)}
        titulo={dialogo?.tarea ? t('acciones.plan.editar') : t('acciones.plan.nueva')}
        esquema={esquemaTarea} vacio={VACIA_TAREA} inicial={aFormulario(dialogo?.tarea, VACIA_TAREA)}
        guardar={(d) => guardarTarea.mutateAsync({ ...d, id: dialogo?.tarea?.id })}>
        {(f) => <>
          <Campo id="tar-titulo" etiqueta={t('acciones.plan.tarea')} error={f.formState.errors.titulo?.message}>
            <Input id="tar-titulo" className="h-11" {...f.register('titulo')} />
          </Campo>
          <Campo id="tar-desc" etiqueta={t('acciones.plan.detalle')}>
            <Textarea id="tar-desc" rows={2} {...f.register('descripcion')} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="tar-resp" etiqueta={t('acciones.campos.responsable')} error={f.formState.errors.responsable_id?.message}>
              <SelectCampo control={f.control} name="responsable_id" id="tar-resp" opciones={personas} />
            </Campo>
            <Campo id="tar-fecha" etiqueta={t('acciones.plan.fecha_limite')} error={f.formState.errors.fecha_limite?.message}>
              <Input id="tar-fecha" type="date" className="h-11" {...f.register('fecha_limite')} />
            </Campo>
          </div>
        </>}
      </DialogoFila>
      <DialogoAvance tarea={avance} onCerrar={() => setAvance(null)} />
    </div>
  )
}

function FechasPlan({ a, ctx }: { a: Accion; ctx: Ctx }) {
  const guardar = useGuardarAccion(a.id)
  const edita = llevaAccion(a, ctx) && editableAccion(a.estado) !== 'nada'
  const [fechaPlan, setFechaPlan] = useState(a.fecha_plan ?? '')
  const [metodo, setMetodo] = useState(a.metodo_verificacion ?? '')
  const [fechaVer, setFechaVer] = useState(a.fecha_verificacion ?? '')
  useEffect(() => { setFechaPlan(a.fecha_plan ?? ''); setMetodo(a.metodo_verificacion ?? ''); setFechaVer(a.fecha_verificacion ?? '') },
    [a.fecha_plan, a.metodo_verificacion, a.fecha_verificacion])
  const cambiado = fechaPlan !== (a.fecha_plan ?? '') || metodo !== (a.metodo_verificacion ?? '') || fechaVer !== (a.fecha_verificacion ?? '')

  if (!edita) {
    return (
      <Seccion titulo={t('acciones.plan.fechas')}>
        <dl className="grid gap-3 sm:grid-cols-3">
          <Dato etiqueta={t('acciones.campos.fecha_plan')}>{formatoFecha(a.fecha_plan)}</Dato>
          <Dato etiqueta={t('acciones.campos.metodo_verificacion')}>{a.metodo_verificacion || '—'}</Dato>
          <Dato etiqueta={t('acciones.campos.fecha_verificacion')}>{formatoFecha(a.fecha_verificacion)}</Dato>
        </dl>
      </Seccion>
    )
  }
  return (
    <Seccion titulo={t('acciones.plan.fechas')} ayuda={t('acciones.plan.fechas_ayuda')}>
      <form className="grid gap-3 sm:grid-cols-[auto_1fr_auto_auto] sm:items-end" onSubmit={(e) => {
        e.preventDefault()
        guardar.mutate({ fecha_plan: fechaPlan || null, metodo_verificacion: metodo.trim() || null, fecha_verificacion: fechaVer || null },
          { ...alError, onSuccess: () => toast.success(t('comun.guardado')) })
      }}>
        <Campo id="pl-fecha" etiqueta={t('acciones.campos.fecha_plan')}>
          <Input id="pl-fecha" type="date" className="h-11" value={fechaPlan} onChange={(e) => setFechaPlan(e.target.value)} />
        </Campo>
        <Campo id="pl-metodo" etiqueta={t('acciones.campos.metodo_verificacion')}>
          <Input id="pl-metodo" className="h-11" value={metodo} placeholder={t('acciones.plan.metodo_ayuda')} onChange={(e) => setMetodo(e.target.value)} />
        </Campo>
        <Campo id="pl-fver" etiqueta={t('acciones.campos.fecha_verificacion')}>
          <Input id="pl-fver" type="date" className="h-11" value={fechaVer} onChange={(e) => setFechaVer(e.target.value)} />
        </Campo>
        <Button type="submit" className="h-11 font-semibold" disabled={!cambiado || guardar.isPending}>{t('comun.guardar')}</Button>
      </form>
    </Seccion>
  )
}

function DialogoAvance({ tarea, onCerrar }: { tarea: Tarea | null; onCerrar: () => void }) {
  const actualizar = useActualizarTarea()
  const [avance, setAvance] = useState(0)
  const [comentario, setComentario] = useState('')
  useEffect(() => { if (tarea) { setAvance(tarea.avance); setComentario('') } }, [tarea])
  return (
    <Dialog open={!!tarea} onOpenChange={(v) => !v && onCerrar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('acciones.plan.actualizar')}</DialogTitle>
          <DialogDescription>{tarea?.titulo}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="av-valor">{t('acciones.plan.avance_pct', { n: avance })}</Label>
          <input id="av-valor" type="range" min={0} max={100} step={10} value={avance} className="h-11 w-full accent-petroleo-700"
            onChange={(e) => setAvance(Number(e.target.value))} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="av-com">{t('acciones.plan.comentario')}</Label>
          <Textarea id="av-com" rows={2} value={comentario} onChange={(e) => setComentario(e.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="outline" className="h-11" onClick={onCerrar}>{t('comun.cancelar')}</Button>
          <Button className="h-11 font-semibold" disabled={actualizar.isPending || !tarea || avance === tarea.avance}
            onClick={() => tarea && actualizar.mutate({ tarea: tarea.id, avance, comentario }, {
              ...alError, onSuccess: () => { toast.success(t('comun.guardado')); onCerrar() },
            })}>{t('comun.guardar')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// --- Verificación y PDF -----------------------------------------------------------

function Verificacion({ a, ctx, nombre }: { a: Accion; ctx: Ctx; nombre: (u: string | null) => string }) {
  const historial = useHistorial('acciones', a.id)
  const pdf = useGenerarPdf()
  const abrir = useAbrirAdjunto()
  const rondas = (historial.data ?? []).filter((h) => h.accion === 'verificar' || h.accion === 'reabrir')

  return (
    <div className="space-y-4">
      <Seccion titulo={t('acciones.verificacion.titulo')}>
        <dl className="grid gap-3 sm:grid-cols-3">
          <Dato etiqueta={t('acciones.campos.metodo_verificacion')}>{a.metodo_verificacion || '—'}</Dato>
          <Dato etiqueta={t('acciones.campos.fecha_verificacion')}>{formatoFecha(a.fecha_verificacion)}</Dato>
          <Dato etiqueta={t('acciones.verificacion.resultado')}>
            {a.eficaz === null ? '—' : a.eficaz
              ? <ChipEstado tono="ok" texto={t('acciones.verificar.eficaz')} />
              : <ChipEstado tono="error" texto={t('acciones.verificar.no_eficaz')} />}
          </Dato>
        </dl>
        {a.estado === 'en_verificacion' && !ctx.aprueba && (
          <p className="mt-4 rounded-lg bg-secondary p-3 text-sm">{t('acciones.verificacion.espera')}</p>
        )}
      </Seccion>

      {rondas.length > 0 && (
        <Seccion titulo={t('acciones.verificacion.rondas')}>
          <ol className="space-y-3">
            {rondas.map((h) => (
              <li key={h.id} className="rounded-lg border p-3">
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  {h.accion === 'verificar'
                    ? <ChipEstado tono="ok" texto={t('acciones.verificar.eficaz')} />
                    : <ChipEstado tono="error" texto={t('acciones.verificar.no_eficaz')} />}
                  {t('acciones.ronda', { n: (h.detalle as { ronda?: number })?.ronda ?? '' })}
                </p>
                <p className="mt-1 text-sm">{(h.detalle as { comentario?: string })?.comentario}</p>
                <p className="mt-1 text-[13px] text-muted-foreground">{h.usuario?.nombre || h.usuario?.correo} · {formatoFechaHora(h.fecha)}</p>
              </li>
            ))}
          </ol>
        </Seccion>
      )}

      {a.estado === 'cerrada' && (
        <Seccion titulo={t('acciones.pdf.titulo')} ayuda={t('acciones.pdf.ayuda', { persona: (a.verificador_nombre ?? nombre(a.verificador_id)), fecha: formatoFecha(a.cerrada_en) })}>
          {a.pdf_adjunto_id ? (
            <Button className="h-11 font-semibold" disabled={abrir.isPending} onClick={() => abrir.mutate(a.pdf_adjunto_id!, alError)}>
              <FileDown /> {t('acciones.pdf.abrir')}
            </Button>
          ) : (
            <Button className="h-11 font-semibold" disabled={pdf.isPending} onClick={() => pdf.mutate(a.id, alError)}>
              <FileDown /> {pdf.isPending ? t('acciones.pdf.generando') : t('acciones.pdf.generar')}
            </Button>
          )}
        </Seccion>
      )}
    </div>
  )
}

// --- Historial ---------------------------------------------------------------------

export function Historial({ entidad, id }: { entidad: string; id: string }) {
  const historial = useHistorial(entidad, id)
  if (historial.isPending) return <Cargando />
  const filas = historial.data ?? []
  return (
    <Seccion titulo={t('historial.titulo')} ayuda={t('historial.ayuda')}>
      {filas.length === 0 ? <EstadoVacio texto={t('historial.vacio')} /> : (
        <ol className="relative space-y-4 border-l pl-5">
          {filas.map((h) => {
            const d = (h.detalle ?? {}) as Record<string, unknown>
            const extra = [d.comentario, d.motivo, d.tarea && `«${d.tarea}»${d.avance !== undefined ? ` ${d.avance}%` : ''}`,
              d.archivo, Array.isArray(d.campos) ? t('historial.campos', { campos: (d.campos as string[]).join(', ') }) : null]
              .filter(Boolean).join(' · ')
            return (
              <li key={h.id} className="relative">
                <span className="absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full bg-petroleo-500" aria-hidden="true" />
                <p className="font-semibold">
                  {t(`historial.acciones.${h.accion}`) === `historial.acciones.${h.accion}` ? h.accion : t(`historial.acciones.${h.accion}`)}
                  {h.estado_anterior && h.estado_nuevo && (
                    <span className="font-normal text-muted-foreground"> · {t(`estados_${entidad === 'eventos' ? 'evento' : entidad === 'tareas' ? 'tarea' : 'accion'}.${h.estado_anterior}`)} → {t(`estados_${entidad === 'eventos' ? 'evento' : entidad === 'tareas' ? 'tarea' : 'accion'}.${h.estado_nuevo}`)}</span>
                  )}
                </p>
                {extra && <p className="text-sm">{extra}</p>}
                <p className="text-[13px] text-muted-foreground">{h.usuario?.nombre || h.usuario?.correo || t('historial.sistema')} · {formatoFechaHora(h.fecha)}</p>
              </li>
            )
          })}
        </ol>
      )}
    </Seccion>
  )
}
