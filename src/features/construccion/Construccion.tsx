import { CheckCircle2, MessageSquareWarning, Plus, Send, ThumbsUp, Users } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { Cargando } from '@/components/aldia/Cargando'
import { ChipEstado } from '@/components/aldia/ChipEstado'
import { DialogoTransicion } from '@/components/aldia/DialogoTransicion'
import { EstadoVacio } from '@/components/aldia/EstadoVacio'
import { AccionesFila, Checklist, Fila, Seccion } from '@/components/aldia/Ficha'
import { Hero } from '@/components/aldia/Hero'
import { Niveles } from '@/components/aldia/Niveles'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useOrganizacion } from '@/app/organizacion'
import { useAprobaciones, useServicio, useTransicion, type AccionCircuito } from '@/features/definicion/hooks'
import { t } from '@/i18n'
import { formatoFecha, formatoFechaHora, hoyIso } from '@/lib/fechas'
import { mensajeError } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import {
  CatalogoDialogo, CompetenciaDialogo, EquipoDialogo, IndicadorDialogo, PuestoCompetenciaDialogo, PuestoDialogo, TareaDialogo,
  TurnoDialogo,
} from './Dialogos'
import {
  useBaja, useCatalogoServicios, useChecklist, useCompetencias, useEquipos, useGuardar, useIndicadoresN2, usePlanTransicion,
  usePuestoCompetencias, usePuestos, useRequisitosDotacion, useTareaTransicion, useTurnos,
} from './hooks'
import { checklistOk, diasTexto, horario, modoNivel2, requisitoMapeado, siguientesTarea, tareaVencida, type ModoNivel } from './reglas'

const alError = { onError: (e: unknown) => toast.error(mensajeError(e)) }
const numero = (n: number | null) => (n === null ? '' : n.toLocaleString('es-AR'))
const SIN = '__sin__'

type Ctx = { servicio: string; modo: ModoNivel; gestiona: boolean; edita: boolean }

export function Construccion() {
  const { id = '' } = useParams()
  const o = useOrganizacion()
  const servicio = useServicio(id)
  const aprobaciones = useAprobaciones(id)

  if (servicio.isPending) return <Cargando />
  const s = servicio.data
  if (!s) return <EstadoVacio texto={t('nivel1.no_encontrado')} />
  if (!o.puede('nivel2', 'V', s.id)) return <EstadoVacio texto={t('sin_acceso.titulo')} detalle={t('sin_acceso.texto')} />

  const n2Pendiente = (aprobaciones.data ?? []).some((a) => a.compuerta === 'N2' && a.resultado === 'pendiente')
  const modo = modoNivel2(s.estado, n2Pendiente)
  const gestiona = o.puede('nivel2', 'G', s.id)
  const ctx: Ctx = { servicio: s.id, modo, gestiona, edita: gestiona && modo === 'editable' }

  const pestanas = [
    ['turnos', t('nivel2.pestanas.turnos')], ['equipos', t('nivel2.pestanas.equipos')],
    ['puestos', t('nivel2.pestanas.puestos')], ['dotacion', t('nivel2.pestanas.dotacion')],
    ['catalogo', t('nivel2.pestanas.catalogo')], ['indicadores', t('nivel2.pestanas.indicadores')],
    ['plan', t('nivel2.pestanas.plan')], ['aprobacion', t('nivel2.pestanas.aprobacion')],
  ] as const

  return (
    <>
      <Hero titulo={s.nombre} subtitulo={`${s.codigo} · ${t('nivel2.titulo')}`}
        acciones={<ChipEstado estado={s.estado} texto={t(`estados_servicio.${s.estado}`)} className="text-sm" />} />
      <Niveles servicio={s.id} estado={s.estado} actual={2} />
      {modo === 'bloqueado' ? (
        <EstadoVacio texto={t('nivel1.bloqueo_n1')} detalle={t('nivel2.bloqueado_detalle')} />
      ) : <>
        <Circuito servicio={s.id} estado={s.estado} modo={modo} />
        <Tabs defaultValue="turnos">
          <div className="mb-4 overflow-x-auto">
            <TabsList>
              {pestanas.map(([v, texto]) => <TabsTrigger key={v} value={v} className="min-h-9 px-3">{texto}</TabsTrigger>)}
            </TabsList>
          </div>
          <TabsContent value="turnos"><Turnos ctx={ctx} /></TabsContent>
          <TabsContent value="equipos"><Equipos ctx={ctx} /></TabsContent>
          <TabsContent value="puestos"><Puestos ctx={ctx} /></TabsContent>
          <TabsContent value="dotacion"><Dotacion ctx={ctx} /></TabsContent>
          <TabsContent value="catalogo"><Catalogo ctx={ctx} /></TabsContent>
          <TabsContent value="indicadores"><Indicadores ctx={ctx} /></TabsContent>
          <TabsContent value="plan"><Plan ctx={ctx} /></TabsContent>
          <TabsContent value="aprobacion"><Rondas servicio={s.id} /></TabsContent>
        </Tabs>
      </>}
    </>
  )
}

// --- Circuito de la compuerta N2 ----------------------------------------------------

function Circuito({ servicio, estado, modo }: { servicio: string; estado: string; modo: ModoNivel }) {
  const o = useOrganizacion()
  const aprobaciones = useAprobaciones(servicio)
  const checklist = useChecklist(servicio, 'n2', estado === 'en_construccion' && modo === 'editable')
  const transicion = useTransicion(servicio)
  const [dialogo, setDialogo] = useState<AccionCircuito | null>(null)
  const ultima = aprobaciones.data?.find((a) => a.compuerta === 'N2')
  const gestiona = o.puede('nivel2', 'G', servicio)
  const aprueba = o.puede('nivel2', 'A', servicio)

  let texto: ReactNode
  let acciones: ReactNode = null
  let tono = 'bg-secondary text-secondary-foreground'

  if (modo === 'revision') {
    tono = 'bg-revision-fondo text-revision'
    texto = <>
      <p className="font-semibold">{t('nivel2.circuito.revision')}</p>
      {ultima && <p className="mt-1 text-sm">{t('nivel2.circuito.pedido', { persona: ultima.solicitante?.nombre ?? '', fecha: formatoFechaHora(ultima.solicitado_en) })}
        {ultima.comentario_solicitud && ` «${ultima.comentario_solicitud}»`}</p>}
    </>
    if (aprueba) {
      acciones = <>
        <Button variant="outline" className="h-11" onClick={() => setDialogo('observar_n2')}><MessageSquareWarning /> {t('nivel1.circuito.observar')}</Button>
        <Button className="h-11 font-semibold" onClick={() => setDialogo('aprobar_n2')}><ThumbsUp /> {t('nivel2.circuito.aprobar')}</Button>
      </>
    }
  } else if (estado === 'en_construccion') {
    texto = <>
      <p className="font-semibold">{t('nivel2.circuito.construyendo')}</p>
      {ultima?.resultado === 'observada' && (
        <p className="mt-2 rounded-lg bg-advertencia-fondo p-2 text-advertencia">
          <strong>{t('nivel1.circuito.observada', { persona: ultima.resolutor?.nombre ?? '' })}</strong> {ultima.comentario}
        </p>
      )}
      {checklist.data && <Checklist items={checklist.data} textos="nivel2.checklist" />}
    </>
    if (gestiona) {
      acciones = <Button className="h-11 font-semibold" disabled={!checklistOk(checklist.data)} onClick={() => setDialogo('pedir_n2')}>
        <Send /> {t('nivel2.circuito.pedir')}
      </Button>
    }
  } else if (modo === 'cerrado') {
    texto = <p className="font-semibold">{t('nivel2.circuito.finalizado')}</p>
  } else {
    tono = 'bg-ok-fondo text-ok'
    const aprobada = aprobaciones.data?.find((a) => a.compuerta === 'N2' && a.resultado === 'aprobada')
    texto = <>
      <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="size-5" aria-hidden="true" />
        {t('nivel2.circuito.aprobada', { persona: aprobada?.resolutor?.nombre ?? '', fecha: formatoFecha(aprobada?.resuelto_en) })}</p>
      {estado === 'listo_operar' && <p className="mt-1 text-sm">{t('nivel2.circuito.aprobada_detalle')}</p>}
    </>
    if (o.puede('nivel3', 'V', servicio)) {
      acciones = <Button asChild variant="outline" className="h-11 bg-card"><Link to={`/s/${servicio}/equipo`}><Users /> {t('nivel2.circuito.ir_equipo')}</Link></Button>
    }
  }

  return (
    <>
      <section className={cn('mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl p-4', tono)} aria-live="polite">
        <div className="min-w-0 flex-1">{texto}</div>
        {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
      </section>
      <DialogoTransicion accion={dialogo} textos="nivel2.circuito" obligatorio={dialogo === 'observar_n2'}
        onCerrar={() => setDialogo(null)} pendiente={transicion.isPending}
        onConfirmar={(comentario) => transicion.mutate({ accion: dialogo!, comentario }, {
          onSuccess: () => { toast.success(t(`nivel2.circuito.hecho_${dialogo}`)); setDialogo(null) },
          ...alError,
        })} />
    </>
  )
}

function BotonAgregar({ visible, texto, onClick }: { visible: boolean; texto: string; onClick: () => void }) {
  if (!visible) return null
  return <Button className="h-11 font-semibold" onClick={onClick}><Plus /> {texto}</Button>
}

const Inactivo = ({ activo }: { activo: boolean }) => (activo ? null : <ChipEstado tono="neutro" texto={t('servicios.dado_de_baja')} />)

// --- Turnos --------------------------------------------------------------------

type Turno = NonNullable<ReturnType<typeof useTurnos>['data']>[number]

function Turnos({ ctx }: { ctx: Ctx }) {
  const turnos = useTurnos(ctx.servicio)
  const baja = useBaja('turnos')
  const [dialogo, setDialogo] = useState<{ abierto: boolean; fila?: Turno }>({ abierto: false })
  const lista = turnos.data ?? []
  return (
    <Seccion titulo={t('nivel2.pestanas.turnos')} ayuda={t('nivel2.turnos.ayuda')}
      accion={<BotonAgregar visible={ctx.edita} texto={t('nivel2.turnos.nuevo')} onClick={() => setDialogo({ abierto: true })} />}>
      {turnos.isPending ? <Cargando /> : lista.length === 0 ? <EstadoVacio texto={t('nivel2.turnos.vacio')} /> : (
        <ul className="divide-y">
          {lista.map((x) => {
            const h = horario(x.hora_desde, x.hora_hasta)
            return (
              <Fila key={x.id} inactiva={!x.activo} acciones={<AccionesFila editable={ctx.edita} activo={x.activo}
                onEditar={() => setDialogo({ abierto: true, fila: x })} onActivar={(activo) => baja.mutate({ id: x.id, activo }, alError)} />}>
                <p className="flex flex-wrap items-center gap-2 font-semibold">{x.nombre} <Inactivo activo={x.activo} /></p>
                <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  {diasTexto(x.dias)} · {h.texto}
                  {h.cruzaMedianoche && <ChipEstado tono="info" texto={t('nivel2.turnos.cruza')} />}
                </p>
              </Fila>
            )
          })}
        </ul>
      )}
      <TurnoDialogo servicio={ctx.servicio} abierto={dialogo.abierto} fila={dialogo.fila} onCerrar={() => setDialogo({ abierto: false })} />
    </Seccion>
  )
}

// --- Equipos -------------------------------------------------------------------

type Equipo = NonNullable<ReturnType<typeof useEquipos>['data']>[number]

function Equipos({ ctx }: { ctx: Ctx }) {
  const equipos = useEquipos(ctx.servicio)
  const turnos = useTurnos(ctx.servicio)
  const baja = useBaja('equipos')
  const [dialogo, setDialogo] = useState<{ abierto: boolean; fila?: Equipo }>({ abierto: false })
  const lista = equipos.data ?? []
  const turno = (id: string | null) => turnos.data?.find((x) => x.id === id)
  const opcionesTurnos = (turnos.data ?? []).filter((x) => x.activo).map((x) => ({ valor: x.id, texto: x.nombre }))
  return (
    <Seccion titulo={t('nivel2.pestanas.equipos')} ayuda={t('nivel2.equipos.ayuda')}
      accion={<BotonAgregar visible={ctx.edita} texto={t('nivel2.equipos.nuevo')} onClick={() => setDialogo({ abierto: true })} />}>
      {equipos.isPending ? <Cargando /> : lista.length === 0 ? <EstadoVacio texto={t('nivel2.equipos.vacio')} /> : (
        <ul className="divide-y">
          {lista.map((x) => {
            const tu = turno(x.turno_id)
            return (
              <Fila key={x.id} inactiva={!x.activo} acciones={<AccionesFila editable={ctx.edita} activo={x.activo}
                onEditar={() => setDialogo({ abierto: true, fila: x })} onActivar={(activo) => baja.mutate({ id: x.id, activo }, alError)} />}>
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  {x.nombre} <Inactivo activo={x.activo} />
                  {x.activo && !x.lider_id && <ChipEstado tono="advertencia" texto={t('nivel2.equipos.sin_lider')} />}
                </p>
                <p className="text-sm text-muted-foreground">
                  {[tu ? `${tu.nombre} · ${horario(tu.hora_desde, tu.hora_hasta).texto}` : t('nivel2.equipos.sin_turno'),
                    x.lider && t('nivel2.equipos.lidera', { persona: x.lider.nombre || x.lider.correo })].filter(Boolean).join(' · ')}
                </p>
              </Fila>
            )
          })}
        </ul>
      )}
      <EquipoDialogo servicio={ctx.servicio} abierto={dialogo.abierto} fila={dialogo.fila} turnos={opcionesTurnos}
        onCerrar={() => setDialogo({ abierto: false })} />
    </Seccion>
  )
}

// --- Puestos y competencias (de la organización) ----------------------------------

type Puesto = NonNullable<ReturnType<typeof usePuestos>['data']>[number]
type Competencia = NonNullable<ReturnType<typeof useCompetencias>['data']>[number]
type PC = NonNullable<ReturnType<typeof usePuestoCompetencias>['data']>[number]

function Puestos({ ctx }: { ctx: Ctx }) {
  const puestos = usePuestos()
  const competencias = useCompetencias()
  const requeridas = usePuestoCompetencias()
  const bajaPuesto = useBaja('puestos')
  const bajaComp = useBaja('competencias')
  const bajaPC = useBaja('puesto_competencias')
  const [dPuesto, setDPuesto] = useState<{ abierto: boolean; fila?: Puesto }>({ abierto: false })
  const [dComp, setDComp] = useState<{ abierto: boolean; fila?: Competencia }>({ abierto: false })
  const [dPC, setDPC] = useState<{ puesto: Puesto | null; fila?: PC }>({ puesto: null })
  // Puestos y competencias son de la organización: no dependen del estado del servicio.
  const edita = ctx.gestiona && ctx.modo !== 'cerrado'
  const comps = competencias.data ?? []
  const nombreComp = (id: string) => comps.find((c) => c.id === id)?.nombre ?? ''

  return (
    <div className="space-y-4">
      <Seccion titulo={t('nivel2.puestos.titulo')} ayuda={t('nivel2.puestos.ayuda')}
        accion={<BotonAgregar visible={edita} texto={t('nivel2.puestos.nuevo')} onClick={() => setDPuesto({ abierto: true })} />}>
        {puestos.isPending ? <Cargando /> : (puestos.data ?? []).length === 0 ? <EstadoVacio texto={t('nivel2.puestos.vacio')} /> : (
          <ul className="divide-y">
            {puestos.data!.map((p) => {
              const suyas = (requeridas.data ?? []).filter((r) => r.puesto_id === p.id)
              const disponibles = comps.filter((c) => c.activo && !suyas.some((r) => r.competencia_id === c.id))
              return (
                <Fila key={p.id} inactiva={!p.activo} acciones={<AccionesFila editable={edita} activo={p.activo}
                  onEditar={() => setDPuesto({ abierto: true, fila: p })} onActivar={(activo) => bajaPuesto.mutate({ id: p.id, activo }, alError)} />}>
                  <p className="flex flex-wrap items-center gap-2 font-semibold">{p.nombre} <Inactivo activo={p.activo} /></p>
                  {p.mision && <p className="text-sm text-muted-foreground">{p.mision}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {suyas.length === 0 && <span className="text-sm text-muted-foreground">{t('nivel2.puestos.sin_competencias')}</span>}
                    {suyas.map((r) => (
                      <span key={r.id} className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[13px]">
                        <span className="font-semibold">{nombreComp(r.competencia_id)}</span>
                        <span className="text-muted-foreground">{t('nivel2.puestos.nivel_corto', { n: r.nivel_requerido })}</span>
                        {r.critica && <ChipEstado tono="error" texto={t('nivel2.puestos.critica_corta')} className="px-1.5" />}
                        {edita && <button type="button" className="ml-1 rounded px-1 text-muted-foreground hover:text-foreground"
                          aria-label={t('nivel2.puestos.quitar', { competencia: nombreComp(r.competencia_id) })}
                          onClick={() => bajaPC.mutate({ id: r.id, activo: false }, alError)}>×</button>}
                      </span>
                    ))}
                    {edita && p.activo && disponibles.length > 0 && (
                      <Button variant="ghost" size="sm" className="h-9" onClick={() => setDPC({ puesto: p })}><Plus /> {t('nivel2.puestos.sumar_competencia')}</Button>
                    )}
                  </div>
                </Fila>
              )
            })}
          </ul>
        )}
      </Seccion>

      <Seccion titulo={t('nivel2.competencias.titulo')} ayuda={t('nivel2.competencias.ayuda')}
        accion={<BotonAgregar visible={edita} texto={t('nivel2.competencias.nueva')} onClick={() => setDComp({ abierto: true })} />}>
        {competencias.isPending ? <Cargando /> : comps.length === 0 ? <EstadoVacio texto={t('nivel2.competencias.vacio')} /> : (
          <ul className="divide-y">
            {comps.map((c) => {
              const d = (c.niveles_descriptos ?? {}) as Record<string, string>
              return (
                <Fila key={c.id} inactiva={!c.activo} acciones={<AccionesFila editable={edita} activo={c.activo}
                  onEditar={() => setDComp({ abierto: true, fila: c })} onActivar={(activo) => bajaComp.mutate({ id: c.id, activo }, alError)} />}>
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    {c.nombre} {c.categoria && <ChipEstado tono="neutro" texto={c.categoria} />} <Inactivo activo={c.activo} />
                  </p>
                  {Object.keys(d).length > 0 && (
                    <ol className="mt-1 grid gap-x-4 text-sm text-muted-foreground sm:grid-cols-2">
                      {Object.entries(d).sort().map(([n, texto]) => <li key={n}><span className="font-semibold">{n}.</span> {texto}</li>)}
                    </ol>
                  )}
                </Fila>
              )
            })}
          </ul>
        )}
      </Seccion>

      <PuestoDialogo servicio={ctx.servicio} abierto={dPuesto.abierto} fila={dPuesto.fila} onCerrar={() => setDPuesto({ abierto: false })} />
      <CompetenciaDialogo servicio={ctx.servicio} abierto={dComp.abierto} fila={dComp.fila} onCerrar={() => setDComp({ abierto: false })} />
      <PuestoCompetenciaDialogo servicio={ctx.servicio} abierto={!!dPC.puesto} puesto={dPC.puesto} fila={dPC.fila}
        competencias={comps.filter((c) => c.activo && !(requeridas.data ?? []).some((r) => r.puesto_id === dPC.puesto?.id && r.competencia_id === c.id))
          .map((c) => ({ valor: c.id, texto: c.nombre }))}
        onCerrar={() => setDPC({ puesto: null })} />
    </div>
  )
}

// --- Dotación exigida: mapeo a puesto y turno (D-019) ------------------------------

function Dotacion({ ctx }: { ctx: Ctx }) {
  const requisitos = useRequisitosDotacion(ctx.servicio)
  const puestos = usePuestos()
  const turnos = useTurnos(ctx.servicio)
  const guardar = useGuardar('requisitos_dotacion', ctx.servicio)
  const lista = requisitos.data ?? []
  const sinMapear = lista.filter((r) => !requisitoMapeado(r)).length
  const mapear = (id: string, campo: 'puesto_id' | 'turno_id', valor: string) =>
    guardar.mutate({ id, fila: { [campo]: valor === SIN ? null : valor } }, { onSuccess: () => toast.success(t('comun.guardado')), ...alError })

  return (
    <Seccion titulo={t('nivel2.dotacion.titulo')} ayuda={t('nivel2.dotacion.ayuda')}>
      {requisitos.isPending ? <Cargando /> : lista.length === 0 ? <EstadoVacio texto={t('nivel2.dotacion.vacio')} /> : <>
        {sinMapear > 0 && <p className="mb-2 text-sm font-semibold text-advertencia">{t('nivel2.dotacion.faltan', { n: sinMapear })}</p>}
        <ul className="divide-y">
          {lista.map((r) => (
            <li key={r.id} className="grid gap-3 py-3 md:grid-cols-[minmax(0,1fr)_14rem_14rem] md:items-center">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  {t('nivel1.dotacion.linea', { n: r.cantidad, puesto: r.puesto_nombre })}
                  {requisitoMapeado(r)
                    ? <ChipEstado tono="ok" texto={t('nivel2.dotacion.mapeado')} />
                    : <ChipEstado tono="advertencia" texto={t('nivel2.dotacion.sin_mapear')} />}
                </p>
                <p className="text-sm text-muted-foreground">
                  {r.turno ? t('nivel2.dotacion.pliego_turno', { turno: r.turno }) : t('nivel2.dotacion.pliego_sin_turno')}
                  {r.certificacion_exigida && ` · ${t('nivel1.dotacion.certificacion_n', { cert: r.certificacion_exigida })}`}
                </p>
              </div>
              <SelectMapeo etiqueta={t('nivel2.dotacion.puesto')} valor={r.puesto_id} habilitado={ctx.edita}
                opciones={(puestos.data ?? []).filter((p) => p.activo || p.id === r.puesto_id).map((p) => ({ valor: p.id, texto: p.nombre }))}
                ninguno={t('nivel2.dotacion.elegi_puesto')} onCambio={(v) => mapear(r.id, 'puesto_id', v)} />
              <SelectMapeo etiqueta={t('nivel2.dotacion.turno')} valor={r.turno_id} habilitado={ctx.edita}
                opciones={(turnos.data ?? []).filter((x) => x.activo || x.id === r.turno_id).map((x) => ({ valor: x.id, texto: x.nombre }))}
                ninguno={t('nivel2.dotacion.todo_el_servicio')} onCambio={(v) => mapear(r.id, 'turno_id', v)} />
            </li>
          ))}
        </ul>
      </>}
    </Seccion>
  )
}

function SelectMapeo({ etiqueta, valor, opciones, ninguno, habilitado, onCambio }: {
  etiqueta: string; valor: string | null; opciones: { valor: string; texto: string }[]; ninguno: string
  habilitado: boolean; onCambio: (v: string) => void
}) {
  return (
    <Select value={valor ?? SIN} onValueChange={onCambio} disabled={!habilitado}>
      <SelectTrigger aria-label={etiqueta} className="h-11 w-full"><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value={SIN}>{ninguno}</SelectItem>
        {opciones.map((o) => <SelectItem key={o.valor} value={o.valor}>{o.texto}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}

// --- Catálogo de servicios -------------------------------------------------------

type ItemCatalogo = NonNullable<ReturnType<typeof useCatalogoServicios>['data']>[number]

function Catalogo({ ctx }: { ctx: Ctx }) {
  const catalogo = useCatalogoServicios(ctx.servicio)
  const baja = useBaja('catalogo_servicios')
  const [dialogo, setDialogo] = useState<{ abierto: boolean; fila?: ItemCatalogo }>({ abierto: false })
  const lista = catalogo.data ?? []
  return (
    <Seccion titulo={t('nivel2.pestanas.catalogo')} ayuda={t('nivel2.catalogo.ayuda')}
      accion={<BotonAgregar visible={ctx.edita} texto={t('nivel2.catalogo.nuevo')} onClick={() => setDialogo({ abierto: true })} />}>
      {catalogo.isPending ? <Cargando /> : lista.length === 0 ? <EstadoVacio texto={t('nivel2.catalogo.vacio')} /> : (
        <ul className="divide-y">
          {lista.map((x) => (
            <Fila key={x.id} inactiva={!x.activo} acciones={<AccionesFila editable={ctx.edita} activo={x.activo}
              onEditar={() => setDialogo({ abierto: true, fila: x })} onActivar={(activo) => baja.mutate({ id: x.id, activo }, alError)} />}>
              <p className="flex flex-wrap items-center gap-2 font-semibold">
                {x.nombre} {x.canal && <ChipEstado tono="info" texto={x.canal} />} <Inactivo activo={x.activo} />
              </p>
              <p className="text-sm text-muted-foreground">{[x.horario, x.descripcion].filter(Boolean).join(' · ')}</p>
            </Fila>
          ))}
        </ul>
      )}
      <CatalogoDialogo servicio={ctx.servicio} abierto={dialogo.abierto} fila={dialogo.fila} onCerrar={() => setDialogo({ abierto: false })} />
    </Seccion>
  )
}

// --- Indicadores -----------------------------------------------------------------

type Indicador = NonNullable<ReturnType<typeof useIndicadoresN2>['data']>[number]

function Indicadores({ ctx }: { ctx: Ctx }) {
  const indicadores = useIndicadoresN2(ctx.servicio)
  const baja = useBaja('indicadores')
  const [dialogo, setDialogo] = useState<{ abierto: boolean; fila?: Indicador }>({ abierto: false })
  const lista = indicadores.data ?? []
  return (
    <Seccion titulo={t('nivel2.pestanas.indicadores')} ayuda={t('nivel2.indicadores.ayuda')}
      accion={<BotonAgregar visible={ctx.edita} texto={t('nivel2.indicadores.nuevo')} onClick={() => setDialogo({ abierto: true })} />}>
      {indicadores.isPending ? <Cargando /> : lista.length === 0 ? <EstadoVacio texto={t('nivel2.indicadores.vacio')} /> : (
        <ul className="divide-y">
          {lista.map((i) => (
            <Fila key={i.id} inactiva={!i.activo} acciones={<AccionesFila editable={ctx.edita} activo={i.activo}
              onEditar={() => setDialogo({ abierto: true, fila: i })}
              onActivar={i.ans_id ? undefined : (activo) => baja.mutate({ id: i.id, activo }, alError)} />}>
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[13px] text-muted-foreground">{i.codigo}</span>
                <span className="font-semibold">{i.nombre}</span>
                <ChipEstado tono={i.ans_id ? 'info' : 'neutro'} texto={i.ans_id ? t('nivel2.indicadores.del_contrato') : t('nivel2.indicadores.propio')} />
                {i.activo && !i.responsable_id && <ChipEstado tono="advertencia" texto={t('nivel2.indicadores.sin_responsable')} />}
                <Inactivo activo={i.activo} />
              </p>
              <p className="text-sm">
                <span className="font-semibold">{i.sentido && t(`nivel1.sentidos_corto.${i.sentido}`)} {numero(i.meta)} {i.unidad}</span>
                <span className="text-muted-foreground">
                  {[i.frecuencia && t(`nivel1.ventanas.${i.frecuencia}`), t(`nivel1.indicadores.fuente_${i.fuente}`),
                    i.umbral_alerta !== null && t('nivel2.indicadores.alerta_en', { n: numero(i.umbral_alerta) }),
                    i.responsable && t('nivel1.obligaciones.a_cargo', { persona: i.responsable.nombre || i.responsable.correo }),
                  ].filter(Boolean).map((x) => ` · ${x}`).join('')}
                </span>
              </p>
              {i.formula && <p className="mt-1 text-sm text-muted-foreground">{i.formula}</p>}
            </Fila>
          ))}
        </ul>
      )}
      <IndicadorDialogo servicio={ctx.servicio} abierto={dialogo.abierto} fila={dialogo.fila} onCerrar={() => setDialogo({ abierto: false })} />
    </Seccion>
  )
}

// --- Plan de transición ------------------------------------------------------------

type Tarea = NonNullable<ReturnType<typeof usePlanTransicion>['data']>[number]

function Plan({ ctx }: { ctx: Ctx }) {
  const o = useOrganizacion()
  const plan = usePlanTransicion(ctx.servicio)
  const baja = useBaja('plan_transicion')
  const mover = useTareaTransicion(ctx.servicio)
  const [dialogo, setDialogo] = useState<{ abierto: boolean; fila?: Tarea }>({ abierto: false })
  const lista = plan.data ?? []
  const hechas = lista.filter((x) => x.activo && x.estado === 'hecha').length
  const activas = lista.filter((x) => x.activo).length
  const hoy = hoyIso()
  return (
    <Seccion titulo={t('nivel2.pestanas.plan')} ayuda={t('nivel2.plan.ayuda')}
      accion={<BotonAgregar visible={ctx.edita} texto={t('nivel2.plan.nueva')} onClick={() => setDialogo({ abierto: true })} />}>
      {plan.isPending ? <Cargando /> : lista.length === 0 ? <EstadoVacio texto={t('nivel2.plan.vacio')} /> : <>
        <p className="mb-2 text-sm font-semibold">{t('nivel2.plan.avance', { hechas, total: activas })}</p>
        <ul className="divide-y">
          {lista.map((x) => {
            const mueve = x.activo && ctx.modo === 'editable' && (ctx.gestiona || x.responsable_id === o.usuario?.id)
            return (
              <Fila key={x.id} inactiva={!x.activo} acciones={
                <div className="flex flex-wrap gap-1">
                  {mueve && siguientesTarea(x.estado).map((e) => (
                    <Button key={e} variant="outline" className="h-11" disabled={mover.isPending}
                      onClick={() => mover.mutate({ tarea: x.id, estado: e }, alError)}>{x.estado === 'hecha' ? t('nivel2.plan.reabrir') : t(`nivel2.plan.mover_${e}`)}</Button>
                  ))}
                  <AccionesFila editable={ctx.edita} activo={x.activo}
                    onEditar={() => setDialogo({ abierto: true, fila: x })} onActivar={(activo) => baja.mutate({ id: x.id, activo }, alError)} />
                </div>}>
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[13px] text-muted-foreground">{x.codigo}</span>
                  <ChipEstado estado={x.estado} texto={t(`nivel2.plan.estados.${x.estado}`)} />
                  {tareaVencida(x, hoy) && <ChipEstado estado="vencida" texto={t('nivel2.plan.vencida')} />}
                  <Inactivo activo={x.activo} />
                </p>
                <p className="mt-1 font-semibold">{x.titulo}</p>
                <p className="text-sm text-muted-foreground">
                  {[x.responsable && t('nivel1.obligaciones.a_cargo', { persona: x.responsable.nombre || x.responsable.correo }),
                    x.fecha_limite && t('nivel2.plan.para_el', { fecha: formatoFecha(x.fecha_limite) })].filter(Boolean).join(' · ')}
                </p>
                {x.descripcion && <p className="mt-1 text-sm">{x.descripcion}</p>}
              </Fila>
            )
          })}
        </ul>
      </>}
      <TareaDialogo servicio={ctx.servicio} abierto={dialogo.abierto} fila={dialogo.fila} onCerrar={() => setDialogo({ abierto: false })} />
    </Seccion>
  )
}

// --- Rondas de la compuerta N2 ------------------------------------------------------

function Rondas({ servicio }: { servicio: string }) {
  const aprobaciones = useAprobaciones(servicio)
  const rondas = (aprobaciones.data ?? []).filter((a) => a.compuerta === 'N2')
  return (
    <Seccion titulo={t('nivel2.aprobacion.titulo')} ayuda={t('nivel2.aprobacion.ayuda')}>
      {aprobaciones.isPending ? <Cargando /> : rondas.length === 0 ? <EstadoVacio texto={t('nivel2.aprobacion.vacio')} /> : (
        <ol className="divide-y">
          {rondas.map((a) => (
            <li key={a.id} className="py-3">
              <p className="flex flex-wrap items-center gap-2">
                <ChipEstado tono={a.resultado === 'aprobada' ? 'ok' : a.resultado === 'observada' ? 'advertencia' : 'revision'}
                  texto={t(`nivel1.aprobacion.${a.resultado}`)} />
                <span className="text-sm text-muted-foreground">
                  {t('nivel2.aprobacion.pedida', { persona: a.solicitante?.nombre ?? '', fecha: formatoFechaHora(a.solicitado_en) })}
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
  )
}
