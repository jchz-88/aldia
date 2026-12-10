/**
 * Espejo en el cliente de app.proteger_definicion (D-013, D-014): decide qué se ofrece editar.
 * Quien decide de verdad es la base.
 */

export type EstadoServicio =
  | 'borrador' | 'definicion_revision' | 'en_construccion' | 'listo_operar'
  | 'en_operacion' | 'suspendido' | 'finalizado'

export type ModoDefinicion =
  /** Borrador: se carga y edita todo. */
  | 'libre'
  /** En revisión: nadie toca la definición. */
  | 'revision'
  /** N1 aprobada: solo lo que trae una adenda. */
  | 'adenda'
  /** Finalizado: solo lectura. */
  | 'cerrado'

export function modoDefinicion(estado: string): ModoDefinicion {
  if (estado === 'borrador') return 'libre'
  if (estado === 'definicion_revision') return 'revision'
  if (estado === 'finalizado') return 'cerrado'
  return 'adenda'
}

/** ¿Se puede editar o dar de baja una fila de la definición? */
export function filaEditable(modo: ModoDefinicion, fila: { congelado: boolean }, esDeAdenda: boolean): boolean {
  if (fila.congelado) return false
  if (modo === 'libre') return true
  if (modo === 'adenda') return esDeAdenda
  return false
}

/** ¿Se puede sumar una fila nueva? En modo adenda, solo colgada de una adenda. */
export function puedeAgregar(modo: ModoDefinicion): boolean {
  return modo === 'libre' || modo === 'adenda'
}

/** Faltantes para enviar a revisión (igual que enviar_revision en app.servicio_transicion). */
export function faltantesParaEnviar(
  documentos: { tipo_doc: string; activo: boolean }[],
  obligaciones: { activo: boolean }[],
): ('pliego' | 'obligacion')[] {
  const faltan: ('pliego' | 'obligacion')[] = []
  if (!documentos.some((d) => d.activo && (d.tipo_doc === 'pliego' || d.tipo_doc === 'contrato'))) faltan.push('pliego')
  if (!obligaciones.some((o) => o.activo)) faltan.push('obligacion')
  return faltan
}

/** Nivel habilitado según el estado del servicio (PLAN §7.1) y motivo si no lo está. */
export function nivelHabilitado(nivel: 1 | 2 | 3, estado: string): { habilitado: boolean; motivo?: 'n1' | 'n2' } {
  const orden = ['borrador', 'definicion_revision', 'en_construccion', 'listo_operar', 'en_operacion', 'suspendido', 'finalizado']
  const i = orden.indexOf(estado)
  if (nivel === 1) return { habilitado: true }
  if (nivel === 2) return i >= 2 ? { habilitado: true } : { habilitado: false, motivo: 'n1' }
  return i >= 3 ? { habilitado: true } : { habilitado: false, motivo: i >= 2 ? 'n2' : 'n1' }
}
