/**
 * Espejo en el cliente de las reglas del nivel 2 (app.proteger_nivel2, app.checklist_n2,
 * app.tarea_transicion). Sirve para ofrecer u ocultar acciones; quien decide es la base.
 */

import { t } from '@/i18n'

export type ModoNivel = 'bloqueado' | 'editable' | 'revision' | 'cerrado'

/** Igual que app.motivo_nivel2_bloqueado. */
export function modoNivel2(estado: string, n2Pendiente: boolean): ModoNivel {
  if (estado === 'borrador' || estado === 'definicion_revision') return 'bloqueado'
  if (estado === 'finalizado') return 'cerrado'
  if (n2Pendiente) return 'revision'
  return 'editable'
}

export const DIAS = [1, 2, 3, 4, 5, 6, 7] as const
const corto = (d: number) => t(`nivel2.dias.${d}`)

/** «Lun a Vie», «Todos los días» o «Lun, Mié, Vie». */
export function diasTexto(dias: number[]): string {
  const d = [...new Set(dias)].filter((x) => x >= 1 && x <= 7).sort((a, b) => a - b)
  if (d.length === 0) return ''
  if (d.length === 7) return t('nivel2.dias.todos')
  const seguidos = d.length >= 3 && d.every((x, i) => i === 0 || x === d[i - 1] + 1)
  if (seguidos) return t('nivel2.dias.rango', { desde: corto(d[0]), hasta: corto(d[d.length - 1]) })
  return d.map(corto).join(', ')
}

/** «08:00 a 14:00». Si la hora hasta es menor, el turno cruza la medianoche. */
export function horario(desde: string, hasta: string): { texto: string; cruzaMedianoche: boolean } {
  const h = (x: string) => x.slice(0, 5)
  return { texto: t('nivel2.turnos.horario', { desde: h(desde), hasta: h(hasta) }), cruzaMedianoche: hasta < desde }
}

/** Igual que el ítem «dotacion_mapeada» de app.checklist_n2. */
export function requisitoMapeado(r: { puesto_id: string | null; turno_id: string | null; turno: string | null }): boolean {
  return !!r.puesto_id && (!r.turno?.trim() || !!r.turno_id)
}

export function checklistOk(items: { ok: boolean }[] | undefined): boolean {
  return !!items && items.length > 0 && items.every((i) => i.ok)
}

export type EstadoTarea = 'pendiente' | 'en_curso' | 'hecha'

/** Movimientos que se ofrecen para una tarea del plan de transición. */
export function siguientesTarea(estado: string): EstadoTarea[] {
  switch (estado) {
    case 'pendiente': return ['en_curso', 'hecha']
    case 'en_curso': return ['hecha', 'pendiente']
    case 'hecha': return ['en_curso']
    default: return []
  }
}

/** ¿La tarea está vencida? (se calcula, no es un estado). */
export function tareaVencida(t: { estado: string; fecha_limite: string | null }, hoy: string): boolean {
  return t.estado !== 'hecha' && !!t.fecha_limite && t.fecha_limite < hoy
}
