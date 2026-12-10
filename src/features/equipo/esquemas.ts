import { z } from 'zod'
import { t } from '@/i18n'

const obligatorio = z.string().trim().min(1, t('comun.obligatorio'))
const opcional = z.string().trim()
const nulo = (v: string) => (v.trim() === '' ? null : v.trim())

export const miembroEsquema = z.object({
  usuario_id: obligatorio,
  equipo_id: opcional,
  puesto_id: opcional,
  coordinador_id: opcional,
  fecha_ingreso: obligatorio,
  alias_herramienta: opcional,
}).refine((v) => !v.coordinador_id || v.coordinador_id !== v.usuario_id,
  { message: t('nivel3.miembros.coordinador_propio'), path: ['coordinador_id'] })
export type MiembroForm = z.infer<typeof miembroEsquema>
/** La persona no cambia en una edición (la base lo rechaza): solo se manda en el alta. */
export const miembroFila = (v: MiembroForm, alta: boolean) => ({
  ...(alta ? { usuario_id: v.usuario_id } : {}),
  equipo_id: nulo(v.equipo_id), puesto_id: nulo(v.puesto_id), coordinador_id: nulo(v.coordinador_id),
  fecha_ingreso: v.fecha_ingreso, alias_herramienta: nulo(v.alias_herramienta),
})

export const certificacionEsquema = z.object({
  nombre: obligatorio,
  emisor: opcional,
  fecha: opcional,
  vence: opcional,
}).refine((v) => !v.fecha || !v.vence || v.vence >= v.fecha, { message: t('nivel3.certificaciones.vence_antes'), path: ['vence'] })
export type CertificacionForm = z.infer<typeof certificacionEsquema>
export const certificacionFila = (v: CertificacionForm) => ({
  nombre: v.nombre.trim(), emisor: nulo(v.emisor), fecha: nulo(v.fecha), vence: nulo(v.vence),
})

export const evaluacionEsquema = z.object({
  competencia_id: obligatorio,
  nivel_actual: z.enum(['1', '2', '3', '4']),
  comentario: opcional,
})
export type EvaluacionForm = z.infer<typeof evaluacionEsquema>
