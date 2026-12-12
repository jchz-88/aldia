/**
 * Espejo en el cliente de las reglas del motor de acciones (app.accion_transicion,
 * app.evento_transicion, app.tarea_accion_actualizar) y utilidades de bandeja (§17.1).
 * Sirve para mostrar u ocultar pasos y armar el «Qué sigue»; quien decide es la base.
 */

export const ESTADOS_ACCION = ['abierta', 'en_analisis', 'en_ejecucion', 'en_verificacion', 'cerrada', 'cancelada'] as const
export type EstadoAccion = (typeof ESTADOS_ACCION)[number]
/** Etapas del circuito que se dibujan en el mapa (cancelada va aparte). */
export const ETAPAS_ACCION = ['abierta', 'en_analisis', 'en_ejecucion', 'en_verificacion', 'cerrada'] as const

export const ESTADOS_EVENTO = ['registrado', 'clasificado', 'con_accion', 'cerrado_sin_accion', 'descartado'] as const
export type EstadoEvento = (typeof ESTADOS_EVENTO)[number]
export const ETAPAS_EVENTO = ['registrado', 'clasificado', 'resuelto'] as const

export const GRAVEDADES = ['baja', 'media', 'alta', 'critica'] as const
export type Gravedad = (typeof GRAVEDADES)[number]
export const TIPOS_ACCION = ['correctiva', 'preventiva', 'mejora'] as const
export const METODOS_ANALISIS = ['cinco_porques', 'ishikawa', 'libre'] as const
export const RAMAS_ISHIKAWA = ['metodo', 'mano_obra', 'maquina', 'material', 'medicion', 'medio_ambiente'] as const

/** D-033: alta y crítica exigen acción. */
export function gravedadExigeAccion(g: string | null | undefined): boolean {
  return g === 'alta' || g === 'critica'
}

export type Analisis = {
  porques?: string[]
  ishikawa?: Partial<Record<(typeof RAMAS_ISHIKAWA)[number], string[]>>
  libre?: string
}

// --- Acción ------------------------------------------------------------------------

export type AccionResumen = {
  estado: string
  responsable_id: string | null
  metodo_analisis: string | null
  causa_raiz: string | null
  fecha_plan: string | null
  metodo_verificacion: string | null
  fecha_verificacion: string | null
  ronda: number
}
export type TareaResumen = { estado: string; responsable_id: string | null; fecha_limite: string | null; ronda: number; activo: boolean }

export type Ctx = {
  yo: string | undefined
  gestiona: boolean   // G en acciones del servicio
  aprueba: boolean    // A en acciones del servicio (Calidad)
}

export type Paso = 'iniciar_analisis' | 'pasar_a_ejecucion' | 'pasar_a_verificacion' | 'verificar' | 'cancelar'

/** ¿Lleva la acción? Igual que app.lleva_accion. */
export function llevaAccion(a: Pick<AccionResumen, 'responsable_id'>, c: Ctx): boolean {
  return c.gestiona || (!!c.yo && a.responsable_id === c.yo)
}

/** Igual que app.puede_verificar (D-032). */
export function puedeVerificar(a: Pick<AccionResumen, 'responsable_id'>, tareas: TareaResumen[], c: Ctx): boolean {
  if (!c.aprueba || !c.yo) return false
  if (a.responsable_id === c.yo) return false
  return !tareas.some((t) => t.activo && t.responsable_id === c.yo)
}

/** Pasos que la persona puede intentar desde el estado actual. */
export function pasosAccion(a: AccionResumen, tareas: TareaResumen[], c: Ctx): Paso[] {
  const p: Paso[] = []
  const lleva = llevaAccion(a, c)
  if (a.estado === 'abierta' && lleva) p.push('iniciar_analisis')
  if (a.estado === 'en_analisis' && lleva) p.push('pasar_a_ejecucion')
  if (a.estado === 'en_ejecucion' && lleva) p.push('pasar_a_verificacion')
  if (a.estado === 'en_verificacion' && puedeVerificar(a, tareas, c)) p.push('verificar')
  if (c.gestiona && !['cerrada', 'cancelada'].includes(a.estado)) p.push('cancelar')
  return p
}

export type ItemChecklist = { clave: string; ok: boolean; detalle?: string | null }

/** Igual que app.checklist_accion. */
export function checklistAccion(a: AccionResumen, tareas: TareaResumen[]): ItemChecklist[] {
  const activas = tareas.filter((t) => t.activo)
  if (a.estado === 'en_analisis') {
    return [
      { clave: 'metodo', ok: !!a.metodo_analisis },
      { clave: 'causa', ok: !!a.causa_raiz?.trim() },
      { clave: 'tareas', ok: activas.some((t) => t.ronda === a.ronda) },
      { clave: 'tareas_responsable', ok: activas.every((t) => !!t.responsable_id && !!t.fecha_limite) },
      { clave: 'fecha_plan', ok: !!a.fecha_plan },
      { clave: 'verificacion', ok: !!a.metodo_verificacion?.trim() && !!a.fecha_verificacion },
    ]
  }
  if (a.estado === 'en_ejecucion') {
    const hechas = activas.filter((t) => t.estado === 'hecha').length
    return [{ clave: 'tareas_hechas', ok: activas.length > 0 && hechas === activas.length,
      detalle: String(activas.length - hechas) }]
  }
  return []
}

/** Quién actúa ahora en la acción (para el mapa de etapas). */
export function quienActua(estado: string): 'responsable' | 'calidad' | 'nadie' {
  if (['abierta', 'en_analisis', 'en_ejecucion'].includes(estado)) return 'responsable'
  if (estado === 'en_verificacion') return 'calidad'
  return 'nadie'
}

/** Próximo paso y su vencimiento, para el panel «Qué sigue». */
export function queSigue(a: AccionResumen): { clave: string; fecha: string | null } {
  switch (a.estado) {
    case 'abierta': return { clave: 'abierta', fecha: a.fecha_plan }
    case 'en_analisis': return { clave: 'en_analisis', fecha: a.fecha_plan }
    case 'en_ejecucion': return { clave: 'en_ejecucion', fecha: a.fecha_plan }
    case 'en_verificacion': return { clave: 'en_verificacion', fecha: a.fecha_verificacion }
    default: return { clave: a.estado, fecha: null }
  }
}

/** Qué datos de la acción se editan en cada estado (igual que app.proteger_accion). */
export function editableAccion(estado: string): 'todo' | 'plan' | 'nada' {
  if (estado === 'abierta' || estado === 'en_analisis') return 'todo'
  if (estado === 'en_ejecucion') return 'plan'
  return 'nada'
}

/** Las tareas se arman en análisis o ejecución y se mueven en ejecución. */
export function planEditable(estado: string): boolean {
  return ['abierta', 'en_analisis', 'en_ejecucion'].includes(estado)
}

// --- Evento ------------------------------------------------------------------------

export type PasoEvento = 'clasificar' | 'crear_accion' | 'cerrar_sin_accion' | 'descartar'

export function pasosEvento(e: { estado: string; requiere_accion: boolean | null }, gestiona: boolean): PasoEvento[] {
  if (!gestiona) return []
  if (e.estado === 'registrado') return ['clasificar', 'descartar']
  if (e.estado === 'clasificado') {
    return e.requiere_accion ? ['crear_accion', 'descartar'] : ['crear_accion', 'cerrar_sin_accion', 'descartar']
  }
  return []
}

/** Etapa del mapa para un estado de evento (los tres finales se dibujan como «resuelto»). */
export function etapaEvento(estado: string): (typeof ETAPAS_EVENTO)[number] {
  if (estado === 'registrado') return 'registrado'
  if (estado === 'clasificado') return 'clasificado'
  return 'resuelto'
}

// --- Vencimientos y bandejas (§17.1) ------------------------------------------------

export type Marca = 'vencido' | 'pronto' | 'en_curso' | null

const dias = (desde: string, hasta: string) =>
  Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86400000)

/** Marca del borde izquierdo: vencido, vence en los próximos `aviso` días o en curso. */
export function marcaVencimiento(fecha: string | null | undefined, hoy: string, abierta = true, aviso = 3): Marca {
  if (!abierta) return null
  if (!fecha) return 'en_curso'
  const d = dias(hoy, fecha)
  if (d < 0) return 'vencido'
  if (d <= aviso) return 'pronto'
  return 'en_curso'
}

export type Grupo = 'vencidos' | 'semana' | 'proximos'

/** Mis pendientes: vencidos, esta semana (hasta el domingo) o próximos (o sin fecha). */
export function grupoPendiente(fecha: string | null | undefined, hoy: string): Grupo {
  if (!fecha) return 'proximos'
  const d = dias(hoy, fecha)
  if (d < 0) return 'vencidos'
  const dow = new Date(`${hoy}T00:00:00Z`).getUTCDay() // 0 = domingo
  const hastaDomingo = dow === 0 ? 0 : 7 - dow
  return d <= hastaDomingo ? 'semana' : 'proximos'
}

/** Ordena por fecha (sin fecha al final). */
export function porFecha<T extends { fecha: string | null }>(a: T, b: T): number {
  if (a.fecha === b.fecha) return 0
  if (!a.fecha) return 1
  if (!b.fecha) return -1
  return a.fecha < b.fecha ? -1 : 1
}

/** «Copiar a Excel»: texto separado por tabulaciones (Excel lo pega en columnas). */
export function aTsv(encabezados: string[], filas: (string | number | null | undefined)[][]): string {
  const celda = (v: string | number | null | undefined) =>
    String(v ?? '').replace(/[\t\r\n]+/g, ' ').trim()
  return [encabezados, ...filas].map((f) => f.map(celda).join('\t')).join('\n')
}

/** Días del mes para el calendario, de lunes a domingo, con relleno del mes anterior y siguiente. */
export function diasDelMes(anio: number, mes: number): { fecha: string; delMes: boolean }[] {
  const primero = new Date(Date.UTC(anio, mes, 1))
  const inicio = (primero.getUTCDay() + 6) % 7 // lunes = 0
  const total = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate()
  const celdas = Math.ceil((inicio + total) / 7) * 7
  return Array.from({ length: celdas }, (_, i) => {
    const d = new Date(Date.UTC(anio, mes, 1 - inicio + i))
    return { fecha: d.toISOString().slice(0, 10), delMes: d.getUTCMonth() === mes }
  })
}
