import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, X, Zap } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { claseMarca, CopiarExcel, filaClickeable } from '@/components/aldia/Bandeja'
import { Cargando } from '@/components/aldia/Cargando'
import { Campo } from '@/components/aldia/Campo'
import { ChipEstado, type Tono } from '@/components/aldia/ChipEstado'
import { DialogoTransicion } from '@/components/aldia/DialogoTransicion'
import { EstadoVacio } from '@/components/aldia/EstadoVacio'
import { Dato } from '@/components/aldia/Ficha'
import { opcionesDe, SelectCampo } from '@/components/aldia/Formulario'
import { Hero } from '@/components/aldia/Hero'
import { MapaEtapas } from '@/components/aldia/MapaEtapas'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useOrganizacion, useSincronizarServicio } from '@/app/organizacion'
import { useCatalogo, useServicio } from '@/features/definicion/hooks'
import { t } from '@/i18n'
import { formatoFechaHora } from '@/lib/fechas'
import { mensajeError } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { Historial } from './FichaAccion'
import { useEventos, useEventoTransicion, useOpcionesResponsables, useRegistrarEvento, type Evento } from './hooks'
import { etapaEvento, ETAPAS_EVENTO, GRAVEDADES, gravedadExigeAccion, pasosEvento, TIPOS_ACCION, type PasoEvento } from './reglas'

const alError = { onError: (e: unknown) => toast.error(mensajeError(e)) }
const TONO_GRAVEDAD: Record<string, Tono> = { baja: 'neutro', media: 'info', alta: 'advertencia', critica: 'error' }
const PENDIENTES = ['registrado', 'clasificado']

// --- Alta rápida (menos de un minuto) ---------------------------------------------------

const ahoraLocal = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

const esquemaEvento = z.object({
  tipo_evento: z.string().min(1, t('comun.obligatorio')),
  descripcion: z.string().trim().min(5, t('eventos.nuevo.descripcion_corta')),
  fecha_ocurrencia: z.string().min(1, t('comun.obligatorio')),
  ticket: z.string(),
  contencion: z.string(),
})

export function NuevoEvento() {
  const { id = '' } = useParams()
  const o = useOrganizacion()
  const navigate = useNavigate()
  const servicio = useServicio(id)
  const tipos = useCatalogo('tipo_evento')
  const registrar = useRegistrarEvento(id)
  const f = useForm({
    resolver: zodResolver(esquemaEvento),
    defaultValues: { tipo_evento: '', descripcion: '', fecha_ocurrencia: ahoraLocal(), ticket: '', contencion: '' },
  })
  useSincronizarServicio(id)

  if (servicio.isPending) return <Cargando />
  const s = servicio.data
  if (!s) return <EstadoVacio texto={t('nivel1.no_encontrado')} />
  if (!o.puede('acciones', 'R', s.id)) return <EstadoVacio texto={t('sin_acceso.titulo')} detalle={t('sin_acceso.texto')} />

  return (
    <>
      <Hero titulo={t('eventos.nuevo.titulo')} subtitulo={t('eventos.nuevo.subtitulo', { servicio: s.nombre })} />
      <form className="max-w-2xl space-y-4 rounded-xl bg-card p-4 shadow-sm md:p-6" noValidate
        onSubmit={f.handleSubmit((d) => registrar.mutate(d, {
          ...alError,
          onSuccess: (r) => {
            toast.success(t('eventos.nuevo.registrado', { codigo: r.codigo }))
            navigate(o.veTodo('acciones', s.id) ? `/s/${s.id}/eventos?evento=${r.id}` : '/mis-pendientes')
          },
        }))}>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t('eventos.campos.tipo')}</legend>
          <div className="flex flex-wrap gap-2">
            {(tipos.data ?? []).map((tipo) => (
              <Button key={tipo} type="button" variant={f.watch('tipo_evento') === tipo ? 'default' : 'outline'}
                aria-pressed={f.watch('tipo_evento') === tipo} className="h-11"
                onClick={() => f.setValue('tipo_evento', tipo, { shouldValidate: true })}>{tipo}</Button>
            ))}
          </div>
          {f.formState.errors.tipo_evento && <p role="alert" className="mt-1 text-[13px] font-medium text-error">{f.formState.errors.tipo_evento.message}</p>}
        </fieldset>
        <Campo id="ev-desc" etiqueta={t('eventos.campos.descripcion')} error={f.formState.errors.descripcion?.message} ayuda={t('eventos.nuevo.descripcion_ayuda')}>
          <Textarea id="ev-desc" rows={3} {...f.register('descripcion')} />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="ev-fecha" etiqueta={t('eventos.campos.fecha')} error={f.formState.errors.fecha_ocurrencia?.message}>
            <Input id="ev-fecha" type="datetime-local" className="h-11" {...f.register('fecha_ocurrencia')} />
          </Campo>
          <Campo id="ev-ticket" etiqueta={t('eventos.campos.ticket')}>
            <Input id="ev-ticket" className="h-11" placeholder="INC0012345" {...f.register('ticket')} />
          </Campo>
        </div>
        <Campo id="ev-cont" etiqueta={t('eventos.campos.contencion')} ayuda={t('eventos.nuevo.contencion_ayuda')}>
          <Textarea id="ev-cont" rows={2} {...f.register('contencion')} />
        </Campo>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" className="h-11 font-semibold" disabled={registrar.isPending}><Zap /> {t('eventos.nuevo.registrar')}</Button>
          <Button type="button" variant="ghost" className="h-11" onClick={() => navigate(-1)}>{t('comun.cancelar')}</Button>
        </div>
      </form>
    </>
  )
}

// --- Bandeja de clasificación ---------------------------------------------------------

const FILTROS = ['pendientes', 'con_accion', 'cerrados', 'todos'] as const
type Filtro = (typeof FILTROS)[number]

export function Eventos() {
  const { id = '' } = useParams()
  const o = useOrganizacion()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const servicio = useServicio(id)
  const eventos = useEventos(id)
  const [filtro, setFiltro] = useState<Filtro>('pendientes')
  useSincronizarServicio(id)
  const seleccionado = params.get('evento')
  const lista = useMemo(() => eventos.data ?? [], [eventos.data])
  const visibles = lista.filter((e) =>
    filtro === 'todos' || (filtro === 'pendientes' && PENDIENTES.includes(e.estado))
    || (filtro === 'con_accion' && e.estado === 'con_accion')
    || (filtro === 'cerrados' && ['cerrado_sin_accion', 'descartado'].includes(e.estado)))

  if (servicio.isPending || eventos.isPending) return <Cargando />
  const s = servicio.data
  if (!s) return <EstadoVacio texto={t('nivel1.no_encontrado')} />
  if (!o.puede('acciones', 'V', s.id)) return <EstadoVacio texto={t('sin_acceso.titulo')} detalle={t('sin_acceso.texto')} />

  const actual = lista.find((e) => e.id === seleccionado) ?? null
  const elegir = (e: Evento | null) => setParams(e ? { evento: e.id } : {}, { replace: true })

  return (
    <>
      <Hero titulo={t('eventos.titulo')} subtitulo={`${s.codigo} · ${s.nombre}`}
        acciones={o.puede('acciones', 'R', s.id) && s.estado !== 'finalizado' && (
          <Button className="h-11 font-semibold" onClick={() => navigate(`/s/${s.id}/eventos/nuevo`)}><Plus /> {t('eventos.registrar')}</Button>
        )} />
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1" role="tablist" aria-label={t('eventos.filtro')}>
          {FILTROS.map((f) => (
            <Button key={f} role="tab" aria-selected={filtro === f} variant={filtro === f ? 'default' : 'ghost'} className="h-11" onClick={() => setFiltro(f)}>
              {t(`eventos.filtros.${f}`)}
              {f === 'pendientes' && <span className="ml-1 rounded-full bg-coral-500 px-1.5 text-[12px] text-coral-tinta">{lista.filter((e) => PENDIENTES.includes(e.estado)).length}</span>}
            </Button>
          ))}
        </div>
        <CopiarExcel
          encabezados={[t('eventos.col.codigo'), t('eventos.col.tipo'), t('eventos.col.descripcion'), t('eventos.col.fecha'), t('eventos.col.gravedad'), t('eventos.col.estado')]}
          filas={visibles.map((e) => [e.codigo, e.tipo_evento, e.descripcion, formatoFechaHora(e.fecha_ocurrencia),
            e.gravedad ? t(`gravedad.${e.gravedad}`) : '', t(`estados_evento.${e.estado}`)])} />
      </div>

      <div className={cn('grid gap-4', actual && 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]')}>
        <div>
          {visibles.length === 0 ? <EstadoVacio texto={t('eventos.vacio')} /> : (
            <ul className="space-y-2">
              {visibles.map((e) => {
                const f = filaClickeable(() => elegir(e))
                const marca = e.estado === 'registrado' ? 'pronto' : PENDIENTES.includes(e.estado) ? 'en_curso' : null
                return (
                  <li key={e.id} {...f} aria-current={actual?.id === e.id ? 'true' : undefined}
                    className={cn(f.className, 'rounded-xl bg-card p-4 shadow-sm', claseMarca(marca), actual?.id === e.id && 'ring-2 ring-petroleo-500')}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="font-mono text-[13px] text-muted-foreground">{e.codigo} · {formatoFechaHora(e.fecha_ocurrencia)}</p>
                      <span className="flex gap-1">
                        {e.gravedad && <ChipEstado tono={TONO_GRAVEDAD[e.gravedad]} texto={t(`gravedad.${e.gravedad}`)} />}
                        <ChipEstado estado={e.estado} texto={t(`estados_evento.${e.estado}`)} />
                      </span>
                    </div>
                    <p className="mt-1 font-semibold">{e.tipo_evento}</p>
                    <p className="line-clamp-2 text-sm text-muted-foreground">{e.descripcion}</p>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
        {actual && <PanelEvento e={actual} servicio={s.id} onCerrar={() => elegir(null)} />}
      </div>
    </>
  )
}

function PanelEvento({ e, servicio, onCerrar }: { e: Evento; servicio: string; onCerrar: () => void }) {
  const o = useOrganizacion()
  const transicion = useEventoTransicion()
  const [paso, setPaso] = useState<PasoEvento | null>(null)
  const pasos = pasosEvento(e, o.puede('acciones', 'G', servicio))
  const etapa = etapaEvento(e.estado)
  const sigue = e.estado === 'registrado' ? 'registrado' : e.estado === 'clasificado' ? (e.requiere_accion ? 'clasificado_requiere' : 'clasificado') : e.estado

  return (
    <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start" aria-label={t('eventos.detalle')}>
      <div className="rounded-xl bg-card p-4 shadow-sm md:p-5">
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <p className="font-mono text-[13px] text-muted-foreground">{e.codigo}</p>
            <h2 className="text-lg font-bold">{e.tipo_evento}</h2>
          </div>
          <Button variant="ghost" size="icon-lg" className="size-11" aria-label={t('comun.cerrar')} onClick={onCerrar}><X /></Button>
        </div>
        <dl className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><Dato etiqueta={t('eventos.campos.descripcion')}><p className="whitespace-pre-line">{e.descripcion}</p></Dato></div>
          <Dato etiqueta={t('eventos.campos.fecha')}>{formatoFechaHora(e.fecha_ocurrencia)}</Dato>
          <Dato etiqueta={t('eventos.reporto')}>{e.reportante?.nombre || e.reportante?.correo || '—'}</Dato>
          {e.ticket && <Dato etiqueta={t('eventos.campos.ticket')}>{e.ticket}</Dato>}
          {e.contencion && <Dato etiqueta={t('eventos.campos.contencion')}>{e.contencion}</Dato>}
          {e.clasificacion && <Dato etiqueta={t('eventos.clasificacion')}>{e.clasificacion}</Dato>}
          {e.gravedad && <Dato etiqueta={t('eventos.gravedad')}><ChipEstado tono={TONO_GRAVEDAD[e.gravedad]} texto={t(`gravedad.${e.gravedad}`)} /></Dato>}
          {e.motivo_cierre && <div className="sm:col-span-2"><Dato etiqueta={t('eventos.motivo')}>{e.motivo_cierre}</Dato></div>}
          {e.accion_id && e.accion && (
            <Dato etiqueta={t('eventos.accion')}>
              <Link className="font-semibold text-petroleo-700 underline-offset-2 hover:underline" to={`/s/${servicio}/acciones/${e.accion_id}`}>
                {e.accion.codigo} · {t(`estados_accion.${e.accion.estado}`)}
              </Link>
            </Dato>
          )}
        </dl>
      </div>

      <MapaEtapas etapas={ETAPAS_EVENTO} actual={etapa} textos="eventos.etapas"
        sigue={t(`eventos.sigue.${sigue}`)} quien={PENDIENTES.includes(e.estado) ? t('eventos.quien_gestion') : null}
        acciones={pasos.map((p) => (
          <Button key={p} variant={p === 'descartar' || p === 'cerrar_sin_accion' ? 'outline' : 'default'} className="h-11 font-semibold"
            onClick={() => setPaso(p)}>{t(`eventos.pasos.${p}`)}</Button>
        ))} />

      <Historial entidad="eventos" id={e.id} />

      <DialogoClasificar e={e} abierto={paso === 'clasificar'} onCerrar={() => setPaso(null)} />
      <DialogoCrearAccion e={e} servicio={servicio} abierto={paso === 'crear_accion'} onCerrar={() => setPaso(null)} />
      <DialogoTransicion accion={paso === 'cerrar_sin_accion' || paso === 'descartar' ? paso : null} textos="eventos.dialogo" obligatorio
        pendiente={transicion.isPending} onCerrar={() => setPaso(null)}
        onConfirmar={(motivo) => paso && transicion.mutate({ evento: e.id, accion: paso, datos: { motivo } }, {
          ...alError, onSuccess: () => { toast.success(t(`eventos.hecho_${paso}`)); setPaso(null) },
        })} />
    </aside>
  )
}

function DialogoClasificar({ e, abierto, onCerrar }: { e: Evento; abierto: boolean; onCerrar: () => void }) {
  const transicion = useEventoTransicion()
  const clasificaciones = useCatalogo('clasificacion_evento')
  const [clasificacion, setClasificacion] = useState('')
  const [gravedad, setGravedad] = useState('')
  const [requiere, setRequiere] = useState(false)
  const obligatoria = gravedadExigeAccion(gravedad)
  const cerrar = () => { setClasificacion(''); setGravedad(''); setRequiere(false); onCerrar() }
  return (
    <Dialog open={abierto} onOpenChange={(v) => !v && cerrar()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('eventos.clasificar.titulo', { codigo: e.codigo })}</DialogTitle>
          <DialogDescription>{t('eventos.clasificar.detalle')}</DialogDescription>
        </DialogHeader>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t('eventos.clasificacion')}</legend>
          <div className="flex flex-wrap gap-2">
            {(clasificaciones.data ?? []).map((c) => (
              <Button key={c} type="button" variant={clasificacion === c ? 'default' : 'outline'} aria-pressed={clasificacion === c}
                className="h-11" onClick={() => setClasificacion(c)}>{c}</Button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t('eventos.gravedad')}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {GRAVEDADES.map((g) => (
              <Button key={g} type="button" variant={gravedad === g ? 'default' : 'outline'} aria-pressed={gravedad === g}
                className="h-11" onClick={() => setGravedad(g)}>{t(`gravedad.${g}`)}</Button>
            ))}
          </div>
          {gravedad && <p className="mt-2 text-[13px] text-muted-foreground">{t(`eventos.clasificar.ayuda_${gravedad}`)}</p>}
        </fieldset>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" className="size-5 accent-petroleo-700" checked={obligatoria || requiere} disabled={obligatoria}
            onChange={(ev) => setRequiere(ev.target.checked)} />
          {obligatoria ? t('eventos.clasificar.requiere_obligatoria') : t('eventos.clasificar.requiere')}
        </label>
        <DialogFooter>
          <Button variant="outline" className="h-11" onClick={cerrar}>{t('comun.cancelar')}</Button>
          <Button className="h-11 font-semibold" disabled={!clasificacion || !gravedad || transicion.isPending}
            onClick={() => transicion.mutate({ evento: e.id, accion: 'clasificar', datos: { clasificacion, gravedad, requiere_accion: obligatoria || requiere } }, {
              ...alError, onSuccess: () => { toast.success(t('eventos.hecho_clasificar')); cerrar() },
            })}>{t('eventos.pasos.clasificar')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const esquemaCrear = z.object({
  titulo: z.string().trim().min(1, t('comun.obligatorio')),
  tipo_accion: z.string().min(1),
  responsable_id: z.string().min(1, t('comun.obligatorio')),
  fecha_plan: z.string(),
})

function DialogoCrearAccion({ e, servicio, abierto, onCerrar }: { e: Evento; servicio: string; abierto: boolean; onCerrar: () => void }) {
  const transicion = useEventoTransicion()
  const personas = useOpcionesResponsables(servicio)
  const navigate = useNavigate()
  const f = useForm({
    resolver: zodResolver(esquemaCrear),
    values: { titulo: e.descripcion.slice(0, 120), tipo_accion: 'correctiva', responsable_id: '', fecha_plan: '' },
  })
  return (
    <Dialog open={abierto} onOpenChange={(v) => !v && onCerrar()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('eventos.crear.titulo')}</DialogTitle>
          <DialogDescription>{t('eventos.crear.detalle', { codigo: e.codigo })}</DialogDescription>
        </DialogHeader>
        <form id="form-crear-accion" className="space-y-4" noValidate onSubmit={f.handleSubmit((d) =>
          transicion.mutate({ evento: e.id, accion: 'crear_accion', datos: d }, {
            ...alError,
            onSuccess: (accion) => { toast.success(t('eventos.hecho_crear_accion')); onCerrar(); navigate(`/s/${servicio}/acciones/${accion}`) },
          }))}>
          <Campo id="ca-titulo" etiqueta={t('acciones.campos.titulo')} error={f.formState.errors.titulo?.message}>
            <Input id="ca-titulo" className="h-11" {...f.register('titulo')} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="ca-tipo" etiqueta={t('acciones.campos.tipo')}>
              <SelectCampo control={f.control} name="tipo_accion" id="ca-tipo" opciones={opcionesDe(TIPOS_ACCION, 'tipos_accion')} />
            </Campo>
            <Campo id="ca-resp" etiqueta={t('acciones.campos.responsable')} error={f.formState.errors.responsable_id?.message}>
              <SelectCampo control={f.control} name="responsable_id" id="ca-resp" opciones={personas} />
            </Campo>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ca-fecha">{t('acciones.campos.fecha_plan')}</Label>
            <Input id="ca-fecha" type="date" className="h-11" {...f.register('fecha_plan')} />
          </div>
        </form>
        <DialogFooter>
          <Button variant="outline" className="h-11" onClick={onCerrar}>{t('comun.cancelar')}</Button>
          <Button type="submit" form="form-crear-accion" className="h-11 font-semibold" disabled={transicion.isPending}>{t('eventos.pasos.crear_accion')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
