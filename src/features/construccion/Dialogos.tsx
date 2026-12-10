import { Controller } from 'react-hook-form'
import { Campo } from '@/components/aldia/Campo'
import { aFormulario, DialogoFila, opcionesDe, SelectCampo, type Opcion } from '@/components/aldia/Formulario'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useCatalogo } from '@/features/definicion/hooks'
import { t } from '@/i18n'
import {
  catalogoEsquema, catalogoFila, competenciaAFormulario, competenciaEsquema, competenciaFila, equipoEsquema, equipoFila,
  FRECUENCIAS, FUENTES, indicadorEsquema, indicadorFila, NIVELES, puestoCompetenciaEsquema, puestoEsquema, puestoFila,
  tareaEsquema, tareaFila, turnoEsquema, turnoFila,
  type CatalogoForm, type CompetenciaForm, type EquipoForm, type IndicadorForm, type PuestoCompetenciaForm,
  type PuestoForm, type TareaForm, type TurnoForm,
} from './esquemas'
import { useGuardar, useOpcionesPersonas } from './hooks'
import { DIAS } from './reglas'

type Base = { servicio: string; abierto: boolean; onCerrar: () => void }

// --- Turno ---------------------------------------------------------------------

const turnoVacio: TurnoForm = { nombre: '', dias: ['1', '2', '3', '4', '5'], hora_desde: '08:00', hora_hasta: '14:00' }

export function TurnoDialogo({ servicio, abierto, onCerrar, fila }: Base & { fila?: { id: string } & object }) {
  const guardar = useGuardar('turnos', servicio)
  const inicial = aFormulario(fila, turnoVacio)
  if (inicial) { inicial.hora_desde = inicial.hora_desde?.slice(0, 5); inicial.hora_hasta = inicial.hora_hasta?.slice(0, 5) }
  return (
    <DialogoFila abierto={abierto} onCerrar={onCerrar} esquema={turnoEsquema} vacio={turnoVacio} inicial={inicial}
      titulo={fila ? t('nivel2.turnos.editar') : t('nivel2.turnos.nuevo')}
      guardar={(v) => guardar.mutateAsync({ id: fila?.id, fila: turnoFila(v) })}>
      {(f) => {
        const e = f.formState.errors
        return <>
          <Campo id="nombre" etiqueta={t('nivel2.turnos.nombre')} error={e.nombre?.message}>
            <Input id="nombre" className="h-11" {...f.register('nombre')} />
          </Campo>
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">{t('nivel2.turnos.dias')}</legend>
            <Controller control={f.control} name="dias" render={({ field }) => (
              <div className="flex flex-wrap gap-2">
                {DIAS.map((d) => {
                  const v = String(d)
                  const marcado = field.value.includes(v)
                  return (
                    <label key={d} className="flex h-11 min-w-14 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 has-checked:border-petroleo-500 has-checked:bg-petroleo-50">
                      <Checkbox checked={marcado} onCheckedChange={(c) =>
                        field.onChange(c ? [...field.value, v] : field.value.filter((x: string) => x !== v))} />
                      {t(`nivel2.dias.${d}`)}
                    </label>
                  )
                })}
              </div>
            )} />
            {e.dias?.message && <p role="alert" className="mt-1 text-[13px] font-medium text-error">{e.dias.message}</p>}
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="hora_desde" etiqueta={t('nivel2.turnos.desde')} error={e.hora_desde?.message}>
              <Input id="hora_desde" type="time" className="h-11" {...f.register('hora_desde')} />
            </Campo>
            <Campo id="hora_hasta" etiqueta={t('nivel2.turnos.hasta')} error={e.hora_hasta?.message} ayuda={t('nivel2.turnos.medianoche_ayuda')}>
              <Input id="hora_hasta" type="time" className="h-11" {...f.register('hora_hasta')} />
            </Campo>
          </div>
        </>
      }}
    </DialogoFila>
  )
}

// --- Equipo --------------------------------------------------------------------

const equipoVacio: EquipoForm = { nombre: '', turno_id: '', lider_id: '' }

export function EquipoDialogo({ servicio, abierto, onCerrar, fila, turnos }: Base & { fila?: { id: string } & object; turnos: Opcion[] }) {
  const guardar = useGuardar('equipos', servicio)
  const personas = useOpcionesPersonas()
  return (
    <DialogoFila abierto={abierto} onCerrar={onCerrar} esquema={equipoEsquema} vacio={equipoVacio} inicial={aFormulario(fila, equipoVacio)}
      titulo={fila ? t('nivel2.equipos.editar') : t('nivel2.equipos.nuevo')}
      guardar={(v) => guardar.mutateAsync({ id: fila?.id, fila: equipoFila(v) })}>
      {(f) => <>
        <Campo id="nombre" etiqueta={t('nivel2.equipos.nombre')} error={f.formState.errors.nombre?.message}>
          <Input id="nombre" className="h-11" {...f.register('nombre')} />
        </Campo>
        <Campo id="turno_id" etiqueta={t('nivel2.equipos.turno')}>
          <SelectCampo control={f.control} name="turno_id" id="turno_id" opciones={turnos} ninguno={t('nivel2.equipos.sin_turno')} />
        </Campo>
        <Campo id="lider_id" etiqueta={t('nivel2.equipos.lider')} ayuda={t('nivel2.equipos.lider_ayuda')}>
          <SelectCampo control={f.control} name="lider_id" id="lider_id" opciones={personas} ninguno={t('nivel2.equipos.sin_lider')} />
        </Campo>
      </>}
    </DialogoFila>
  )
}

// --- Puesto, competencia y nivel requerido -------------------------------------

const puestoVacio: PuestoForm = { nombre: '', mision: '', responsabilidades: '' }

export function PuestoDialogo({ servicio, abierto, onCerrar, fila }: Base & { fila?: { id: string } & object }) {
  const guardar = useGuardar('puestos', servicio)
  return (
    <DialogoFila abierto={abierto} onCerrar={onCerrar} esquema={puestoEsquema} vacio={puestoVacio} inicial={aFormulario(fila, puestoVacio)}
      titulo={fila ? t('nivel2.puestos.editar') : t('nivel2.puestos.nuevo')} descripcion={t('nivel2.puestos.de_la_org')}
      guardar={(v) => guardar.mutateAsync({ id: fila?.id, fila: puestoFila(v) })}>
      {(f) => <>
        <Campo id="nombre" etiqueta={t('nivel2.puestos.nombre')} error={f.formState.errors.nombre?.message}>
          <Input id="nombre" className="h-11" {...f.register('nombre')} />
        </Campo>
        <Campo id="mision" etiqueta={t('nivel2.puestos.mision')}>
          <Textarea id="mision" rows={2} {...f.register('mision')} />
        </Campo>
        <Campo id="responsabilidades" etiqueta={t('nivel2.puestos.responsabilidades')}>
          <Textarea id="responsabilidades" rows={4} {...f.register('responsabilidades')} />
        </Campo>
      </>}
    </DialogoFila>
  )
}

const competenciaVacia: CompetenciaForm = { nombre: '', categoria: '', n1: '', n2: '', n3: '', n4: '' }

export function CompetenciaDialogo({ servicio, abierto, onCerrar, fila }: Base & {
  fila?: { id: string; nombre: string; categoria: string | null; niveles_descriptos: unknown }
}) {
  const guardar = useGuardar('competencias', servicio)
  return (
    <DialogoFila abierto={abierto} onCerrar={onCerrar} esquema={competenciaEsquema} vacio={competenciaVacia}
      inicial={fila ? competenciaAFormulario(fila) : undefined}
      titulo={fila ? t('nivel2.competencias.editar') : t('nivel2.competencias.nueva')} descripcion={t('nivel2.competencias.escala')}
      guardar={(v) => guardar.mutateAsync({ id: fila?.id, fila: competenciaFila(v) })}>
      {(f) => <>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="nombre" etiqueta={t('nivel2.competencias.nombre')} error={f.formState.errors.nombre?.message}>
            <Input id="nombre" className="h-11" {...f.register('nombre')} />
          </Campo>
          <Campo id="categoria" etiqueta={t('nivel2.competencias.categoria')}>
            <Input id="categoria" className="h-11" {...f.register('categoria')} />
          </Campo>
        </div>
        {NIVELES.map((n) => (
          <Campo key={n} id={`n${n}`} etiqueta={t('nivel2.competencias.nivel_n', { n, nombre: t(`nivel2.niveles.${n}`) })}>
            <Input id={`n${n}`} className="h-11" placeholder={t('nivel2.competencias.que_se_espera')} {...f.register(`n${n}` as 'n1')} />
          </Campo>
        ))}
      </>}
    </DialogoFila>
  )
}

const pcVacia: PuestoCompetenciaForm = { competencia_id: '', nivel_requerido: '2', critica: false }

export function PuestoCompetenciaDialogo({ servicio, abierto, onCerrar, puesto, fila, competencias }: Base & {
  puesto: { id: string; nombre: string } | null; fila?: { id: string } & object; competencias: Opcion[]
}) {
  const guardar = useGuardar('puesto_competencias', servicio)
  return (
    <DialogoFila abierto={abierto} onCerrar={onCerrar} esquema={puestoCompetenciaEsquema} vacio={pcVacia}
      inicial={aFormulario(fila, pcVacia)}
      titulo={t('nivel2.puestos.competencia_requerida')} descripcion={puesto?.nombre}
      guardar={(v) => guardar.mutateAsync({
        id: fila?.id,
        fila: { ...(fila ? {} : { puesto_id: puesto!.id, competencia_id: v.competencia_id }), nivel_requerido: Number(v.nivel_requerido), critica: v.critica },
      })}>
      {(f) => <>
        <Campo id="competencia_id" etiqueta={t('nivel2.competencias.competencia')} error={f.formState.errors.competencia_id?.message}>
          <SelectCampo control={f.control} name="competencia_id" id="competencia_id" opciones={competencias} />
        </Campo>
        <Campo id="nivel_requerido" etiqueta={t('nivel2.puestos.nivel_requerido')}>
          <SelectCampo control={f.control} name="nivel_requerido" id="nivel_requerido"
            opciones={NIVELES.map((n) => ({ valor: n, texto: `${n} · ${t(`nivel2.niveles.${n}`)}` }))} />
        </Campo>
        <Controller control={f.control} name="critica" render={({ field }) => (
          <div className="flex min-h-11 items-center gap-3">
            <Checkbox id="critica" checked={field.value} onCheckedChange={(c) => field.onChange(c === true)} />
            <Label htmlFor="critica">{t('nivel2.puestos.critica')}</Label>
          </div>
        )} />
      </>}
    </DialogoFila>
  )
}

// --- Catálogo de servicios -----------------------------------------------------

const catalogoVacio: CatalogoForm = { nombre: '', canal: '', horario: '', descripcion: '' }

export function CatalogoDialogo({ servicio, abierto, onCerrar, fila }: Base & { fila?: { id: string } & object }) {
  const guardar = useGuardar('catalogo_servicios', servicio)
  const canales = useCatalogo('canal')
  return (
    <DialogoFila abierto={abierto} onCerrar={onCerrar} esquema={catalogoEsquema} vacio={catalogoVacio} inicial={aFormulario(fila, catalogoVacio)}
      titulo={fila ? t('nivel2.catalogo.editar') : t('nivel2.catalogo.nuevo')}
      guardar={(v) => guardar.mutateAsync({ id: fila?.id, fila: catalogoFila(v) })}>
      {(f) => <>
        <Campo id="nombre" etiqueta={t('nivel2.catalogo.nombre')} error={f.formState.errors.nombre?.message}>
          <Input id="nombre" className="h-11" {...f.register('nombre')} />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="canal" etiqueta={t('nivel2.catalogo.canal')}>
            <SelectCampo control={f.control} name="canal" id="canal" opciones={(canales.data ?? []).map((c) => ({ valor: c, texto: c }))}
              ninguno={t('nivel2.catalogo.todos_canales')} />
          </Campo>
          <Campo id="horario" etiqueta={t('nivel2.catalogo.horario')}>
            <Input id="horario" className="h-11" placeholder={t('nivel2.catalogo.horario_ej')} {...f.register('horario')} />
          </Campo>
        </div>
        <Campo id="descripcion" etiqueta={t('nivel2.catalogo.descripcion')}>
          <Textarea id="descripcion" rows={3} {...f.register('descripcion')} />
        </Campo>
      </>}
    </DialogoFila>
  )
}

// --- Indicador -----------------------------------------------------------------

const indicadorVacio: IndicadorForm = {
  nombre: '', formula: '', unidad: '%', frecuencia: 'mensual', meta: '', sentido: 'mayor_igual', umbral_alerta: '',
  fuente: 'importacion', responsable_id: '',
}

export function IndicadorDialogo({ servicio, abierto, onCerrar, fila }: Base & { fila?: { id: string; ans_id: string | null } & object }) {
  const guardar = useGuardar('indicadores', servicio)
  const personas = useOpcionesPersonas()
  const deAns = !!fila?.ans_id
  return (
    <DialogoFila abierto={abierto} onCerrar={onCerrar} esquema={indicadorEsquema} vacio={indicadorVacio} inicial={aFormulario(fila, indicadorVacio)}
      titulo={fila ? t('nivel2.indicadores.editar') : t('nivel2.indicadores.nuevo')}
      descripcion={deAns ? t('nivel2.indicadores.de_ans') : undefined}
      guardar={(v) => guardar.mutateAsync({ id: fila?.id, fila: indicadorFila(v, deAns) })}>
      {(f) => {
        const e = f.formState.errors
        return <>
          <Campo id="nombre" etiqueta={t('nivel2.indicadores.nombre')} error={e.nombre?.message}>
            <Input id="nombre" className="h-11" disabled={deAns} {...f.register('nombre')} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-3">
            <Campo id="sentido" etiqueta={t('nivel1.ans.sentido')}>
              {deAns
                ? <Input id="sentido" className="h-11" disabled value={t(`nivel1.sentidos.${f.getValues('sentido')}`)} readOnly />
                : <SelectCampo control={f.control} name="sentido" id="sentido" opciones={opcionesDe(['mayor_igual', 'menor_igual'], 'nivel1.sentidos')} />}
            </Campo>
            <Campo id="meta" etiqueta={t('nivel1.ans.meta')} error={e.meta?.message}>
              <Input id="meta" inputMode="decimal" className="h-11" disabled={deAns} {...f.register('meta')} />
            </Campo>
            <Campo id="unidad" etiqueta={t('nivel1.ans.unidad')}>
              <Input id="unidad" className="h-11" disabled={deAns} {...f.register('unidad')} />
            </Campo>
          </div>
          <Campo id="formula" etiqueta={t('nivel2.indicadores.formula')} ayuda={t('nivel2.indicadores.formula_ayuda')}>
            <Textarea id="formula" rows={2} {...f.register('formula')} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-3">
            <Campo id="frecuencia" etiqueta={t('nivel2.indicadores.frecuencia')}>
              <SelectCampo control={f.control} name="frecuencia" id="frecuencia" opciones={opcionesDe(FRECUENCIAS, 'nivel1.ventanas')} />
            </Campo>
            <Campo id="umbral_alerta" etiqueta={t('nivel2.indicadores.umbral')} error={e.umbral_alerta?.message} ayuda={t('nivel2.indicadores.umbral_ayuda')}>
              <Input id="umbral_alerta" inputMode="decimal" className="h-11" {...f.register('umbral_alerta')} />
            </Campo>
            <Campo id="fuente" etiqueta={t('nivel2.indicadores.fuente')}>
              <SelectCampo control={f.control} name="fuente" id="fuente" opciones={FUENTES.map((v) => ({ valor: v, texto: t(`nivel1.indicadores.fuente_${v}`) }))} />
            </Campo>
          </div>
          <Campo id="responsable_id" etiqueta={t('nivel2.indicadores.responsable')}>
            <SelectCampo control={f.control} name="responsable_id" id="responsable_id" opciones={personas} ninguno={t('nivel2.indicadores.sin_responsable')} />
          </Campo>
        </>
      }}
    </DialogoFila>
  )
}

// --- Tarea del plan de transición ----------------------------------------------

const tareaVacia: TareaForm = { titulo: '', descripcion: '', responsable_id: '', fecha_limite: '' }

export function TareaDialogo({ servicio, abierto, onCerrar, fila }: Base & { fila?: { id: string } & object }) {
  const guardar = useGuardar('plan_transicion', servicio)
  const personas = useOpcionesPersonas()
  return (
    <DialogoFila abierto={abierto} onCerrar={onCerrar} esquema={tareaEsquema} vacio={tareaVacia} inicial={aFormulario(fila, tareaVacia)}
      titulo={fila ? t('nivel2.plan.editar') : t('nivel2.plan.nueva')}
      guardar={(v) => guardar.mutateAsync({ id: fila?.id, fila: tareaFila(v) })}>
      {(f) => <>
        <Campo id="titulo" etiqueta={t('nivel2.plan.titulo_tarea')} error={f.formState.errors.titulo?.message}>
          <Input id="titulo" className="h-11" {...f.register('titulo')} />
        </Campo>
        <Campo id="descripcion" etiqueta={t('nivel2.plan.descripcion')}>
          <Textarea id="descripcion" rows={3} {...f.register('descripcion')} />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="responsable_id" etiqueta={t('nivel2.plan.responsable')}>
            <SelectCampo control={f.control} name="responsable_id" id="responsable_id" opciones={personas} ninguno={t('nivel2.plan.sin_responsable')} />
          </Campo>
          <Campo id="fecha_limite" etiqueta={t('nivel2.plan.fecha_limite')}>
            <Input id="fecha_limite" type="date" className="h-11" {...f.register('fecha_limite')} />
          </Campo>
        </div>
      </>}
    </DialogoFila>
  )
}
