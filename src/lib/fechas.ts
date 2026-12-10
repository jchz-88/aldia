const fechaUtc = new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' })
const fechaLocal = new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })
const fechaHora = new Intl.DateTimeFormat('es-AR', { dateStyle: 'short', timeStyle: 'short' })

/**
 * «2027-01-04» → «04/01/2027». Las fechas sin hora se tratan en UTC para no correr el día;
 * un instante (con hora) se muestra en la zona del navegador.
 */
export function formatoFecha(iso: string | null | undefined): string {
  if (!iso) return '—'
  return iso.length === 10 ? fechaUtc.format(new Date(`${iso}T00:00:00Z`)) : fechaLocal.format(new Date(iso))
}

export function formatoFechaHora(iso: string | null | undefined): string {
  if (!iso) return '—'
  return fechaHora.format(new Date(iso))
}

/** Hoy en formato ISO (yyyy-mm-dd) en la zona del navegador. */
export function hoyIso(): string {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
