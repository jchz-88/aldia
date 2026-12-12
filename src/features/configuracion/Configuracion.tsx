import { zodResolver } from '@hookform/resolvers/zod'
import { Fragment, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Cargando } from '@/components/aldia/Cargando'
import { Campo } from '@/components/aldia/Campo'
import { EstadoVacio } from '@/components/aldia/EstadoVacio'
import { Hero } from '@/components/aldia/Hero'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useOrganizacion } from '@/app/organizacion'
import { t } from '@/i18n'
import { formatoFecha, formatoFechaHora } from '@/lib/fechas'
import { MODULOS, PERFILES, VERBOS } from '@/lib/permisos'
import { mensajeError } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import {
  useCambiarPermiso, useCambios, useCatalogos, useFeriados, useGuardarCatalogo, useGuardarFeriado,
  useGuardarParametro, useGuardarPlantilla, useParametros, usePermisosOrg, usePlantillas,
} from './hooks'

const alError = { onError: (e: unknown) => toast.error(mensajeError(e)) }
const tarjeta = 'rounded-xl bg-card p-4 shadow-sm md:p-5'

/** Parámetros que son reglas y plazos del sistema de gestión (van a Estructura del SGC, D-024). */
export const PARAMETROS_SGC = [
  'dotacion_minima_pct', 'dias_aviso_certificacion', 'dias_recordatorio_dotacion', 'max_rondas_accion',
  'dias_aviso_vencimiento', 'dias_recordatorio_vencido', 'dia_corte',
]

/**
 * Configuración dividida (D-024): «organizacion» es lo técnico (permisos, parámetros técnicos,
 * plantillas de aviso, registro de cambios); «sgc» es la Estructura del SGC (catálogos, reglas y
 * plazos, feriados). Procesos se suma en la Etapa 7.
 */
export function Configuracion({ seccion }: { seccion: 'organizacion' | 'sgc' }) {
  const o = useOrganizacion()
  const editable = o.puede('organizacion', 'C')
  const plantillasEditables = editable || o.puede('comunicacion', 'G')
  const pestanas = seccion === 'organizacion'
    ? [['permisos', t('configuracion.permisos')], ['parametros', t('configuracion.parametros_tecnicos')],
       ['plantillas', t('configuracion.plantillas')], ['cambios', t('configuracion.cambios')]] as const
    : [['catalogos', t('configuracion.catalogos')], ['reglas', t('configuracion.reglas')],
       ['feriados', t('configuracion.feriados')]] as const

  return (
    <>
      <Hero titulo={t(seccion === 'organizacion' ? 'configuracion.titulo' : 'configuracion.titulo_sgc')}
        subtitulo={t(seccion === 'organizacion' ? 'configuracion.subtitulo' : 'configuracion.subtitulo_sgc', { organizacion: o.org?.nombre ?? '' })} />
      {!editable && <p className="mb-4 rounded-lg bg-secondary p-3 text-sm text-secondary-foreground">{t('configuracion.solo_lectura')}</p>}
      <Tabs key={seccion} defaultValue={pestanas[0][0]}>
        <div className="mb-4 overflow-x-auto">
          <TabsList>
            {pestanas.map(([v, texto]) => <TabsTrigger key={v} value={v} className="min-h-9 px-3">{texto}</TabsTrigger>)}
          </TabsList>
        </div>
        {seccion === 'organizacion' ? <>
          <TabsContent value="permisos"><Permisos editable={editable} /></TabsContent>
          <TabsContent value="parametros"><Parametros editable={editable} incluir={(c) => !PARAMETROS_SGC.includes(c)} /></TabsContent>
          <TabsContent value="plantillas"><Plantillas editable={plantillasEditables} /></TabsContent>
          <TabsContent value="cambios"><Cambios /></TabsContent>
        </> : <>
          <TabsContent value="catalogos"><Catalogos editable={editable} /></TabsContent>
          <TabsContent value="reglas"><Parametros editable={editable} incluir={(c) => PARAMETROS_SGC.includes(c)} /></TabsContent>
          <TabsContent value="feriados"><Feriados editable={editable} /></TabsContent>
        </>}
      </Tabs>
    </>
  )
}

// --- Permisos ---------------------------------------------------------------

function Permisos({ editable }: { editable: boolean }) {
  const permisos = usePermisosOrg()
  const cambiar = useCambiarPermiso()
  if (permisos.isPending) return <Cargando />
  const filas = permisos.data ?? []
  const buscar = (perfil: string, modulo: string, verbo: string) =>
    filas.find((p) => p.perfil === perfil && p.modulo === modulo && p.verbo === verbo)

  return (
    <section className={tarjeta}>
      <p className="mb-4 text-sm text-muted-foreground">{t('configuracion.permisos_ayuda')}</p>
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 bg-card p-2 text-left font-semibold">{t('usuarios.perfil')}</th>
              {MODULOS.map((m) => (
                <th key={m} scope="col" className="min-w-28 p-2 text-left align-bottom text-[13px] font-semibold">{t(`modulos.${m}`)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PERFILES.map((perfil) => (
              <tr key={perfil} className="odd:bg-muted/40">
                <th scope="row" className="sticky left-0 z-10 bg-inherit p-2 text-left font-semibold whitespace-nowrap">
                  <span className="bg-card px-1">{t(`perfiles.${perfil}`)}</span>
                </th>
                {MODULOS.map((modulo) => (
                  <td key={modulo} className="p-2">
                    <div className="flex gap-1">
                      {VERBOS.map((verbo) => {
                        const p = buscar(perfil, modulo, verbo)
                        const activo = !!p?.activo
                        const etiqueta = `${t(`perfiles.${perfil}`)} · ${t(`modulos.${modulo}`)} · ${t(`verbos.${verbo}`)}`
                        return (
                          <button key={verbo} type="button" disabled={!editable || cambiar.isPending} aria-pressed={activo} aria-label={etiqueta} title={etiqueta}
                            onClick={() => cambiar.mutate({ id: p?.id, perfil, modulo, verbo, activo: !activo }, alError)}
                            className={cn('grid size-7 place-items-center rounded-md text-[12px] font-bold transition-colors',
                              activo ? 'bg-petroleo-500 text-white' : 'bg-muted text-muted-foreground/60',
                              editable && 'hover:ring-2 hover:ring-ring/40', !editable && !activo && 'opacity-50')}>
                            {verbo}
                          </button>
                        )
                      })}
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

// --- Catálogos --------------------------------------------------------------

const catalogoEsquema = z.object({
  catalogo: z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9_]*$/, t('comun.obligatorio')),
  valor: z.string().trim().min(1, t('comun.obligatorio')),
})

function Catalogos({ editable }: { editable: boolean }) {
  const catalogos = useCatalogos()
  const guardar = useGuardarCatalogo()
  const f = useForm({ resolver: zodResolver(catalogoEsquema), defaultValues: { catalogo: '', valor: '' } })
  if (catalogos.isPending) return <Cargando />
  const filas = catalogos.data ?? []
  const grupos = [...new Set(filas.map((c) => c.catalogo))]

  return (
    <div className="space-y-4">
      {editable && (
        <form className={cn(tarjeta, 'grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end')} noValidate
          onSubmit={f.handleSubmit((d) => guardar.mutate({ ...d, orden: filas.filter((c) => c.catalogo === d.catalogo).length + 1 }, {
            ...alError, onSuccess: () => f.reset({ catalogo: d.catalogo, valor: '' }),
          }))}>
          <Campo id="cat-catalogo" etiqueta={t('configuracion.catalogo')} error={f.formState.errors.catalogo?.message}>
            <Input id="cat-catalogo" list="cat-existentes" className="h-11" {...f.register('catalogo')} />
            <datalist id="cat-existentes">{grupos.map((g) => <option key={g} value={g} />)}</datalist>
          </Campo>
          <Campo id="cat-valor" etiqueta={t('configuracion.nuevo_valor')} error={f.formState.errors.valor?.message}>
            <Input id="cat-valor" className="h-11" {...f.register('valor')} />
          </Campo>
          <Button type="submit" className="h-11 font-semibold" disabled={guardar.isPending}>{t('comun.agregar')}</Button>
        </form>
      )}
      {grupos.length === 0 ? <EstadoVacio texto={t('configuracion.catalogos_vacio')} /> : grupos.map((g) => (
        <section key={g} className={tarjeta}>
          <h3 className="mb-3 font-mono text-sm font-semibold">{g}</h3>
          <ul className="divide-y">
            {filas.filter((c) => c.catalogo === g).map((c) => (
              <li key={c.id} className="flex min-h-11 items-center justify-between gap-2 py-1">
                <span className={cn(!c.activo && 'text-muted-foreground line-through')}>{c.valor}</span>
                {editable && (
                  <Button variant="ghost" className="h-11" onClick={() => guardar.mutate({ id: c.id, activo: !c.activo }, alError)}>
                    {c.activo ? t('comun.dar_de_baja') : t('comun.reactivar')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

// --- Parámetros -------------------------------------------------------------

function Parametros({ editable, incluir }: { editable: boolean; incluir: (clave: string) => boolean }) {
  const o = useOrganizacion()
  const parametros = useParametros()
  const guardar = useGuardarParametro()
  const [borrador, setBorrador] = useState<Record<string, string>>({})
  if (parametros.isPending) return <Cargando />
  const filas = parametros.data ?? []
  const globales = filas.filter((p) => p.organizacion_id === null && incluir(p.clave))

  return (
    <section className={cn(tarjeta, 'p-0 md:p-0')}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">{t('configuracion.parametro')}</TableHead>
            <TableHead>{t('configuracion.valor_general')}</TableHead>
            <TableHead className="pr-4">{t('configuracion.valor_org')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {globales.map((g) => {
            const propio = filas.find((p) => p.organizacion_id === o.org?.id && p.clave === g.clave)
            const esTexto = g.valor_texto !== null
            const actual = propio?.activo ? String((esTexto ? propio.valor_texto : propio.valor_num) ?? '') : ''
            const valor = borrador[g.clave] ?? actual
            return (
              <TableRow key={g.clave}>
                <TableCell className="pl-4 whitespace-normal">
                  <p className="font-mono text-[13px] font-semibold">{g.clave}</p>
                  <p className="text-sm text-muted-foreground">{g.descripcion}</p>
                </TableCell>
                <TableCell>{g.valor_num ?? g.valor_texto}</TableCell>
                <TableCell className="pr-4">
                  {editable ? (
                    <form className="flex gap-2" onSubmit={(e) => {
                      e.preventDefault()
                      guardar.mutate(esTexto
                        ? { id: propio?.id, clave: g.clave, valor_texto: valor === '' ? null : valor.trim() }
                        : { id: propio?.id, clave: g.clave, valor_num: valor === '' ? null : Number(valor) }, {
                        ...alError, onSuccess: () => { toast.success(t('comun.guardado')); setBorrador((b) => { const r = { ...b }; delete r[g.clave]; return r }) },
                      })
                    }}>
                      <Input type={esTexto ? 'text' : 'number'} className={cn('h-11', esTexto ? 'w-56' : 'w-24')} value={valor}
                        placeholder={String((esTexto ? g.valor_texto : g.valor_num) ?? '')}
                        aria-label={`${t('configuracion.valor_org')}: ${g.clave}`}
                        onChange={(e) => setBorrador((b) => ({ ...b, [g.clave]: e.target.value }))} />
                      <Button type="submit" variant="secondary" className="h-11" disabled={valor === actual || guardar.isPending}>{t('comun.guardar')}</Button>
                    </form>
                  ) : (actual || '—')}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </section>
  )
}

// --- Feriados ---------------------------------------------------------------

const feriadoEsquema = z.object({
  fecha: z.string().min(1, t('comun.obligatorio')),
  nombre: z.string().trim().min(1, t('comun.obligatorio')),
})

function Feriados({ editable }: { editable: boolean }) {
  const feriados = useFeriados()
  const guardar = useGuardarFeriado()
  const f = useForm({ resolver: zodResolver(feriadoEsquema), defaultValues: { fecha: '', nombre: '' } })
  if (feriados.isPending) return <Cargando />
  const filas = feriados.data ?? []

  return (
    <div className="space-y-4">
      {editable && (
        <form className={cn(tarjeta, 'grid gap-3 sm:grid-cols-[auto_1fr_auto] sm:items-end')} noValidate
          onSubmit={f.handleSubmit((d) => guardar.mutate(d, { ...alError, onSuccess: () => f.reset() }))}>
          <Campo id="fer-fecha" etiqueta={t('configuracion.fecha')} error={f.formState.errors.fecha?.message}>
            <Input id="fer-fecha" type="date" className="h-11" {...f.register('fecha')} />
          </Campo>
          <Campo id="fer-nombre" etiqueta={t('configuracion.nombre_feriado')} error={f.formState.errors.nombre?.message}>
            <Input id="fer-nombre" className="h-11" {...f.register('nombre')} />
          </Campo>
          <Button type="submit" className="h-11 font-semibold" disabled={guardar.isPending}>{t('comun.agregar')}</Button>
        </form>
      )}
      {filas.length === 0 ? <EstadoVacio texto={t('configuracion.feriados_vacio')} /> : (
        <ul className={cn(tarjeta, 'divide-y py-1 md:py-1')}>
          {filas.map((fe) => (
            <li key={fe.id} className="flex min-h-11 items-center justify-between gap-2 py-1">
              <span className={cn(!fe.activo && 'text-muted-foreground line-through')}>
                <span className="font-semibold">{formatoFecha(fe.fecha)}</span> · {fe.nombre}
              </span>
              {editable && (
                <Button variant="ghost" className="h-11" onClick={() => guardar.mutate({ id: fe.id, activo: !fe.activo }, alError)}>
                  {fe.activo ? t('comun.dar_de_baja') : t('comun.reactivar')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// --- Plantillas de aviso ----------------------------------------------------

type Plantilla = NonNullable<ReturnType<typeof usePlantillas>['data']>[number]

function Plantillas({ editable }: { editable: boolean }) {
  const plantillas = usePlantillas()
  const [editando, setEditando] = useState<Plantilla | null>(null)
  if (plantillas.isPending) return <Cargando />
  return (
    <>
      <ul className="space-y-3">
        {(plantillas.data ?? []).map((p) => (
          <li key={p.id} className={cn(tarjeta, 'flex flex-wrap items-start justify-between gap-3')}>
            <div className="min-w-0">
              <p className="font-mono text-[13px] text-muted-foreground">{p.tipo}</p>
              <p className="font-semibold">{p.asunto}</p>
              <p className="mt-1 text-sm text-muted-foreground">{p.cuerpo}</p>
              <p className="mt-2 text-[13px] text-muted-foreground">
                {p.canales.map((c) => t(`configuracion.canal_${c}`)).join(' · ')}{!p.activo && ` · ${t('comun.inactivo')}`}
              </p>
            </div>
            {editable && <Button variant="secondary" className="h-11" onClick={() => setEditando(p)}>{t('comun.editar')}</Button>}
          </li>
        ))}
      </ul>
      {editando && <PlantillaDialogo plantilla={editando} onCerrar={() => setEditando(null)} />}
    </>
  )
}

const plantillaEsquema = z.object({
  asunto: z.string().trim().min(1, t('comun.obligatorio')),
  cuerpo: z.string().trim().min(1, t('comun.obligatorio')),
  app: z.boolean(),
  correo: z.boolean(),
  activo: z.boolean(),
})

function PlantillaDialogo({ plantilla, onCerrar }: { plantilla: Plantilla; onCerrar: () => void }) {
  const guardar = useGuardarPlantilla()
  const f = useForm({
    resolver: zodResolver(plantillaEsquema),
    defaultValues: {
      asunto: plantilla.asunto, cuerpo: plantilla.cuerpo, activo: plantilla.activo,
      app: plantilla.canales.includes('app'), correo: plantilla.canales.includes('correo'),
    },
  })
  return (
    <Dialog open onOpenChange={(v) => !v && onCerrar()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('configuracion.plantillas')} · {plantilla.tipo}</DialogTitle>
          <DialogDescription>{t('configuracion.plantillas_ayuda')}</DialogDescription>
        </DialogHeader>
        <form id="form-plantilla" className="space-y-4" noValidate onSubmit={f.handleSubmit((d) => guardar.mutate({
          id: plantilla.id, asunto: d.asunto, cuerpo: d.cuerpo, activo: d.activo,
          canales: [...(d.app ? ['app'] : []), ...(d.correo ? ['correo'] : [])],
        }, { ...alError, onSuccess: () => { toast.success(t('comun.guardado')); onCerrar() } }))}>
          <Campo id="pla-asunto" etiqueta={t('configuracion.asunto')} error={f.formState.errors.asunto?.message}>
            <Input id="pla-asunto" className="h-11" {...f.register('asunto')} />
          </Campo>
          <Campo id="pla-cuerpo" etiqueta={t('configuracion.cuerpo')} error={f.formState.errors.cuerpo?.message}>
            <Textarea id="pla-cuerpo" rows={4} {...f.register('cuerpo')} />
          </Campo>
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-medium">{t('configuracion.canales')}</legend>
            {(['app', 'correo', 'activo'] as const).map((k) => (
              <label key={k} className="flex min-h-11 items-center gap-3">
                <Checkbox checked={f.watch(k)} onCheckedChange={(v) => f.setValue(k, v === true)} />
                {k === 'activo' ? t('comun.activo') : t(`configuracion.canal_${k}`)}
              </label>
            ))}
          </fieldset>
        </form>
        <DialogFooter>
          <Button variant="outline" className="h-11" onClick={onCerrar}>{t('comun.cancelar')}</Button>
          <Button type="submit" form="form-plantilla" className="h-11 font-semibold" disabled={guardar.isPending}>{t('comun.guardar')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// --- Registro de cambios ----------------------------------------------------

/** Valor legible: en un alta muestra lo que identifica al registro en vez del JSON completo. */
function mostrar(v: unknown): string {
  if (v === null || v === undefined) return '—'
  if (typeof v !== 'object') return String(v)
  const r = v as Record<string, unknown>
  if (r.valor) return String(r.valor)
  if (r.fecha && r.nombre) return `${r.fecha} · ${r.nombre}`
  if (r.clave) return `${r.clave} = ${r.valor_num ?? r.valor_texto}`
  if (r.perfil && r.modulo) return `${t(`perfiles.${r.perfil}`)} · ${t(`modulos.${r.modulo}`)} · ${r.verbo}`
  if (r.tipo) return String(r.tipo)
  if (r.nombre) return String(r.nombre)
  return JSON.stringify(v)
}

function Cambios() {
  const cambios = useCambios()
  if (cambios.isPending) return <Cargando />
  const filas = cambios.data ?? []
  if (filas.length === 0) return <EstadoVacio texto={t('configuracion.cambios_vacio')} />
  return (
    <section className={cn(tarjeta, 'p-0 md:p-0')}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">{t('configuracion.cuando')}</TableHead>
            <TableHead>{t('configuracion.quien')}</TableHead>
            <TableHead>{t('configuracion.tabla')}</TableHead>
            <TableHead>{t('configuracion.campo')}</TableHead>
            <TableHead>{t('configuracion.antes')}</TableHead>
            <TableHead className="pr-4">{t('configuracion.despues')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filas.map((c) => (
            <Fragment key={c.id}>
              <TableRow>
                <TableCell className="pl-4">{formatoFechaHora(c.fecha)}</TableCell>
                <TableCell>{c.usuario?.nombre || c.usuario?.correo || '—'}</TableCell>
                <TableCell className="font-mono text-[13px]">{c.tabla}</TableCell>
                <TableCell className="font-mono text-[13px]">{c.campo}</TableCell>
                <TableCell className="max-w-48 truncate" title={mostrar(c.valor_anterior)}>{mostrar(c.valor_anterior)}</TableCell>
                <TableCell className="max-w-48 truncate pr-4" title={mostrar(c.valor_nuevo)}>{mostrar(c.valor_nuevo)}</TableCell>
              </TableRow>
            </Fragment>
          ))}
        </TableBody>
      </Table>
    </section>
  )
}
