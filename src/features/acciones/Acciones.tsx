import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { z } from 'zod'
import { claseMarca, CopiarExcel, filaClickeable, LeyendaMarcas, TextoMarca } from '@/components/aldia/Bandeja'
import { Cargando } from '@/components/aldia/Cargando'
import { Campo } from '@/components/aldia/Campo'
import { ChipEstado } from '@/components/aldia/ChipEstado'
import { EstadoVacio } from '@/components/aldia/EstadoVacio'
import { DialogoFila, opcionesDe, SelectCampo } from '@/components/aldia/Formulario'
import { Hero } from '@/components/aldia/Hero'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { useOrganizacion, useSincronizarServicio } from '@/app/organizacion'
import { useServicio } from '@/features/definicion/hooks'
import { t } from '@/i18n'
import { formatoFecha, hoyIso } from '@/lib/fechas'
import { cn } from '@/lib/utils'
import { useAcciones, useCrearAccion, useOpcionesResponsables, type Accion } from './hooks'
import { marcaVencimiento, TIPOS_ACCION } from './reglas'

const FILTROS = ['abiertas', 'verificacion', 'cerradas', 'todas'] as const
type Filtro = (typeof FILTROS)[number]
const ABIERTAS = ['abierta', 'en_analisis', 'en_ejecucion']

export function filtrar(lista: Accion[], filtro: Filtro, soloMias: boolean, yo?: string) {
  return lista.filter((a) =>
    (filtro === 'todas'
      || (filtro === 'abiertas' && ABIERTAS.includes(a.estado))
      || (filtro === 'verificacion' && a.estado === 'en_verificacion')
      || (filtro === 'cerradas' && ['cerrada', 'cancelada'].includes(a.estado)))
    && (!soloMias || a.responsable_id === yo))
}

export function Acciones() {
  const { id = '' } = useParams()
  const o = useOrganizacion()
  const navigate = useNavigate()
  const servicio = useServicio(id)
  const acciones = useAcciones(id)
  const personas = useOpcionesResponsables(id)
  const [filtro, setFiltro] = useState<Filtro>('abiertas')
  const [soloMias, setSoloMias] = useState(false)
  const [nueva, setNueva] = useState(false)
  useSincronizarServicio(id)
  const hoy = hoyIso()
  const lista = useMemo(() => acciones.data ?? [], [acciones.data])
  const visibles = useMemo(() => filtrar(lista, filtro, soloMias, o.usuario?.id), [lista, filtro, soloMias, o.usuario?.id])

  if (servicio.isPending || acciones.isPending) return <Cargando />
  const s = servicio.data
  if (!s) return <EstadoVacio texto={t('nivel1.no_encontrado')} />
  if (!o.puede('acciones', 'V', s.id)) return <EstadoVacio texto={t('sin_acceso.titulo')} detalle={t('sin_acceso.texto')} />

  const nombre = (uid: string | null) => personas.find((p) => p.valor === uid)?.texto ?? '—'
  const abiertas = lista.filter((a) => ABIERTAS.includes(a.estado))
  const cerradas = lista.filter((a) => a.estado === 'cerrada')
  const kpi = [
    { etiqueta: t('acciones.kpi.abiertas'), valor: String(abiertas.length) },
    { etiqueta: t('acciones.kpi.vencidas'), valor: t('comun.de', { a: lista.filter((a) => a.vencida).length, b: abiertas.length + lista.filter((a) => a.estado === 'en_verificacion').length }) },
    { etiqueta: t('acciones.kpi.verificacion'), valor: String(lista.filter((a) => a.estado === 'en_verificacion').length) },
    { etiqueta: t('acciones.kpi.eficaces'), valor: t('comun.de', { a: cerradas.filter((a) => a.ronda === 1).length, b: cerradas.length }) },
  ]
  const abrir = (a: Accion) => navigate(`/s/${s.id}/acciones/${a.id}`)

  return (
    <>
      <Hero titulo={t('acciones.titulo')} subtitulo={`${s.codigo} · ${s.nombre}`}
        acciones={o.puede('acciones', 'G', s.id) && s.estado !== 'finalizado' && (
          <Button className="h-11 font-semibold" onClick={() => setNueva(true)}><Plus /> {t('acciones.nueva')}</Button>
        )} />

      <section className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="KPI">
        {kpi.map((k) => (
          <div key={k.etiqueta} className="rounded-xl bg-card p-4 shadow-sm">
            <p className="text-sm text-muted-foreground">{k.etiqueta}</p>
            <p className="mt-1 text-2xl font-extrabold tracking-tight">{k.valor}</p>
          </div>
        ))}
      </section>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1" role="tablist" aria-label={t('acciones.filtro')}>
          {FILTROS.map((f) => (
            <Button key={f} role="tab" aria-selected={filtro === f} variant={filtro === f ? 'default' : 'ghost'}
              className="h-11" onClick={() => setFiltro(f)}>{t(`acciones.filtros.${f}`)}</Button>
          ))}
          <Button variant={soloMias ? 'secondary' : 'ghost'} aria-pressed={soloMias} className="h-11" onClick={() => setSoloMias(!soloMias)}>
            {t('acciones.solo_mias')}
          </Button>
        </div>
        <CopiarExcel
          encabezados={[t('acciones.col.codigo'), t('acciones.col.titulo'), t('acciones.col.estado'), t('acciones.col.responsable'), t('acciones.col.vence'), t('acciones.col.avance'), t('acciones.col.ronda')]}
          filas={visibles.map((a) => [a.codigo, a.titulo, t(`estados_accion.${a.estado}`), (a.responsable_nombre ?? nombre(a.responsable_id)),
            formatoFecha(a.proximo_vencimiento), `${a.avance}%`, a.ronda])} />
      </div>
      <div className="mb-3"><LeyendaMarcas /></div>

      {visibles.length === 0 ? <EstadoVacio texto={t('acciones.vacio')} /> : <>
        {/* Escritorio: tabla con la fila entera clickeable */}
        <div className="hidden overflow-hidden rounded-xl bg-card shadow-sm md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">{t('acciones.col.codigo')}</TableHead>
                <TableHead>{t('acciones.col.titulo')}</TableHead>
                <TableHead>{t('acciones.col.estado')}</TableHead>
                <TableHead>{t('acciones.col.responsable')}</TableHead>
                <TableHead>{t('acciones.col.vence')}</TableHead>
                <TableHead className="pr-4">{t('acciones.col.avance')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibles.map((a) => {
                const marca = marcaVencimiento(a.proximo_vencimiento, hoy, ABIERTAS.includes(a.estado) || a.estado === 'en_verificacion')
                const f = filaClickeable(() => abrir(a))
                return (
                  <TableRow key={a.id} {...f} className={cn(f.className, claseMarca(marca))} aria-label={`${a.codigo} ${a.titulo}`}>
                    <TableCell className="pl-3 font-mono text-[13px]"><TextoMarca marca={marca} />{a.codigo}</TableCell>
                    <TableCell className="max-w-80 whitespace-normal font-semibold">{a.titulo}</TableCell>
                    <TableCell><EstadoAccion a={a} /></TableCell>
                    <TableCell>{(a.responsable_nombre ?? nombre(a.responsable_id))}</TableCell>
                    <TableCell className={cn(marca === 'vencido' && 'font-semibold text-error')}>{formatoFecha(a.proximo_vencimiento)}</TableCell>
                    <TableCell className="pr-4">{(a.tareas_total ?? 0) > 0 ? t('acciones.tareas_de', { a: a.tareas_hechas ?? 0, b: a.tareas_total ?? 0 }) : '—'}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
        {/* Celular: tarjetas */}
        <ul className="space-y-2 md:hidden">
          {visibles.map((a) => {
            const marca = marcaVencimiento(a.proximo_vencimiento, hoy, ABIERTAS.includes(a.estado) || a.estado === 'en_verificacion')
            const f = filaClickeable(() => abrir(a))
            return (
              <li key={a.id} {...f} className={cn(f.className, 'rounded-xl bg-card p-4 shadow-sm', claseMarca(marca))}>
                <TextoMarca marca={marca} />
                <div className="flex items-start justify-between gap-2">
                  <p className="font-mono text-[13px] text-muted-foreground">{a.codigo}</p>
                  <EstadoAccion a={a} />
                </div>
                <p className="mt-1 font-semibold">{a.titulo}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {(a.responsable_nombre ?? nombre(a.responsable_id))} · <span className={cn(marca === 'vencido' && 'font-semibold text-error')}>{formatoFecha(a.proximo_vencimiento)}</span>
                </p>
              </li>
            )
          })}
        </ul>
      </>}

      <NuevaAccion servicio={s.id} abierto={nueva} onCerrar={() => setNueva(false)} />
    </>
  )
}

export function EstadoAccion({ a }: { a: { estado: string; ronda: number; vencida?: boolean | null } }) {
  return (
    <span className="flex flex-wrap items-center gap-1">
      <ChipEstado estado={a.estado} texto={t(`estados_accion.${a.estado}`)} />
      {a.ronda > 1 && !['cerrada', 'cancelada'].includes(a.estado) && <ChipEstado tono="advertencia" texto={t('acciones.ronda', { n: a.ronda })} />}
      {a.vencida && <ChipEstado tono="error" texto={t('acciones.vencida')} />}
    </span>
  )
}

const esquemaNueva = z.object({
  titulo: z.string().trim().min(1, t('comun.obligatorio')),
  descripcion: z.string().trim().min(1, t('comun.obligatorio')),
  tipo_accion: z.string().min(1),
  origen: z.string().min(1),
  responsable_id: z.string().min(1, t('comun.obligatorio')),
  fecha_plan: z.string(),
})
type Nueva = z.infer<typeof esquemaNueva>
const VACIA: Nueva = { titulo: '', descripcion: '', tipo_accion: 'mejora', origen: 'otro', responsable_id: '', fecha_plan: '' }

function NuevaAccion({ servicio, abierto, onCerrar }: { servicio: string; abierto: boolean; onCerrar: () => void }) {
  const crear = useCrearAccion(servicio)
  const personas = useOpcionesResponsables(servicio)
  const navigate = useNavigate()
  return (
    <DialogoFila abierto={abierto} onCerrar={onCerrar} titulo={t('acciones.nueva')} descripcion={t('acciones.nueva_ayuda')}
      esquema={esquemaNueva} vacio={VACIA}
      guardar={async (d) => {
        const r = await crear.mutateAsync(d)
        navigate(`/s/${servicio}/acciones/${r.id}`)
      }}>
      {(f) => <>
        <Campo id="acc-titulo" etiqueta={t('acciones.campos.titulo')} error={f.formState.errors.titulo?.message}>
          <Input id="acc-titulo" className="h-11" {...f.register('titulo')} />
        </Campo>
        <Campo id="acc-desc" etiqueta={t('acciones.campos.descripcion')} error={f.formState.errors.descripcion?.message}>
          <Textarea id="acc-desc" rows={3} {...f.register('descripcion')} />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="acc-tipo" etiqueta={t('acciones.campos.tipo')}>
            <SelectCampo control={f.control} name="tipo_accion" id="acc-tipo" opciones={opcionesDe(TIPOS_ACCION, 'tipos_accion')} />
          </Campo>
          <Campo id="acc-origen" etiqueta={t('acciones.campos.origen')}>
            <SelectCampo control={f.control} name="origen" id="acc-origen"
              opciones={opcionesDe(['otro', 'queja', 'auditoria', 'migracion'], 'origenes')} />
          </Campo>
          <Campo id="acc-resp" etiqueta={t('acciones.campos.responsable')} error={f.formState.errors.responsable_id?.message}>
            <SelectCampo control={f.control} name="responsable_id" id="acc-resp" opciones={personas} />
          </Campo>
          <Campo id="acc-fecha" etiqueta={t('acciones.campos.fecha_plan')}>
            <Input id="acc-fecha" type="date" className="h-11" {...f.register('fecha_plan')} />
          </Campo>
        </div>
      </>}
    </DialogoFila>
  )
}
