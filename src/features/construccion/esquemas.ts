import { z } from 'zod'
import { t } from '@/i18n'

const obligatorio = z.string().trim().min(1, t('comun.obligatorio'))
const opcional = z.string().trim()
const nulo = (v: string) => (v.trim() === '' ? null : v.trim())
const numeroOpcional = opcional.refine((v) => v === '' || !Number.isNaN(Number(v.replace(',', '.'))), t('validacion.numero'))
const aNumero = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')))

export const FRECUENCIAS = ['diaria', 'semanal', 'mensual', 'trimestral'] as const
export const FUENTES = ['importacion', 'manual'] as const
export const NIVELES = ['1', '2', '3', '4'] as const

// --- Turno ---------------------------------------------------------------------

export const turnoEsquema = z.object({
  nombre: obligatorio,
  dias: z.array(z.string()).min(1, t('nivel2.turnos.elegi_dias')),
  hora_desde: obligatorio,
  hora_hasta: obligatorio,
}).refine((v) => v.hora_desde !== v.hora_hasta, { message: t('nivel2.turnos.horas_iguales'), path: ['hora_hasta'] })
export type TurnoForm = z.infer<typeof turnoEsquema>
export const turnoFila = (v: TurnoForm) => ({
  nombre: v.nombre.trim(), dias: v.dias.map(Number).sort(), hora_desde: v.hora_desde, hora_hasta: v.hora_hasta,
})

// --- Equipo --------------------------------------------------------------------

export const equipoEsquema = z.object({ nombre: obligatorio, turno_id: opcional, lider_id: opcional })
export type EquipoForm = z.infer<typeof equipoEsquema>
export const equipoFila = (v: EquipoForm) => ({ nombre: v.nombre.trim(), turno_id: nulo(v.turno_id), lider_id: nulo(v.lider_id) })

// --- Puesto y competencias -----------------------------------------------------

export const puestoEsquema = z.object({ nombre: obligatorio, mision: opcional, responsabilidades: opcional })
export type PuestoForm = z.infer<typeof puestoEsquema>
export const puestoFila = (v: PuestoForm) => ({
  nombre: v.nombre.trim(), mision: nulo(v.mision), responsabilidades: nulo(v.responsabilidades),
})

export const competenciaEsquema = z.object({
  nombre: obligatorio, categoria: opcional, n1: opcional, n2: opcional, n3: opcional, n4: opcional,
})
export type CompetenciaForm = z.infer<typeof competenciaEsquema>
export const competenciaFila = (v: CompetenciaForm) => ({
  nombre: v.nombre.trim(), categoria: nulo(v.categoria),
  niveles_descriptos: Object.fromEntries(NIVELES.flatMap((n) => {
    const texto = v[`n${n}` as 'n1'].trim()
    return texto ? [[n, texto]] : []
  })),
})
/** De la fila de la base al formulario (las descripciones viven en un JSON). */
export const competenciaAFormulario = (c: { nombre: string; categoria: string | null; niveles_descriptos: unknown }): CompetenciaForm => {
  const d = (c.niveles_descriptos ?? {}) as Record<string, string>
  return { nombre: c.nombre, categoria: c.categoria ?? '', n1: d['1'] ?? '', n2: d['2'] ?? '', n3: d['3'] ?? '', n4: d['4'] ?? '' }
}

export const puestoCompetenciaEsquema = z.object({
  competencia_id: obligatorio, nivel_requerido: z.enum(NIVELES), critica: z.boolean(),
})
export type PuestoCompetenciaForm = z.infer<typeof puestoCompetenciaEsquema>

// --- Catálogo de servicios -----------------------------------------------------

export const catalogoEsquema = z.object({ nombre: obligatorio, canal: opcional, horario: opcional, descripcion: opcional })
export type CatalogoForm = z.infer<typeof catalogoEsquema>
export const catalogoFila = (v: CatalogoForm) => ({
  nombre: v.nombre.trim(), canal: nulo(v.canal), horario: nulo(v.horario), descripcion: nulo(v.descripcion),
})

// --- Indicador -----------------------------------------------------------------

export const indicadorEsquema = z.object({
  nombre: obligatorio,
  formula: opcional,
  unidad: opcional,
  frecuencia: z.enum(FRECUENCIAS),
  meta: numeroOpcional,
  sentido: z.enum(['mayor_igual', 'menor_igual']),
  umbral_alerta: numeroOpcional,
  fuente: z.enum(FUENTES),
  responsable_id: opcional,
})
export type IndicadorForm = z.infer<typeof indicadorEsquema>
/** Un indicador nacido de un ANS no manda nombre, meta, sentido ni unidad: vienen del contrato. */
export const indicadorFila = (v: IndicadorForm, deAns: boolean) => ({
  ...(deAns ? {} : { nombre: v.nombre.trim(), unidad: nulo(v.unidad), meta: aNumero(v.meta), sentido: v.sentido }),
  formula: nulo(v.formula), frecuencia: v.frecuencia, umbral_alerta: aNumero(v.umbral_alerta),
  fuente: v.fuente, responsable_id: nulo(v.responsable_id),
})

// --- Tarea del plan de transición ----------------------------------------------

export const tareaEsquema = z.object({ titulo: obligatorio, descripcion: opcional, responsable_id: opcional, fecha_limite: opcional })
export type TareaForm = z.infer<typeof tareaEsquema>
export const tareaFila = (v: TareaForm) => ({
  titulo: v.titulo.trim(), descripcion: nulo(v.descripcion), responsable_id: nulo(v.responsable_id), fecha_limite: nulo(v.fecha_limite),
})
