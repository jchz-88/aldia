import { Campo } from '@/components/aldia/Campo'
import { aFormulario, DialogoFila, SelectCampo, type Opcion } from '@/components/aldia/Formulario'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useGuardar, useOpcionesPersonas } from '@/features/construccion/hooks'
import { t } from '@/i18n'
import { hoyIso } from '@/lib/fechas'
import {
  certificacionEsquema, certificacionFila, evaluacionEsquema, miembroEsquema, miembroFila,
  type CertificacionForm, type EvaluacionForm, type MiembroForm,
} from './esquemas'

type Base = { servicio: string; abierto: boolean; onCerrar: () => void }

// --- Miembro -------------------------------------------------------------------

export function MiembroDialogo({ servicio, abierto, onCerrar, fila, equipos, puestos, ocupados }: Base & {
  fila?: { id: string; usuario_id: string } & object; equipos: Opcion[]; puestos: Opcion[]; ocupados: string[]
}) {
  const guardar = useGuardar('miembros', servicio)
  const personas = useOpcionesPersonas()
  const vacio: MiembroForm = { usuario_id: '', equipo_id: '', puesto_id: '', coordinador_id: '', fecha_ingreso: hoyIso(), alias_herramienta: '' }
  const elegibles = personas.filter((p) => p.valor === fila?.usuario_id || !ocupados.includes(p.valor))
  return (
    <DialogoFila abierto={abierto} onCerrar={onCerrar} esquema={miembroEsquema} vacio={vacio} inicial={aFormulario(fila, vacio)}
      titulo={fila ? t('nivel3.miembros.editar') : t('nivel3.miembros.nuevo')} descripcion={fila ? undefined : t('nivel3.miembros.solo_org')}
      guardar={(v) => guardar.mutateAsync({ id: fila?.id, fila: miembroFila(v, !fila) })}>
      {(f) => {
        const e = f.formState.errors
        return <>
          <Campo id="usuario_id" etiqueta={t('nivel3.miembros.persona')} error={e.usuario_id?.message}>
            {fila
              ? <Input id="usuario_id" className="h-11" disabled readOnly value={personas.find((p) => p.valor === fila.usuario_id)?.texto ?? ''} />
              : <SelectCampo control={f.control} name="usuario_id" id="usuario_id" opciones={elegibles} />}
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="equipo_id" etiqueta={t('nivel3.miembros.equipo')}>
              <SelectCampo control={f.control} name="equipo_id" id="equipo_id" opciones={equipos} ninguno={t('nivel3.miembros.sin_equipo')} />
            </Campo>
            <Campo id="puesto_id" etiqueta={t('nivel3.miembros.puesto')}>
              <SelectCampo control={f.control} name="puesto_id" id="puesto_id" opciones={puestos} ninguno={t('nivel3.miembros.sin_puesto')} />
            </Campo>
            <Campo id="coordinador_id" etiqueta={t('nivel3.miembros.coordinador')} error={e.coordinador_id?.message}>
              <SelectCampo control={f.control} name="coordinador_id" id="coordinador_id" opciones={personas} ninguno={t('nivel3.miembros.sin_coordinador')} />
            </Campo>
            <Campo id="fecha_ingreso" etiqueta={t('nivel3.miembros.ingreso')} error={e.fecha_ingreso?.message}>
              <Input id="fecha_ingreso" type="date" className="h-11" {...f.register('fecha_ingreso')} />
            </Campo>
          </div>
          <Campo id="alias_herramienta" etiqueta={t('nivel3.miembros.alias')} ayuda={t('nivel3.miembros.alias_ayuda')}>
            <Input id="alias_herramienta" className="h-11" {...f.register('alias_herramienta')} />
          </Campo>
        </>
      }}
    </DialogoFila>
  )
}

// --- Certificación -------------------------------------------------------------

const certVacia: CertificacionForm = { nombre: '', emisor: '', fecha: '', vence: '' }

export function CertificacionDialogo({ servicio, abierto, onCerrar, fila, usuario }: Base & {
  fila?: { id: string } & object; usuario: string
}) {
  const guardar = useGuardar('certificaciones_persona', servicio)
  return (
    <DialogoFila abierto={abierto} onCerrar={onCerrar} esquema={certificacionEsquema} vacio={certVacia} inicial={aFormulario(fila, certVacia)}
      titulo={fila ? t('nivel3.certificaciones.editar') : t('nivel3.certificaciones.nueva')}
      guardar={(v) => guardar.mutateAsync({ id: fila?.id, fila: { ...certificacionFila(v), ...(fila ? {} : { usuario_id: usuario }) } })}>
      {(f) => {
        const e = f.formState.errors
        return <>
          <Campo id="nombre" etiqueta={t('nivel3.certificaciones.nombre')} error={e.nombre?.message}>
            <Input id="nombre" className="h-11" {...f.register('nombre')} />
          </Campo>
          <Campo id="emisor" etiqueta={t('nivel3.certificaciones.emisor')}>
            <Input id="emisor" className="h-11" {...f.register('emisor')} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="fecha" etiqueta={t('nivel3.certificaciones.fecha')}>
              <Input id="fecha" type="date" className="h-11" {...f.register('fecha')} />
            </Campo>
            <Campo id="vence" etiqueta={t('nivel3.certificaciones.vence')} error={e.vence?.message} ayuda={t('nivel3.certificaciones.vence_ayuda')}>
              <Input id="vence" type="date" className="h-11" {...f.register('vence')} />
            </Campo>
          </div>
        </>
      }}
    </DialogoFila>
  )
}

// --- Evaluación de competencia -------------------------------------------------

const evalVacia: EvaluacionForm = { competencia_id: '', nivel_actual: '2', comentario: '' }

export function EvaluacionDialogo({ servicio, abierto, onCerrar, usuario, competencias, competencia }: Base & {
  usuario: string; competencias: (Opcion & { niveles: Record<string, string> })[]; competencia?: string
}) {
  const guardar = useGuardar('eval_competencias', servicio)
  return (
    <DialogoFila abierto={abierto} onCerrar={onCerrar} esquema={evaluacionEsquema} vacio={evalVacia}
      inicial={competencia ? { competencia_id: competencia } : undefined}
      titulo={t('nivel3.competencias.evaluar')} descripcion={t('nivel3.competencias.evaluar_ayuda')}
      guardar={(v) => guardar.mutateAsync({ fila: {
        usuario_id: usuario, competencia_id: v.competencia_id, nivel_actual: Number(v.nivel_actual), fecha: hoyIso(), comentario: v.comentario.trim() || null,
      } })}>
      {(f) => {
        const elegida = competencias.find((c) => c.valor === f.watch('competencia_id'))
        return <>
          <Campo id="competencia_id" etiqueta={t('nivel2.competencias.competencia')} error={f.formState.errors.competencia_id?.message}>
            <SelectCampo control={f.control} name="competencia_id" id="competencia_id" opciones={competencias} />
          </Campo>
          <Campo id="nivel_actual" etiqueta={t('nivel3.competencias.nivel_observado')}>
            <SelectCampo control={f.control} name="nivel_actual" id="nivel_actual"
              opciones={(['1', '2', '3', '4'] as const).map((n) => ({
                valor: n, texto: `${n} · ${t(`nivel2.niveles.${n}`)}${elegida?.niveles[n] ? ` — ${elegida.niveles[n]}` : ''}`,
              }))} />
          </Campo>
          <Campo id="comentario" etiqueta={t('nivel3.competencias.comentario')}>
            <Textarea id="comentario" rows={3} {...f.register('comentario')} />
          </Campo>
        </>
      }}
    </DialogoFila>
  )
}
