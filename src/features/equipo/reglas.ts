/**
 * Espejo en el cliente de las reglas del nivel 3 (app.motivo_nivel3_bloqueado, v_dotacion,
 * app.servicio_transicion). Sirve para ofrecer u ocultar acciones; quien decide es la base.
 */

import type { AccionCircuito } from '@/features/definicion/hooks'
import type { ModoNivel } from '@/features/construccion/reglas'

/** Igual que app.motivo_nivel3_bloqueado. */
export function modoNivel3(estado: string): ModoNivel {
  if (['borrador', 'definicion_revision', 'en_construccion'].includes(estado)) return 'bloqueado'
  if (estado === 'finalizado') return 'cerrado'
  return 'editable'
}

/**
 * Acciones del servicio que se ofrecen en la pantalla de equipo, según el estado y quién mira:
 * el PM (gestiona niveles 2 y 3) pasa a operación; Dirección (aprueba el nivel 1) suspende,
 * reanuda y finaliza.
 */
export function accionesServicio(estado: string, quien: { pm: boolean; direccion: boolean }): AccionCircuito[] {
  const a: AccionCircuito[] = []
  if (estado === 'listo_operar' && quien.pm) a.push('habilitar_n3')
  if (quien.direccion) {
    if (estado === 'en_operacion') a.push('suspender')
    if (estado === 'suspendido') a.push('reanudar')
    if (['listo_operar', 'en_operacion', 'suspendido'].includes(estado)) a.push('finalizar')
  }
  return a
}

/** ¿La acción pide comentario obligatorio? (igual que la base). */
export const pideMotivo = (accion: string | null) => accion === 'suspender' || accion === 'finalizar'

/** ¿La persona cuenta hoy en la dotación? (ingresó y no egresó). */
export function vigente(m: { activo: boolean; fecha_ingreso: string; fecha_egreso: string | null }, hoy: string): boolean {
  return m.activo && m.fecha_ingreso <= hoy && (!m.fecha_egreso || m.fecha_egreso > hoy)
}

export function resumenDotacion(filas: { exigida: number | null; real: number | null; faltante: number | null }[]) {
  const inicio = { exigida: 0, real: 0, faltante: 0 }
  return filas.reduce<typeof inicio>((s, f) => ({
    exigida: s.exigida + (f.exigida ?? 0), real: s.real + (f.real ?? 0), faltante: s.faltante + (f.faltante ?? 0),
  }), inicio)
}

type Evaluacion = { competencia_id: string; nivel_actual: number; fecha: string; creado_en: string }

/** La evaluación más reciente de una competencia (las evaluaciones son de solo agregar). */
export function nivelActual(evaluaciones: Evaluacion[], competencia: string): Evaluacion | null {
  return evaluaciones
    .filter((e) => e.competencia_id === competencia)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado_en.localeCompare(a.creado_en))[0] ?? null
}

export type Brecha = 'cumple' | 'brecha' | 'sin_evaluar'

export function brecha(requerido: number, actual: number | null | undefined): Brecha {
  if (actual === null || actual === undefined) return 'sin_evaluar'
  return actual >= requerido ? 'cumple' : 'brecha'
}

/** Orden de las certificaciones para mirar primero lo urgente. */
export function ordenCertificacion(estado: string | null): number {
  return ({ vencida: 0, por_vencer: 1, vigente: 2, sin_vencimiento: 3 } as Record<string, number>)[estado ?? ''] ?? 4
}

export const nombreDe = (p: { nombre: string; correo: string } | null | undefined) => (p ? p.nombre || p.correo : '')
