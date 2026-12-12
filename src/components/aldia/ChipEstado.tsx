import { cn } from '@/lib/utils'

export type Tono = 'ok' | 'advertencia' | 'error' | 'info' | 'revision' | 'neutro'

const tonos: Record<Tono, string> = {
  ok: 'bg-ok-fondo text-ok',
  advertencia: 'bg-advertencia-fondo text-advertencia',
  error: 'bg-error-fondo text-error',
  info: 'bg-info-fondo text-info',
  revision: 'bg-revision-fondo text-revision',
  neutro: 'bg-muted text-muted-foreground',
}

/** Mapa de cada estado del plan (§7) a uno de los cinco colores de estado del kit. */
const tonoPorEstado: Record<string, Tono> = {
  // Servicio
  borrador: 'neutro',
  definicion_revision: 'revision',
  en_construccion: 'info',
  listo_operar: 'advertencia',
  en_operacion: 'ok',
  suspendido: 'error',
  finalizado: 'neutro',
  // Acción (motor único)
  abierta: 'info',
  en_analisis: 'revision',
  en_ejecucion: 'advertencia',
  en_verificacion: 'revision',
  cerrada: 'ok',
  cancelada: 'neutro',
  // Evento
  registrado: 'info',
  clasificado: 'revision',
  con_accion: 'advertencia',
  cerrado_sin_accion: 'ok',
  descartado: 'neutro',
  // Tarea del plan de transición
  en_curso: 'advertencia',
  hecha: 'ok',
  // Certificación
  vigente: 'ok',
  por_vencer: 'advertencia',
  sin_vencimiento: 'neutro',
  // Invitación
  pendiente: 'info',
  aceptada: 'ok',
  revocada: 'neutro',
  vencida: 'error',
}

export function tonoDeEstado(estado: string): Tono {
  return tonoPorEstado[estado] ?? 'neutro'
}

/** Chip de estado con color semántico. */
export function ChipEstado({ estado, texto, tono, className }: {
  estado?: string; texto: string; tono?: Tono; className?: string
}) {
  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-[13px] font-semibold whitespace-nowrap',
      tonos[tono ?? tonoDeEstado(estado ?? '')], className)}>
      {texto}
    </span>
  )
}
