import { CheckCircle2, FileText, Lock, Paperclip, Pencil, Plus, Send, ThumbsUp, MessageSquareWarning } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { useParams } from 'react-router'
import { toast } from 'sonner'
import { Cargando } from '@/components/aldia/Cargando'
import { ChipEstado } from '@/components/aldia/ChipEstado'
import { EstadoVacio } from '@/components/aldia/EstadoVacio'
import { Hero } from '@/components/aldia/Hero'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useOrganizacion } from '@/app/organizacion'
import { ServicioDialogo } from '@/features/servicios/ServicioDialogo'
import { t } from '@/i18n'
import { formatoFecha, formatoFechaHora } from '@/lib/fechas'
import { mensajeError } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { AnsDialogo, DocumentoDialogo, DotacionDialogo, ObligacionDialogo, type Opcion } from './Dialogos'
import {
  abrirArchivo, useAns, useAplicarNorma, useAprobaciones, useArchivos, useBajaFila, useDocumentos, useDotacion,
  useExclusion, useIndicadores, useNormasServicio, useObligaciones, useServicio, useSubirArchivo, useTransicion,
  type AccionCircuito,
} from './hooks'
import { faltantesParaEnviar, filaEditable, modoDefinicion, nivelHabilitado, puedeAgregar, type ModoDefinicion } from './reglas'

const tarjeta = 'rounded-xl bg-card p-4 shadow-sm md:p-5'
const numero = (n: number | null) => (n === null ? '' : n.toLocaleString('es-AR'))
const alError = { onError: (e: unknown) => toast.error(mensajeError(e)) }

type Ctx = {
  servicio: string
  modo: ModoDefinicion
  gestiona: boolean
  docsAdenda: Set<string>
  oblsAdenda: Set<string>
}

export function Definicion() {
  const { id = '' } = useParams()
  const o = useOrganizacion()
  const servicio = useServicio(id)
  const documentos = useDocumentos(id)
  const obligaciones = useObligaciones(id)
  const [editarFicha, setEditarFicha] = useState(false)

  if (servicio.isPending) return <Cargando />
  const s = servicio.data
  if (!s) return <EstadoVacio texto={t('nivel1.no_encontrado')} />
  if (!o.puede('nivel1', 'V', s.id)) return <EstadoVacio texto={t('sin_acceso.titulo')} detalle={t('sin_acceso.texto')} />

  const modo = modoDefinicion(s.estado)
  const gestiona = o.puede('nivel1', 'G', s.id)
  const docs = documentos.data ?? []
  const obls = obligaciones.data ?? []
  const docsAdenda = new Set(docs.filter((d) => d.tipo_doc === 'adenda').map((d) => d.id))
  const oblsAdenda = new Set(obls.filter((x) => x.documento_id && docsAdenda.has(x.documento_id)).map((x) => x.id))
  const ctx: Ctx = { servicio: s.id, modo, gestiona, docsAdenda, oblsAdenda }

  const editaFicha = o.puede('organizacion', 'C') || o.puede('nivel1', 'A') || o.puede('config_servicio', 'C', s.id)
    || (gestiona && s.estado === 'borrador')

  const pestanas = [
    ['ficha', t('nivel1.pestanas.ficha')], ['documentos', t('nivel1.pestanas.documentos')],
    ['obligaciones', t('nivel1.pestanas.obligaciones')], ['ans', t('nivel1.pestanas.ans')],
    ['dotacion', t('nivel1.pestanas.dotacion')], ['normas', t('nivel1.pestanas.normas')],
    ['aprobacion', t('nivel1.pestanas.aprobacion')],
  ] as const

  return (
    <>
      <Hero titulo={s.nombre} subtitulo={`${s.codigo} · ${s.cliente_nombre}${s.cliente_area ? ` · ${s.cliente_area}` : ''}`}
        acciones={<ChipEstado estado={s.estado} texto={t(`estados_servicio.${s.estado}`)} className="text-sm" />} />
      <Niveles estado={s.estado} />
      <Circuito servicio={s.id} estado={s.estado} docs={docs} obls={obls} />

      <Tabs defaultValue="ficha">
        <div className="mb-4 overflow-x-auto">
          <TabsList>
            {pestanas.map(([v, texto]) => <TabsTrigger key={v} value={v} className="min-h-9 px-3">{texto}</TabsTrigger>)}
          </TabsList>
        </div>
        <TabsContent value="ficha">
          <section className={tarjeta}>
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold">{t('nivel1.pestanas.ficha')}</h2>
              {editaFicha && <Button variant="outline" className="h-11" onClick={() => setEditarFicha(true)}><Pencil /> {t('comun.editar')}</Button>}
            </div>
            <dl className="grid gap-4 sm:grid-cols-2">
              <Dato etiqueta={t('servicios.nombre')}>{s.nombre}</Dato>
              <Dato etiqueta={t('servicios.cliente')}>{s.cliente_nombre}{s.cliente_area && ` · ${s.cliente_area}`}</Dato>
              <Dato etiqueta={t('servicios.pm')}>{s.pm?.nombre ?? t('servicios.sin_pm')}</Dato>
              <Dato etiqueta={t('nivel1.periodo')}>{formatoFecha(s.fecha_inicio)} – {formatoFecha(s.fecha_fin)}</Dato>
            </dl>
          </section>
        </TabsContent>
        <TabsContent value="documentos"><Documentos ctx={ctx} docs={docs} cargando={documentos.isPending} /></TabsContent>
        <TabsContent value="obligaciones"><Obligaciones ctx={ctx} docs={docs} obls={obls} cargando={obligaciones.isPending} /></TabsContent>
        <TabsContent value="ans"><Ans ctx={ctx} obls={obls} /></TabsContent>
        <TabsContent value="dotacion"><Dotacion ctx={ctx} obls={obls} /></TabsContent>
        <TabsContent value="normas"><Normas servicio={s.id} /></TabsContent>
        <TabsContent value="aprobacion"><Aprobacion servicio={s.id} estado={s.estado} /></TabsContent>
      </Tabs>

      <ServicioDialogo abierto={editarFicha} servicio={s} onCerrar={() => setEditarFicha(false)} />
    </>
  )
}

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[13px] font-semibold text-muted-foreground">{etiqueta}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  )
}

// --- Niveles y circuito ----------------------------------------------------------

function Niveles({ estado }: { estado: string }) {
  const niveles = [1, 2, 3] as const
  return (
    <ol className="mb-4 grid gap-2 sm:grid-cols-3" aria-label={t('nivel1.niveles')}>
      {niveles.map((n) => {
        const h = nivelHabilitado(n, estado)
        return (
          <li key={n} className={cn('flex items-start gap-3 rounded-xl border p-3',
            n === 1 ? 'border-petroleo-600 bg-card' : h.habilitado ? 'bg-card' : 'bg-muted/60 text-muted-foreground')}>
            <span className={cn('grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold',
              h.habilitado ? 'bg-petroleo-700 text-white' : 'bg-muted-foreground/20')}>
              {h.habilitado ? n : <Lock className="size-4" aria-hidden="true" />}
            </span>
            <span className="min-w-0">
              <span className="block font-semibold">{t(`nivel1.nivel_${n}`)}</span>
              <span className="block text-[13px]">
                {h.habilitado ? (n === 1 ? t('nivel1.estas_aca') : t('nivel1.habilitado')) : t(`nivel1.bloqueo_${h.motivo}`)}
              </span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function Circuito({ servicio, estado, docs, obls }: {
  servicio: string; estado: string; docs: { tipo_doc: string; activo: boolean }[]; obls: { activo: boolean }[]
}) {
  const o = useOrganizacion()
  const aprobaciones = useAprobaciones(servicio)
  const transicion = useTransicion(servicio)
  const [dialogo, setDialogo] = useState<AccionCircuito | null>(null)
  const ultima = aprobaciones.data?.find((a) => a.compuerta === 'N1')
  const gestiona = o.puede('nivel1', 'G', servicio)
  const aprueba = o.puede('nivel1', 'A', servicio)
  const faltan = faltantesParaEnviar(docs, obls)

  let texto: ReactNode
  let acciones: ReactNode = null
  let tono = 'bg-secondary text-secondary-foreground'

  if (estado === 'borrador') {
    texto = <>
      <p className="font-semibold">{t('nivel1.circuito.borrador')}</p>
      {ultima?.resultado === 'observada' && (
        <p className="mt-2 rounded-lg bg-advertencia-fondo p-2 text-advertencia">
          <strong>{t('nivel1.circuito.observada', { persona: ultima.resolutor?.nombre ?? '' })}</strong> {ultima.comentario}
        </p>
      )}
      {faltan.length > 0 && <p className="mt-1 text-sm">{t('nivel1.circuito.falta')} {faltan.map((f) => t(`nivel1.circuito.falta_${f}`)).join(' · ')}</p>}
    </>
    if (gestiona) {
      acciones = <Button className="h-11 font-semibold" disabled={faltan.length > 0} onClick={() => setDialogo('enviar_revision')}>
        <Send /> {t('nivel1.circuito.enviar')}
      </Button>
    }
  } else if (estado === 'definicion_revision') {
    tono = 'bg-revision-fondo text-revision'
    texto = <>
      <p className="font-semibold">{t('nivel1.circuito.revision')}</p>
      {ultima?.resultado === 'pendiente' && (
        <p className="mt-1 text-sm">{t('nivel1.circuito.pedido', { persona: ultima.solicitante?.nombre ?? '', fecha: formatoFechaHora(ultima.solicitado_en) })}
          {ultima.comentario_solicitud && ` «${ultima.comentario_solicitud}»`}</p>
      )}
    </>
    if (aprueba) {
      acciones = <>
        <Button variant="outline" className="h-11" onClick={() => setDialogo('observar_n1')}><MessageSquareWarning /> {t('nivel1.circuito.observar')}</Button>
        <Button className="h-11 font-semibold" onClick={() => setDialogo('aprobar_n1')}><ThumbsUp /> {t('nivel1.circuito.aprobar')}</Button>
      </>
    }
  } else if (estado === 'finalizado') {
    texto = <p className="font-semibold">{t('nivel1.circuito.finalizado')}</p>
  } else {
    tono = 'bg-ok-fondo text-ok'
    const aprobada = aprobaciones.data?.find((a) => a.compuerta === 'N1' && a.resultado === 'aprobada')
    texto = <>
      <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="size-5" aria-hidden="true" />
        {t('nivel1.circuito.aprobada', { persona: aprobada?.resolutor?.nombre ?? '', fecha: formatoFecha(aprobada?.resuelto_en) })}</p>
      <p className="mt-1 text-sm">{t('nivel1.circuito.aprobada_detalle')}</p>
    </>
  }

  return (
    <>
      <section className={cn('mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl p-4', tono)} aria-live="polite">
        <div className="min-w-0 flex-1">{texto}</div>
        {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
      </section>
      <DialogoTransicion accion={dialogo} onCerrar={() => setDialogo(null)} pendiente={transicion.isPending}
        onConfirmar={(comentario) => transicion.mutate({ accion: dialogo!, comentario }, {
          onSuccess: () => { toast.success(t(`nivel1.circuito.hecho_${dialogo}`)); setDialogo(null) },
          ...alError,
        })} />
    </>
  )
}

function DialogoTransicion({ accion, onCerrar, onConfirmar, pendiente }: {
  accion: AccionCircuito | null; onCerrar: () => void; onConfirmar: (comentario: string) => void; pendiente: boolean
}) {
  const [comentario, setComentario] = useState('')
  const obligatorio = accion === 'observar_n1'
  const faltaComentario = obligatorio && comentario.trim() === ''
  return (
    <Dialog open={!!accion} onOpenChange={(v) => { if (!v) { onCerrar(); setComentario('') } }}>
      <DialogContent className="sm:max-w-lg">
        {accion && <>
          <DialogHeader>
            <DialogTitle>{t(`nivel1.circuito.titulo_${accion}`)}</DialogTitle>
            <DialogDescription>{t(`nivel1.circuito.detalle_${accion}`)}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="comentario">{obligatorio ? t('nivel1.circuito.comentario_obligatorio') : t('nivel1.circuito.comentario')}</Label>
            <Textarea id="comentario" rows={3} value={comentario} onChange={(e) => setComentario(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" className="h-11" onClick={() => { onCerrar(); setComentario('') }}>{t('comun.cancelar')}</Button>
            <Button className="h-11 font-semibold" disabled={pendiente || faltaComentario}
              onClick={() => { onConfirmar(comentario); setComentario('') }}>
              {t(`nivel1.circuito.confirmar_${accion}`)}
            </Button>
          </DialogFooter>
        </>}
      </DialogContent>
    </Dialog>
  )
}

// --- Piezas comunes de las listas ---------------------------------------------

function Seccion({ titulo, ayuda, accion, children }: { titulo: string; ayuda?: string; accion?: ReactNode; children: ReactNode }) {
  return (
    <section className={tarjeta}>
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

function BotonAgregar({ ctx, texto, onClick }: { ctx: Ctx; texto: string; onClick: () => void }) {
  if (!ctx.gestiona || !puedeAgregar(ctx.modo)) return null
  return <Button className="h-11 font-semibold" onClick={onClick}><Plus /> {texto}</Button>
}

function Marcas({ congelado, adenda, activo }: { congelado: boolean; adenda: boolean; activo: boolean }) {
  return <>
    {congelado && <ChipEstado tono="ok" texto={t('nivel1.aprobado')} />}
    {adenda && <ChipEstado tono="info" texto={t('nivel1.de_adenda')} />}
    {!activo && <ChipEstado tono="neutro" texto={t('servicios.dado_de_baja')} />}
  </>
}

function AccionesFila({ editable, activo, onEditar, onActivar }: {
  editable: boolean; activo: boolean; onEditar: () => void; onActivar: (activo: boolean) => void
}) {
  if (!editable) return null
  return (
    <div className="flex gap-1">
      {activo && <Button variant="ghost" className="h-11" onClick={onEditar}><Pencil /> {t('comun.editar')}</Button>}
      <Button variant="ghost" className="h-11" onClick={() => onActivar(!activo)}>{activo ? t('comun.dar_de_baja') : t('comun.reactivar')}</Button>
    </div>
  )
}

function Fila({ inactiva, children, acciones }: { inactiva: boolean; children: ReactNode; acciones?: ReactNode }) {
  return (
    <li className={cn('flex flex-wrap items-start justify-between gap-2 py-3', inactiva && 'opacity-60')}>
      <div className="min-w-0 flex-1">{children}</div>
      {acciones}
    </li>
  )
}

// --- Documentos --------------------------------------------------------------

type Doc = NonNullable<ReturnType<typeof useDocumentos>['data']>[number]

function Documentos({ ctx, docs, cargando }: { ctx: Ctx; docs: Doc[]; cargando: boolean }) {
  const o = useOrganizacion()
  const archivos = useArchivos(ctx.servicio)
  const baja = useBajaFila('documentos_contractuales', ctx.servicio)
  const [dialogo, setDialogo] = useState<{ abierto: boolean; fila?: Doc }>({ abierto: false })
  const sube = o.puede('nivel1', 'R', ctx.servicio)

  return (
    <Seccion titulo={t('nivel1.pestanas.documentos')} ayuda={t('nivel1.documentos.ayuda')}
      accion={<BotonAgregar ctx={ctx} texto={ctx.modo === 'adenda' ? t('nivel1.documentos.nueva_adenda') : t('nivel1.documentos.nuevo')}
        onClick={() => setDialogo({ abierto: true })} />}>
      {cargando ? <Cargando /> : docs.length === 0 ? <EstadoVacio texto={t('nivel1.documentos.vacio')} /> : (
        <ul className="divide-y">
          {docs.map((d) => {
            const editable = ctx.gestiona && filaEditable(ctx.modo, d, d.tipo_doc === 'adenda')
            const susArchivos = (archivos.data ?? []).filter((a) => a.ref_id === d.id)
            return (
              <Fila key={d.id} inactiva={!d.activo} acciones={<AccionesFila editable={editable} activo={d.activo}
                onEditar={() => setDialogo({ abierto: true, fila: d })}
                onActivar={(activo) => baja.mutate({ id: d.id, activo }, alError)} />}>
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  <FileText className="size-4 text-muted-foreground" aria-hidden="true" />
                  {d.titulo}
                  <ChipEstado tono="neutro" texto={t(`nivel1.tipos_doc.${d.tipo_doc}`)} />
                  <Marcas congelado={d.congelado} adenda={false} activo={d.activo} />
                </p>
                <p className="text-sm text-muted-foreground">
                  {[d.numero, d.version && t('nivel1.documentos.version_n', { v: d.version }), d.fecha && formatoFecha(d.fecha),
                    (d.vigencia_desde || d.vigencia_hasta) && t('nivel1.vigente', { desde: formatoFecha(d.vigencia_desde), hasta: formatoFecha(d.vigencia_hasta) }),
                  ].filter(Boolean).join(' · ')}
                </p>
                {d.descripcion && <p className="mt-1 text-sm">{d.descripcion}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {susArchivos.map((a) => (
                    <Button key={a.id} variant="outline" size="sm" className="h-9"
                      onClick={() => abrirArchivo(a.ruta_storage).catch((e) => toast.error(mensajeError(e)))}>
                      <Paperclip /> {a.nombre}
                    </Button>
                  ))}
                  {sube && editable && <SubirArchivo servicio={ctx.servicio} documento={d.id} />}
                </div>
              </Fila>
            )
          })}
        </ul>
      )}
      <DocumentoDialogo servicio={ctx.servicio} abierto={dialogo.abierto} fila={dialogo.fila}
        soloAdenda={ctx.modo === 'adenda'} onCerrar={() => setDialogo({ abierto: false })} />
    </Seccion>
  )
}

function SubirArchivo({ servicio, documento }: { servicio: string; documento: string }) {
  const subir = useSubirArchivo(servicio)
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <input ref={input} type="file" className="sr-only" tabIndex={-1} aria-hidden="true"
        accept=".pdf,.doc,.docx,.xls,.xlsx,.odt,.png,.jpg,.jpeg"
        onChange={(e) => {
          const archivo = e.target.files?.[0]
          e.target.value = ''
          if (!archivo) return
          if (archivo.size > 20 * 1024 * 1024) { toast.error(t('nivel1.documentos.muy_grande')); return }
          subir.mutate({ documento, archivo }, { onSuccess: () => toast.success(t('nivel1.documentos.subido')), ...alError })
        }} />
      <Button variant="ghost" size="sm" className="h-9" disabled={subir.isPending} onClick={() => input.current?.click()}>
        <Plus /> {subir.isPending ? t('comun.cargando') : t('nivel1.documentos.adjuntar')}
      </Button>
    </>
  )
}

// --- Obligaciones ------------------------------------------------------------

type Obl = NonNullable<ReturnType<typeof useObligaciones>['data']>[number]

function opcionesDocumentos(docs: Doc[], soloAdenda: boolean): Opcion[] {
  return docs.filter((d) => d.activo && (!soloAdenda || d.tipo_doc === 'adenda'))
    .map((d) => ({ valor: d.id, texto: `${t(`nivel1.tipos_doc.${d.tipo_doc}`)} · ${d.titulo}` }))
}

function opcionesObligaciones(obls: Obl[], ctx: Ctx, tipo?: string): Opcion[] {
  return obls.filter((x) => x.activo && (!tipo || x.tipo_obligacion === tipo) && (ctx.modo !== 'adenda' || ctx.oblsAdenda.has(x.id)))
    .map((x) => ({ valor: x.id, texto: `${x.codigo} · ${x.descripcion}` }))
}

function Obligaciones({ ctx, docs, obls, cargando }: { ctx: Ctx; docs: Doc[]; obls: Obl[]; cargando: boolean }) {
  const baja = useBajaFila('obligaciones', ctx.servicio)
  const [dialogo, setDialogo] = useState<{ abierto: boolean; fila?: Obl }>({ abierto: false })
  const titulo = (id: string | null) => docs.find((d) => d.id === id)?.titulo

  return (
    <Seccion titulo={t('nivel1.pestanas.obligaciones')} ayuda={t('nivel1.obligaciones.ayuda')}
      accion={<BotonAgregar ctx={ctx} texto={t('nivel1.obligaciones.nueva')} onClick={() => setDialogo({ abierto: true })} />}>
      {cargando ? <Cargando /> : obls.length === 0 ? <EstadoVacio texto={t('nivel1.obligaciones.vacio')} /> : (
        <ul className="divide-y">
          {obls.map((x) => {
            const adenda = ctx.oblsAdenda.has(x.id)
            return (
              <Fila key={x.id} inactiva={!x.activo} acciones={<AccionesFila editable={ctx.gestiona && filaEditable(ctx.modo, x, adenda)}
                activo={x.activo} onEditar={() => setDialogo({ abierto: true, fila: x })}
                onActivar={(activo) => baja.mutate({ id: x.id, activo }, alError)} />}>
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[13px] text-muted-foreground">{x.codigo}</span>
                  <ChipEstado tono="neutro" texto={t(`nivel1.tipos_obligacion.${x.tipo_obligacion}`)} />
                  <Marcas congelado={x.congelado} adenda={adenda} activo={x.activo} />
                </p>
                <p className="mt-1 font-semibold">{x.descripcion}</p>
                <p className="text-sm text-muted-foreground">
                  {[titulo(x.documento_id), x.referencia, x.frecuencia,
                    (x.vigencia_desde || x.vigencia_hasta) && t('nivel1.vigente', { desde: formatoFecha(x.vigencia_desde), hasta: formatoFecha(x.vigencia_hasta) }),
                    x.responsable?.nombre && t('nivel1.obligaciones.a_cargo', { persona: x.responsable.nombre }),
                  ].filter(Boolean).join(' · ')}
                </p>
              </Fila>
            )
          })}
        </ul>
      )}
      <ObligacionDialogo servicio={ctx.servicio} abierto={dialogo.abierto} fila={dialogo.fila}
        documentos={opcionesDocumentos(docs, ctx.modo === 'adenda')} soloAdenda={ctx.modo === 'adenda'}
        onCerrar={() => setDialogo({ abierto: false })} />
    </Seccion>
  )
}

// --- ANS ---------------------------------------------------------------------

type AnsFila = NonNullable<ReturnType<typeof useAns>['data']>[number]

function Ans({ ctx, obls }: { ctx: Ctx; obls: Obl[] }) {
  const ans = useAns(ctx.servicio)
  const baja = useBajaFila('ans', ctx.servicio)
  const [dialogo, setDialogo] = useState<{ abierto: boolean; fila?: AnsFila }>({ abierto: false })
  const opciones = opcionesObligaciones(obls, ctx, 'ans')
  const lista = ans.data ?? []

  return (
    <Seccion titulo={t('nivel1.pestanas.ans')} ayuda={t('nivel1.ans.ayuda')}
      accion={<BotonAgregar ctx={ctx} texto={t('nivel1.ans.nuevo')} onClick={() => opciones.length === 0
        ? toast.info(t('nivel1.ans.sin_obligacion')) : setDialogo({ abierto: true })} />}>
      {ans.isPending ? <Cargando /> : lista.length === 0 ? <EstadoVacio texto={t('nivel1.ans.vacio')} /> : (
        <ul className="divide-y">
          {lista.map((a) => {
            const adenda = ctx.oblsAdenda.has(a.obligacion_id)
            return (
              <Fila key={a.id} inactiva={!a.activo} acciones={<AccionesFila editable={ctx.gestiona && filaEditable(ctx.modo, a, adenda)}
                activo={a.activo} onEditar={() => setDialogo({ abierto: true, fila: a })}
                onActivar={(activo) => baja.mutate({ id: a.id, activo }, alError)} />}>
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[13px] text-muted-foreground">{a.codigo}</span>
                  {a.prioridad && <ChipEstado tono="neutro" texto={a.prioridad} />}
                  <Marcas congelado={a.congelado} adenda={adenda} activo={a.activo} />
                </p>
                <p className="mt-1 font-semibold">{a.nombre}</p>
                <p className="text-sm">
                  <span className="font-semibold">{t(`nivel1.sentidos_corto.${a.sentido}`)} {numero(a.meta)} {a.unidad}</span>
                  <span className="text-muted-foreground"> · {a.metrica} · {t(`nivel1.ventanas.${a.ventana}`)}</span>
                </p>
                {a.regla_penalidad && <p className="mt-1 text-sm text-muted-foreground">{t('nivel1.ans.penalidad')}: {a.regla_penalidad}</p>}
              </Fila>
            )
          })}
        </ul>
      )}
      <AnsDialogo servicio={ctx.servicio} abierto={dialogo.abierto} fila={dialogo.fila} obligaciones={opciones}
        onCerrar={() => setDialogo({ abierto: false })} />
    </Seccion>
  )
}

// --- Dotación ----------------------------------------------------------------

type DotFila = NonNullable<ReturnType<typeof useDotacion>['data']>[number]

function Dotacion({ ctx, obls }: { ctx: Ctx; obls: Obl[] }) {
  const dotacion = useDotacion(ctx.servicio)
  const baja = useBajaFila('requisitos_dotacion', ctx.servicio)
  const [dialogo, setDialogo] = useState<{ abierto: boolean; fila?: DotFila }>({ abierto: false })
  const opciones = opcionesObligaciones(obls, ctx, 'dotacion')
  const lista = dotacion.data ?? []
  const total = lista.filter((d) => d.activo).reduce((s, d) => s + d.cantidad, 0)

  return (
    <Seccion titulo={t('nivel1.pestanas.dotacion')} ayuda={t('nivel1.dotacion.ayuda')}
      accion={<BotonAgregar ctx={ctx} texto={t('nivel1.dotacion.nueva')} onClick={() => opciones.length === 0
        ? toast.info(t('nivel1.dotacion.sin_obligacion')) : setDialogo({ abierto: true })} />}>
      {dotacion.isPending ? <Cargando /> : lista.length === 0 ? <EstadoVacio texto={t('nivel1.dotacion.vacio')} /> : <>
        <p className="mb-2 text-sm font-semibold">{t('nivel1.dotacion.total', { n: total })}</p>
        <ul className="divide-y">
          {lista.map((d) => {
            const adenda = ctx.oblsAdenda.has(d.obligacion_id)
            return (
              <Fila key={d.id} inactiva={!d.activo} acciones={<AccionesFila editable={ctx.gestiona && filaEditable(ctx.modo, d, adenda)}
                activo={d.activo} onEditar={() => setDialogo({ abierto: true, fila: d })}
                onActivar={(activo) => baja.mutate({ id: d.id, activo }, alError)} />}>
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  {t('nivel1.dotacion.linea', { n: d.cantidad, puesto: d.puesto_nombre })}
                  <Marcas congelado={d.congelado} adenda={adenda} activo={d.activo} />
                </p>
                <p className="text-sm text-muted-foreground">
                  {[d.turno && t('nivel1.dotacion.turno_n', { turno: d.turno }),
                    d.certificacion_exigida && t('nivel1.dotacion.certificacion_n', { cert: d.certificacion_exigida })].filter(Boolean).join(' · ')}
                </p>
              </Fila>
            )
          })}
        </ul>
      </>}
      <DotacionDialogo servicio={ctx.servicio} abierto={dialogo.abierto} fila={dialogo.fila} obligaciones={opciones}
        onCerrar={() => setDialogo({ abierto: false })} />
    </Seccion>
  )
}

// --- Normas y exclusiones -----------------------------------------------------

function Normas({ servicio }: { servicio: string }) {
  const o = useOrganizacion()
  const datos = useNormasServicio(servicio)
  const aplicar = useAplicarNorma(servicio)
  const exclusion = useExclusion(servicio)
  const [excluir, setExcluir] = useState<{ requisito: string; existente?: string; titulo: string } | null>(null)
  const [justificacion, setJustificacion] = useState('')
  const configura = o.puede('config_servicio', 'C', servicio)

  if (datos.isPending) return <Cargando />
  const d = datos.data!

  return (
    <Seccion titulo={t('nivel1.pestanas.normas')} ayuda={configura ? t('nivel1.normas.ayuda') : t('nivel1.normas.ayuda_lectura')}>
      <div className="space-y-4">
        {d.normas.map((n) => {
          const sn = d.aplicadas.find((a) => a.norma_id === n.id)
          const aplica = !!sn?.activo
          const reqs = d.requisitos.filter((r) => r.norma_id === n.id)
          const excluidos = reqs.filter((r) => d.aplicabilidad.some((x) => x.requisito_id === r.id && x.activo && !x.aplica))
          return (
            <div key={n.id} className="rounded-lg border p-3">
              <div className="flex flex-wrap items-center gap-3">
                <Checkbox id={`norma-${n.id}`} checked={aplica} disabled={!configura || aplicar.isPending}
                  onCheckedChange={(v) => aplicar.mutate({ norma: n.id, existente: sn?.id, aplica: v === true }, alError)} />
                <Label htmlFor={`norma-${n.id}`} className="font-semibold">{n.nombre}</Label>
                <span className="text-sm text-muted-foreground">
                  {aplica ? t('nivel1.normas.resumen', { n: reqs.length, excluidos: excluidos.length }) : t('nivel1.normas.no_aplica')}
                </span>
              </div>
              {aplica && (
                <details className="mt-2">
                  <summary className="min-h-9 cursor-pointer py-2 text-sm font-semibold text-petroleo-700">{t('nivel1.normas.ver_requisitos')}</summary>
                  <ul className="divide-y text-sm">
                    {reqs.map((r) => {
                      const ap = d.aplicabilidad.find((x) => x.requisito_id === r.id && x.activo)
                      const excluido = ap ? !ap.aplica : false
                      return (
                        <li key={r.id} className="flex flex-wrap items-start justify-between gap-2 py-2">
                          <div className="min-w-0 flex-1">
                            <p><span className="font-mono">{r.clausula}</span> · <span className="font-semibold">{r.titulo}</span>
                              {excluido && <> <ChipEstado tono="advertencia" texto={t('nivel1.normas.excluido')} /></>}</p>
                            <p className="text-muted-foreground">{excluido ? ap?.justificacion : r.resumen}</p>
                          </div>
                          {configura && (excluido
                            ? <Button variant="ghost" size="sm" className="h-9" onClick={() =>
                                exclusion.mutate({ requisito: r.id, existente: ap?.id, aplica: true, justificacion: null }, alError)}>
                                {t('nivel1.normas.incluir')}</Button>
                            : <Button variant="ghost" size="sm" className="h-9" onClick={() => {
                                setJustificacion(''); setExcluir({ requisito: r.id, existente: ap?.id, titulo: `${r.clausula} · ${r.titulo}` })
                              }}>{t('nivel1.normas.excluir')}</Button>)}
                        </li>
                      )
                    })}
                  </ul>
                </details>
              )}
            </div>
          )
        })}
      </div>
      <Dialog open={!!excluir} onOpenChange={(v) => !v && setExcluir(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('nivel1.normas.excluir_titulo')}</DialogTitle>
            <DialogDescription>{excluir?.titulo}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="justificacion">{t('nivel1.normas.justificacion')}</Label>
            <Textarea id="justificacion" rows={3} value={justificacion} onChange={(e) => setJustificacion(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" className="h-11" onClick={() => setExcluir(null)}>{t('comun.cancelar')}</Button>
            <Button className="h-11 font-semibold" disabled={justificacion.trim() === '' || exclusion.isPending}
              onClick={() => exclusion.mutate({ requisito: excluir!.requisito, existente: excluir!.existente, aplica: false, justificacion: justificacion.trim() },
                { onSuccess: () => setExcluir(null), ...alError })}>
              {t('nivel1.normas.excluir')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Seccion>
  )
}

// --- Aprobación e indicadores --------------------------------------------------

function Aprobacion({ servicio, estado }: { servicio: string; estado: string }) {
  const o = useOrganizacion()
  const aprobaciones = useAprobaciones(servicio)
  const veIndicadores = o.puede('nivel2', 'V', servicio) && nivelHabilitado(2, estado).habilitado
  const indicadores = useIndicadores(servicio, veIndicadores)
  const rondas = (aprobaciones.data ?? []).filter((a) => a.compuerta === 'N1')

  return (
    <div className="space-y-4">
      <Seccion titulo={t('nivel1.aprobacion.titulo')} ayuda={t('nivel1.aprobacion.ayuda')}>
        {aprobaciones.isPending ? <Cargando /> : rondas.length === 0 ? <EstadoVacio texto={t('nivel1.aprobacion.vacio')} /> : (
          <ol className="divide-y">
            {rondas.map((a) => (
              <li key={a.id} className="py-3">
                <p className="flex flex-wrap items-center gap-2">
                  <ChipEstado tono={a.resultado === 'aprobada' ? 'ok' : a.resultado === 'observada' ? 'advertencia' : 'revision'}
                    texto={t(`nivel1.aprobacion.${a.resultado}`)} />
                  <span className="text-sm text-muted-foreground">
                    {t('nivel1.aprobacion.pedida', { persona: a.solicitante?.nombre ?? '', fecha: formatoFechaHora(a.solicitado_en) })}
                  </span>
                </p>
                {a.comentario_solicitud && <p className="mt-1 text-sm">«{a.comentario_solicitud}»</p>}
                {a.resuelto_en && (
                  <p className="mt-1 text-sm">
                    <span className="font-semibold">{t('nivel1.aprobacion.resuelta', { persona: a.resolutor?.nombre ?? '', fecha: formatoFechaHora(a.resuelto_en) })}</span>
                    {a.comentario && ` «${a.comentario}»`}
                  </p>
                )}
              </li>
            ))}
          </ol>
        )}
      </Seccion>
      {veIndicadores && (
        <Seccion titulo={t('nivel1.indicadores.titulo')} ayuda={t('nivel1.indicadores.ayuda')}>
          {indicadores.isPending ? <Cargando /> : (indicadores.data ?? []).length === 0 ? <EstadoVacio texto={t('nivel1.indicadores.vacio')} /> : (
            <ul className="divide-y">
              {indicadores.data!.map((i) => (
                <li key={i.id} className="flex flex-wrap items-baseline justify-between gap-2 py-3">
                  <p className="min-w-0">
                    <span className="font-mono text-[13px] text-muted-foreground">{i.codigo}</span> <span className="font-semibold">{i.nombre}</span>
                  </p>
                  <p className="text-sm">
                    {i.sentido && t(`nivel1.sentidos_corto.${i.sentido}`)} {numero(i.meta)} {i.unidad}
                    <span className="text-muted-foreground"> · {i.frecuencia && t(`nivel1.ventanas.${i.frecuencia}`)} · {t(`nivel1.indicadores.fuente_${i.fuente}`)}</span>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Seccion>
      )}
    </div>
  )
}
