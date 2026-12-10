import { CheckCircle2, CirclePause, CirclePlay, CircleStop, Plus, Rocket, TriangleAlert } from 'lucide-react'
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useOrganizacion } from '@/app/organizacion'
import { useBaja, useChecklist, useEquipos, usePuestos } from '@/features/construccion/hooks'
import { checklistOk, type ModoNivel } from '@/features/construccion/reglas'
import { useAprobaciones, useServicio, useTransicion, type AccionCircuito } from '@/features/definicion/hooks'
import { nivelHabilitado } from '@/features/definicion/reglas'
import { t } from '@/i18n'
import { formatoFecha, hoyIso } from '@/lib/fechas'
import { mensajeError } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { MiembroDialogo } from './Dialogos'
import { useCertificaciones, useDotacionReal, useMiembros } from './hooks'
import { accionesServicio, modoNivel3, nombreDe, ordenCertificacion, pideMotivo, resumenDotacion, vigente } from './reglas'

const alError = { onError: (e: unknown) => toast.error(mensajeError(e)) }
const ICONOS: Partial<Record<AccionCircuito, typeof Rocket>> = {
  habilitar_n3: Rocket, suspender: CirclePause, reanudar: CirclePlay, finalizar: CircleStop,
}

type Ctx = { servicio: string; modo: ModoNivel; edita: boolean }
export type Miembro = NonNullable<ReturnType<typeof useMiembros>['data']>[number]

export function Equipo() {
  const { id = '' } = useParams()
  const o = useOrganizacion()
  const servicio = useServicio(id)

  if (servicio.isPending) return <Cargando />
  const s = servicio.data
  if (!s) return <EstadoVacio texto={t('nivel1.no_encontrado')} />
  if (!o.puede('nivel3', 'V', s.id)) return <EstadoVacio texto={t('sin_acceso.titulo')} detalle={t('sin_acceso.texto')} />

  const modo = modoNivel3(s.estado)
  const ctx: Ctx = { servicio: s.id, modo, edita: o.puede('nivel3', 'G', s.id) && modo === 'editable' }
  const h = nivelHabilitado(3, s.estado)

  return (
    <>
      <Hero titulo={s.nombre} subtitulo={`${s.codigo} · ${t('nivel3.titulo')}`}
        acciones={<ChipEstado estado={s.estado} texto={t(`estados_servicio.${s.estado}`)} className="text-sm" />} />
      <Niveles servicio={s.id} estado={s.estado} actual={3} />
      {modo === 'bloqueado' ? (
        <EstadoVacio texto={t(`nivel1.bloqueo_${h.motivo}`)} detalle={t('nivel3.bloqueado_detalle')} />
      ) : !o.veTodo('nivel3', s.id) ? (
        <Seccion titulo={t('nivel3.lo_propio.titulo')} ayuda={t('nivel3.lo_propio.ayuda')}>
          <Button asChild className="h-11 font-semibold"><Link to={`/s/${s.id}/persona/${o.usuario?.id}`}>{t('nivel3.lo_propio.ver')}</Link></Button>
        </Seccion>
      ) : <>
        <Circuito servicio={s.id} estado={s.estado} />
        <Tabs defaultValue="dotacion">
          <div className="mb-4 overflow-x-auto">
            <TabsList>
              <TabsTrigger value="dotacion" className="min-h-9 px-3">{t('nivel3.pestanas.dotacion')}</TabsTrigger>
              <TabsTrigger value="miembros" className="min-h-9 px-3">{t('nivel3.pestanas.miembros')}</TabsTrigger>
              <TabsTrigger value="certificaciones" className="min-h-9 px-3">{t('nivel3.pestanas.certificaciones')}</TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="dotacion"><Dotacion servicio={s.id} /></TabsContent>
          <TabsContent value="miembros"><Miembros ctx={ctx} /></TabsContent>
          <TabsContent value="certificaciones"><Certificaciones servicio={s.id} /></TabsContent>
        </Tabs>
      </>}
    </>
  )
}

// --- Circuito: compuerta N3 y estados del servicio ------------------------------------

function Circuito({ servicio, estado }: { servicio: string; estado: string }) {
  const o = useOrganizacion()
  const aprobaciones = useAprobaciones(servicio)
  const checklist = useChecklist(servicio, 'n3', estado === 'listo_operar')
  const transicion = useTransicion(servicio)
  const [dialogo, setDialogo] = useState<AccionCircuito | null>(null)
  const acciones = accionesServicio(estado, {
    pm: o.puede('nivel2', 'G', servicio) && o.puede('nivel3', 'G', servicio),
    direccion: o.puede('nivel1', 'A', servicio),
  })
  const n3 = aprobaciones.data?.find((a) => a.compuerta === 'N3' && a.resultado === 'aprobada')

  let texto: ReactNode
  let tono = 'bg-secondary text-secondary-foreground'
  if (estado === 'listo_operar') {
    texto = <>
      <p className="font-semibold">{t('nivel3.circuito.listo')}</p>
      {checklist.data && <Checklist items={checklist.data} textos="nivel3.checklist" />}
    </>
  } else if (estado === 'en_operacion') {
    tono = 'bg-ok-fondo text-ok'
    texto = <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="size-5" aria-hidden="true" />
      {t('nivel3.circuito.en_operacion', { persona: n3?.resolutor?.nombre ?? '', fecha: formatoFecha(n3?.resuelto_en) })}</p>
  } else if (estado === 'suspendido') {
    tono = 'bg-error-fondo text-error'
    texto = <p className="font-semibold">{t('nivel3.circuito.suspendido')}</p>
  } else {
    texto = <p className="font-semibold">{t('nivel3.circuito.finalizado')}</p>
  }

  return (
    <>
      <section className={cn('mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl p-4', tono)} aria-live="polite">
        <div className="min-w-0 flex-1">{texto}</div>
        {acciones.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {acciones.map((a) => {
              const Icono = ICONOS[a] ?? Rocket
              const principal = a === 'habilitar_n3' || a === 'reanudar'
              return (
                <Button key={a} variant={principal ? 'default' : 'outline'} className={cn('h-11', principal ? 'font-semibold' : 'bg-card')}
                  disabled={a === 'habilitar_n3' && !checklistOk(checklist.data)} onClick={() => setDialogo(a)}>
                  <Icono /> {t(`nivel3.circuito.${a}`)}
                </Button>
              )
            })}
          </div>
        )}
      </section>
      <DialogoTransicion accion={dialogo} textos="nivel3.circuito" obligatorio={pideMotivo(dialogo)}
        onCerrar={() => setDialogo(null)} pendiente={transicion.isPending}
        onConfirmar={(comentario) => transicion.mutate({ accion: dialogo!, comentario }, {
          onSuccess: () => { toast.success(t(`nivel3.circuito.hecho_${dialogo}`)); setDialogo(null) },
          ...alError,
        })} />
    </>
  )
}

// --- Dotación real contra exigida ------------------------------------------------------

function Dotacion({ servicio }: { servicio: string }) {
  const dotacion = useDotacionReal(servicio)
  const filas = dotacion.data ?? []
  const total = resumenDotacion(filas)
  return (
    <Seccion titulo={t('nivel3.dotacion.titulo')} ayuda={t('nivel3.dotacion.ayuda')}>
      {dotacion.isPending ? <Cargando /> : filas.length === 0 ? <EstadoVacio texto={t('nivel3.dotacion.vacio')} /> : <>
        {total.faltante > 0 ? (
          <p role="status" className="mb-3 flex items-start gap-2 rounded-lg bg-error-fondo p-3 font-semibold text-error">
            <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            {t('nivel3.dotacion.faltan', { n: total.faltante, real: total.real, exigida: total.exigida })}
          </p>
        ) : (
          <p role="status" className="mb-3 flex items-center gap-2 rounded-lg bg-ok-fondo p-3 font-semibold text-ok">
            <CheckCircle2 className="size-5" aria-hidden="true" /> {t('nivel3.dotacion.completa', { real: total.real, exigida: total.exigida })}
          </p>
        )}
        <ul className="divide-y">
          {filas.map((f, i) => (
            <li key={`${f.puesto_id}-${f.turno_id}-${i}`} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="min-w-0">
                <p className="font-semibold">{f.puesto_nombre ?? t('nivel3.dotacion.sin_puesto')}</p>
                <p className="text-sm text-muted-foreground">{f.turno_nombre ?? t('nivel2.dotacion.todo_el_servicio')}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-lg font-bold tabular-nums">{t('comun.de', { a: f.real ?? 0, b: f.exigida ?? 0 })}</span>
                {(f.faltante ?? 0) > 0
                  ? <ChipEstado tono="error" texto={t('nivel3.dotacion.falta_n', { n: f.faltante ?? 0 })} />
                  : (f.exigida ?? 0) === 0
                    ? <ChipEstado tono="info" texto={t('nivel3.dotacion.sin_exigencia')} />
                    : <ChipEstado tono="ok" texto={t('nivel3.dotacion.cubierto')} />}
              </div>
            </li>
          ))}
        </ul>
      </>}
    </Seccion>
  )
}

// --- Miembros por equipo ----------------------------------------------------------------

function Miembros({ ctx }: { ctx: Ctx }) {
  const miembros = useMiembros(ctx.servicio)
  const equipos = useEquipos(ctx.servicio)
  const puestos = usePuestos()
  const baja = useBaja('miembros')
  const [dialogo, setDialogo] = useState<{ abierto: boolean; fila?: Miembro }>({ abierto: false })
  const lista = miembros.data ?? []
  const certs = useCertificaciones(ctx.servicio, lista.filter((m) => m.activo).map((m) => m.usuario_id))
  const hoy = hoyIso()
  const nombrePuesto = (id: string | null) => puestos.data?.find((p) => p.id === id)?.nombre
  const grupos = [
    ...(equipos.data ?? []).map((e) => ({ id: e.id as string | null, nombre: e.nombre, lider: e.lider_id })),
    { id: null, nombre: t('nivel3.miembros.sin_equipo'), lider: null },
  ].map((g) => ({ ...g, miembros: lista.filter((m) => m.equipo_id === g.id) })).filter((g) => g.miembros.length > 0 || g.id !== null)

  const alertaCerts = (usuario: string) => {
    const suyas = (certs.data ?? []).filter((c) => c.usuario_id === usuario && c.activo)
    const vencidas = suyas.filter((c) => c.estado === 'vencida').length
    const porVencer = suyas.filter((c) => c.estado === 'por_vencer').length
    return <>
      {vencidas > 0 && <ChipEstado estado="vencida" texto={t('nivel3.certificaciones.n_vencidas', { n: vencidas })} />}
      {porVencer > 0 && <ChipEstado estado="por_vencer" texto={t('nivel3.certificaciones.n_por_vencer', { n: porVencer })} />}
    </>
  }

  return (
    <Seccion titulo={t('nivel3.pestanas.miembros')} ayuda={t('nivel3.miembros.ayuda')}
      accion={ctx.edita ? <Button className="h-11 font-semibold" onClick={() => setDialogo({ abierto: true })}><Plus /> {t('nivel3.miembros.nuevo')}</Button> : null}>
      {miembros.isPending ? <Cargando /> : lista.length === 0 ? <EstadoVacio texto={t('nivel3.miembros.vacio')} /> : (
        <div className="space-y-5">
          {grupos.map((g) => (
            <div key={g.id ?? 'sin'}>
              <h3 className="flex flex-wrap items-center gap-2 border-b pb-1 font-bold">
                {g.nombre}
                <span className="text-sm font-normal text-muted-foreground">
                  {t('nivel3.miembros.n_personas', { n: g.miembros.filter((m) => vigente(m, hoy)).length })}
                </span>
                {g.id && !g.lider && <ChipEstado tono="advertencia" texto={t('nivel2.equipos.sin_lider')} />}
              </h3>
              {g.miembros.length === 0 ? <p className="py-3 text-sm text-muted-foreground">{t('nivel3.miembros.equipo_vacio')}</p> : (
                <ul className="divide-y">
                  {g.miembros.map((m) => (
                    <Fila key={m.id} inactiva={!m.activo} acciones={<AccionesFila editable={ctx.edita} activo={m.activo}
                      onEditar={() => setDialogo({ abierto: true, fila: m })}
                      onActivar={(activo) => baja.mutate({
                        id: m.id, activo,
                        extra: { fecha_egreso: activo ? null : (m.fecha_ingreso > hoy ? m.fecha_ingreso : hoy) },
                      }, alError)} />}>
                      <p className="flex flex-wrap items-center gap-2">
                        <Link to={`/s/${ctx.servicio}/persona/${m.usuario_id}`} className="font-semibold text-petroleo-700 underline-offset-4 hover:underline">
                          {nombreDe(m.persona)}
                        </Link>
                        {m.activo && m.fecha_ingreso > hoy && <ChipEstado tono="info" texto={t('nivel3.miembros.ingresa', { fecha: formatoFecha(m.fecha_ingreso) })} />}
                        {!m.activo && <ChipEstado tono="neutro" texto={t('nivel3.miembros.egreso', { fecha: formatoFecha(m.fecha_egreso) })} />}
                        {m.activo && alertaCerts(m.usuario_id)}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {[nombrePuesto(m.puesto_id) ?? t('nivel3.miembros.sin_puesto'),
                          m.alias_herramienta && t('nivel3.miembros.alias_n', { alias: m.alias_herramienta }),
                          m.coordinador && t('nivel3.miembros.coordina', { persona: nombreDe(m.coordinador) }),
                        ].filter(Boolean).join(' · ')}
                      </p>
                    </Fila>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
      <MiembroDialogo servicio={ctx.servicio} abierto={dialogo.abierto} fila={dialogo.fila}
        equipos={(equipos.data ?? []).filter((e) => e.activo).map((e) => ({ valor: e.id, texto: e.nombre }))}
        puestos={(puestos.data ?? []).filter((p) => p.activo).map((p) => ({ valor: p.id, texto: p.nombre }))}
        ocupados={lista.filter((m) => m.activo).map((m) => m.usuario_id)}
        onCerrar={() => setDialogo({ abierto: false })} />
    </Seccion>
  )
}

// --- Certificaciones y vencimientos del equipo ---------------------------------------------

function Certificaciones({ servicio }: { servicio: string }) {
  const miembros = useMiembros(servicio)
  const activos = (miembros.data ?? []).filter((m) => m.activo)
  const certs = useCertificaciones(servicio, activos.map((m) => m.usuario_id))
  const lista = (certs.data ?? []).filter((c) => c.activo)
    .sort((a, b) => ordenCertificacion(a.estado) - ordenCertificacion(b.estado) || (a.vence ?? '9').localeCompare(b.vence ?? '9'))
  const persona = (uid: string | null) => activos.find((m) => m.usuario_id === uid)
  return (
    <Seccion titulo={t('nivel3.pestanas.certificaciones')} ayuda={t('nivel3.certificaciones.ayuda_equipo')}>
      {miembros.isPending || (activos.length > 0 && certs.isPending) ? <Cargando /> : lista.length === 0 ? (
        <EstadoVacio texto={t('nivel3.certificaciones.vacio_equipo')} />
      ) : (
        <ul className="divide-y">
          {lista.map((c) => {
            const m = persona(c.usuario_id)
            return (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <p className="font-semibold">{c.nombre}</p>
                  <p className="text-sm text-muted-foreground">
                    {m && <Link to={`/s/${servicio}/persona/${m.usuario_id}`} className="text-petroleo-700 underline-offset-4 hover:underline">{nombreDe(m.persona)}</Link>}
                    {c.emisor && ` · ${c.emisor}`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm">{c.vence ? t('nivel3.certificaciones.vence_el', { fecha: formatoFecha(c.vence) }) : ''}</span>
                  <ChipEstado estado={c.estado ?? ''} texto={t(`nivel3.certificaciones.estados.${c.estado}`)} />
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Seccion>
  )
}
