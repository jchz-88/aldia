import { z } from 'zod'
import { t } from '@/i18n'

const obligatorio = z.string().trim().min(1, t('comun.obligatorio'))
const opcional = z.string().trim()
const nulo = (v: string) => (v.trim() === '' ? null : v.trim())

export const TIPOS_DOC = ['pliego', 'contrato', 'anexo', 'adenda', 'otro'] as const
export const TIPOS_OBLIGACION = ['ans', 'dotacion', 'certificacion', 'horario', 'canal', 'entregable', 'penalidad', 'otro'] as const
export const SENTIDOS = ['mayor_igual', 'menor_igual'] as const
export const VENTANAS = ['diaria', 'semanal', 'mensual', 'trimestral'] as const

const vigencias = <T extends { vigencia_desde: string; vigencia_hasta: string }>(s: T) =>
  !s.vigencia_desde || !s.vigencia_hasta || s.vigencia_hasta >= s.vigencia_desde

// --- Documento contractual ---------------------------------------------------

export const documentoEsquema = z.object({
  tipo_doc: z.enum(TIPOS_DOC),
  titulo: obligatorio,
  numero: opcional,
  version: opcional,
  fecha: opcional,
  vigencia_desde: opcional,
  vigencia_hasta: opcional,
  descripcion: opcional,
}).refine(vigencias, { message: t('validacion.hasta_antes'), path: ['vigencia_hasta'] })
export type DocumentoForm = z.infer<typeof documentoEsquema>

export const documentoFila = (d: DocumentoForm) => ({
  tipo_doc: d.tipo_doc, titulo: d.titulo.trim(), numero: nulo(d.numero), version: nulo(d.version),
  fecha: nulo(d.fecha), vigencia_desde: nulo(d.vigencia_desde), vigencia_hasta: nulo(d.vigencia_hasta),
  descripcion: nulo(d.descripcion),
})

// --- Obligación --------------------------------------------------------------

export const obligacionEsquema = z.object({
  tipo_obligacion: z.enum(TIPOS_OBLIGACION),
  descripcion: obligatorio,
  documento_id: opcional,
  referencia: opcional,
  vigencia_desde: opcional,
  vigencia_hasta: opcional,
  frecuencia: opcional,
  responsable_id: opcional,
}).refine(vigencias, { message: t('validacion.hasta_antes'), path: ['vigencia_hasta'] })
export type ObligacionForm = z.infer<typeof obligacionEsquema>

export const obligacionFila = (o: ObligacionForm) => ({
  tipo_obligacion: o.tipo_obligacion, descripcion: o.descripcion.trim(), documento_id: nulo(o.documento_id),
  referencia: nulo(o.referencia), vigencia_desde: nulo(o.vigencia_desde), vigencia_hasta: nulo(o.vigencia_hasta),
  frecuencia: nulo(o.frecuencia), responsable_id: nulo(o.responsable_id),
})

// --- ANS ---------------------------------------------------------------------

export const ansEsquema = z.object({
  obligacion_id: obligatorio,
  nombre: obligatorio,
  metrica: obligatorio,
  prioridad: opcional,
  meta: obligatorio.refine((v) => !Number.isNaN(Number(v.replace(',', '.'))), t('validacion.numero')),
  sentido: z.enum(SENTIDOS),
  unidad: obligatorio,
  ventana: z.enum(VENTANAS),
  regla_penalidad: opcional,
})
export type AnsForm = z.infer<typeof ansEsquema>

export const ansFila = (a: AnsForm) => ({
  obligacion_id: a.obligacion_id, nombre: a.nombre.trim(), metrica: a.metrica, prioridad: nulo(a.prioridad),
  meta: Number(a.meta.replace(',', '.')), sentido: a.sentido, unidad: a.unidad.trim(), ventana: a.ventana,
  regla_penalidad: nulo(a.regla_penalidad),
})

// --- Dotación exigida --------------------------------------------------------

export const dotacionEsquema = z.object({
  obligacion_id: obligatorio,
  puesto_nombre: obligatorio,
  cantidad: obligatorio.refine((v) => Number.isInteger(Number(v)) && Number(v) > 0, t('validacion.entero_positivo')),
  turno: opcional,
  certificacion_exigida: opcional,
})
export type DotacionForm = z.infer<typeof dotacionEsquema>

export const dotacionFila = (d: DotacionForm) => ({
  obligacion_id: d.obligacion_id, puesto_nombre: d.puesto_nombre.trim(), cantidad: Number(d.cantidad),
  turno: nulo(d.turno), certificacion_exigida: nulo(d.certificacion_exigida),
})
