import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { claseMarca, CopiarExcel, filaClickeable, TextoMarca } from '@/components/aldia/Bandeja'
import { Cargando } from '@/components/aldia/Cargando'
import { EstadoVacio } from '@/components/aldia/EstadoVacio'
import { Hero } from '@/components/aldia/Hero'
import { Button } from '@/components/ui/button'
import { useOrganizacion } from '@/app/organizacion'
import { t } from '@/i18n'
import { formatoFecha, hoyIso } from '@/lib/fechas'
import { cn } from '@/lib/utils'
import { useMisPendientes, useResolverEnlace, useVencimientosServicio, type Pendiente } from './hooks'
import { diasDelMes, grupoPendiente, marcaVencimiento, porFecha, type Grupo } from './reglas'

const GRUPOS: Grupo[] = ['vencidos', 'semana', 'proximos']

// --- Mis pendientes (pantalla 10) -----------------------------------------------------

export function MisPendientes() {
  const o = useOrganizacion()
  const navigate = useNavigate()
  const pendientes = useMisPendientes()
  const hoy = hoyIso()
  // Sin elección de la persona, se abre el primer grupo que tiene algo.
  const [grupo, setGrupo] = useState<Grupo | null>(null)
  const porGrupo = useMemo(() => {
    const r: Record<Grupo, Pendiente[]> = { vencidos: [], semana: [], proximos: [] }
    for (const p of [...(pendientes.data ?? [])].sort(porFecha)) r[grupoPendiente(p.fecha, hoy)].push(p)
    return r
  }, [pendientes.data, hoy])
  const elegido: Grupo = grupo ?? GRUPOS.find((g) => porGrupo[g].length > 0) ?? 'vencidos'

  if (pendientes.isPending) return <Cargando />
  const actual = o.servicioActual
  const lista = porGrupo[elegido]
  const total = pendientes.data?.length ?? 0

  return (
    <>
      <Hero titulo={t('pendientes.titulo')} subtitulo={total === 0 ? t('pendientes.subtitulo_vacio') : total === 1 ? t('pendientes.subtitulo_uno') : t('pendientes.subtitulo', { n: total })}
        acciones={actual && o.puede('acciones', 'R', actual.id) && (
          <Button className="h-11 font-semibold" onClick={() => navigate(`/s/${actual.id}/eventos/nuevo`)}><Plus /> {t('eventos.registrar')}</Button>
        )} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="grid w-full grid-cols-3 gap-1 rounded-xl bg-muted p-1 sm:w-auto" role="tablist" aria-label={t('pendientes.grupos')}>
          {GRUPOS.map((g) => (
            <button key={g} type="button" role="tab" aria-selected={elegido === g} onClick={() => setGrupo(g)}
              className={cn('min-h-11 rounded-lg px-3 text-sm font-semibold transition-colors sm:min-w-36',
                elegido === g ? 'bg-card shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
              {t(`pendientes.${g}`)}
              <span className={cn('ml-1.5 rounded-full px-1.5 text-[12px]',
                g === 'vencidos' && porGrupo[g].length > 0 ? 'bg-error text-white' : 'bg-background')}>{porGrupo[g].length}</span>
            </button>
          ))}
        </div>
        <CopiarExcel encabezados={[t('pendientes.col.que'), t('pendientes.col.codigo'), t('pendientes.col.titulo'), t('pendientes.col.servicio'), t('pendientes.col.fecha')]}
          filas={lista.map((p) => [t(`pendientes.verbos.${p.verbo}`), p.codigo, p.titulo, p.servicio, formatoFecha(p.fecha)])} />
      </div>

      {total === 0 ? <EstadoVacio texto={t('pendientes.vacio')} detalle={t('pendientes.vacio_detalle')} />
        : lista.length === 0 ? <EstadoVacio texto={t(`pendientes.vacio_${elegido}`)} /> : (
          <ul className="space-y-2" role="tabpanel">
            {lista.map((p) => <FilaPendiente key={`${p.tipo}-${p.ref_id}`} p={p} hoy={hoy} />)}
          </ul>
        )}
    </>
  )
}

function FilaPendiente({ p, hoy }: { p: Pendiente; hoy: string }) {
  const navigate = useNavigate()
  const marca = marcaVencimiento(p.fecha, hoy)
  const f = filaClickeable(() => navigate(p.destino))
  return (
    <li {...f} className={cn(f.className, 'flex flex-wrap items-center gap-3 rounded-xl bg-card p-4 shadow-sm', claseMarca(marca))}>
      <TextoMarca marca={marca} />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-muted-foreground">
          {t(`pendientes.tipos.${p.tipo}`)}{p.codigo && <> · <span className="font-mono">{p.codigo}</span></>}{p.servicio && <> · {p.servicio}</>}
        </p>
        <p className="font-semibold">{p.titulo}</p>
        <p className={cn('text-sm', marca === 'vencido' ? 'font-semibold text-error' : 'text-muted-foreground')}>
          {p.fecha ? t(marca === 'vencido' ? 'mapa.vencio' : 'mapa.vence', { fecha: formatoFecha(p.fecha) }) : t('pendientes.sin_fecha')}
        </p>
      </div>
      <span className="inline-flex min-h-11 items-center rounded-lg bg-petroleo-700 px-4 text-sm font-semibold text-white" aria-hidden="true">
        {t(`pendientes.verbos.${p.verbo}`)}
      </span>
    </li>
  )
}

// --- Calendario de vencimientos (pantalla 15) -------------------------------------------

type Item = { clave: string; fecha: string; texto: string; destino: string; tono: 'error' | 'advertencia' | 'info' }

export function Calendario() {
  const o = useOrganizacion()
  const hoy = hoyIso()
  const [mes, setMes] = useState(() => ({ anio: Number(hoy.slice(0, 4)), mes: Number(hoy.slice(5, 7)) - 1 }))
  const [todoServicio, setTodoServicio] = useState(false)
  const dias = useMemo(() => diasDelMes(mes.anio, mes.mes), [mes])
  const desde = dias[0].fecha
  const hasta = dias[dias.length - 1].fecha
  const servicio = o.servicioActual
  const veTodo = !!servicio && o.veTodo('acciones', servicio.id)
  const pendientes = useMisPendientes()
  const servicioVenc = useVencimientosServicio(servicio?.id, desde, hasta, veTodo && todoServicio)

  const items = useMemo(() => {
    const r: Item[] = (pendientes.data ?? []).filter((p) => p.fecha && p.fecha >= desde && p.fecha <= hasta).map((p) => ({
      clave: `p-${p.tipo}-${p.ref_id}`, fecha: p.fecha!, texto: `${t(`pendientes.verbos.${p.verbo}`)}: ${p.titulo}`, destino: p.destino,
      tono: p.fecha! < hoy ? 'error' : 'advertencia',
    }))
    if (todoServicio && servicioVenc.data) {
      const ya = new Set(r.map((x) => x.destino + x.fecha))
      for (const a of servicioVenc.data.acciones) {
        const destino = `/s/${a.servicio_id}/acciones/${a.id}`
        if (!ya.has(destino + a.proximo_vencimiento)) r.push({ clave: `a-${a.id}`, fecha: a.proximo_vencimiento!, texto: `${a.codigo} · ${a.titulo}`, destino, tono: 'info' })
      }
      for (const x of servicioVenc.data.tareas) {
        r.push({ clave: `t-${x.id}`, fecha: x.fecha_limite!, texto: x.titulo, destino: `/s/${x.servicio_id}/acciones/${x.accion_id}`, tono: 'info' })
      }
    }
    return r
  }, [pendientes.data, servicioVenc.data, todoServicio, desde, hasta, hoy])

  const nombreMes = new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(mes.anio, mes.mes, 1)))
  const mover = (n: number) => setMes((m) => { const d = new Date(Date.UTC(m.anio, m.mes + n, 1)); return { anio: d.getUTCFullYear(), mes: d.getUTCMonth() } })
  const delMes = items.filter((i) => i.fecha.slice(0, 7) === `${mes.anio}-${String(mes.mes + 1).padStart(2, '0')}`).sort((a, b) => a.fecha.localeCompare(b.fecha))

  if (pendientes.isPending) return <Cargando />
  return (
    <>
      <Hero titulo={t('calendario.titulo')} subtitulo={t('calendario.subtitulo')} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-lg" className="size-11" aria-label={t('calendario.anterior')} onClick={() => mover(-1)}><ChevronLeft /></Button>
          <h2 className="min-w-44 text-center text-lg font-bold capitalize" aria-live="polite">{nombreMes}</h2>
          <Button variant="ghost" size="icon-lg" className="size-11" aria-label={t('calendario.siguiente')} onClick={() => mover(1)}><ChevronRight /></Button>
        </div>
        {veTodo && (
          <Button variant={todoServicio ? 'secondary' : 'ghost'} aria-pressed={todoServicio} className="h-11" onClick={() => setTodoServicio(!todoServicio)}>
            {t('calendario.todo_servicio', { servicio: servicio!.nombre })}
          </Button>
        )}
      </div>

      {/* Escritorio: grilla del mes */}
      <div className="hidden overflow-hidden rounded-xl bg-card shadow-sm md:block">
        <div className="grid grid-cols-7 border-b text-center text-[13px] font-semibold text-muted-foreground">
          {[1, 2, 3, 4, 5, 6, 7].map((d) => <div key={d} className="py-2">{t(`nivel2.dias.${d}`)}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {dias.map((d) => {
            const delDia = items.filter((i) => i.fecha === d.fecha)
            return (
              <div key={d.fecha} className={cn('min-h-28 border-r border-b p-1.5 [&:nth-child(7n)]:border-r-0', !d.delMes && 'bg-muted/40')}>
                <p className={cn('mb-1 text-[13px] font-semibold', d.fecha === hoy && 'inline-grid size-6 place-items-center rounded-full bg-petroleo-700 text-white', !d.delMes && 'text-muted-foreground')}>
                  {Number(d.fecha.slice(8))}
                </p>
                <ul className="space-y-1">
                  {delDia.map((i) => (
                    <li key={i.clave}>
                      <Link to={i.destino} className={cn('block truncate rounded px-1.5 py-1 text-[12px] font-medium hover:underline',
                        { error: 'bg-error-fondo text-error', advertencia: 'bg-advertencia-fondo text-advertencia', info: 'bg-info-fondo text-info' }[i.tono])}>
                        {i.texto}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </div>

      {/* Celular: agenda del mes */}
      <div className="md:hidden">
        {delMes.length === 0 ? <EstadoVacio texto={t('calendario.vacio')} /> : (
          <ul className="space-y-2">
            {delMes.map((i) => (
              <li key={i.clave}>
                <Link to={i.destino} className={cn('flex min-h-11 items-center gap-3 rounded-xl bg-card p-3 shadow-sm', claseMarca(i.tono === 'error' ? 'vencido' : i.tono === 'advertencia' ? 'pronto' : 'en_curso'))}>
                  <span className="w-12 shrink-0 text-center font-bold">{formatoFecha(i.fecha).slice(0, 5)}</span>
                  <span className="min-w-0 truncate">{i.texto}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}

// --- Enlaces directos /r/<entidad>/<id> (§17.1) ----------------------------------------

export function Enlace() {
  const { entidad = '', id = '' } = useParams()
  const ruta = useResolverEnlace(entidad, id)
  if (ruta.isPending) return <Cargando />
  if (ruta.data) return <Navigate to={ruta.data} replace />
  return (
    <EstadoVacio texto={t('enlace.no_disponible')} detalle={t('enlace.no_disponible_detalle')}
      accion={<Button asChild className="h-11 font-semibold"><Link to="/mis-pendientes">{t('enlace.ir_pendientes')}</Link></Button>} />
  )
}
