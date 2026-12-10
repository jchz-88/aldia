/**
 * Espejo en el cliente de las reglas de permisos de la base (kit §2.1). Sirve para mostrar u
 * ocultar acciones; quien decide de verdad es RLS y las funciones de `app`.
 */

export const PERFILES = [
  'admin_cuenta', 'direccion', 'administracion', 'pm', 'rrhh', 'supervisor',
  'tl', 'calidad', 'dueno_sgc', 'auditor', 'agente', 'cliente',
] as const
export type Perfil = (typeof PERFILES)[number]

export const MODULOS = [
  'organizacion', 'nivel1', 'nivel2', 'nivel3', 'acciones', 'calidad', 'mediciones',
  'personas', 'comunicacion', 'capacitacion', 'documentos', 'sgc', 'config_servicio',
] as const
export type Modulo = (typeof MODULOS)[number]

export const VERBOS = ['C', 'A', 'G', 'R', 'V'] as const
export type Verbo = (typeof VERBOS)[number]

export type Asignacion = {
  perfil: string
  organizacion_id: string
  servicio_id: string | null
  equipo_id: string | null
}

export type Permiso = { perfil: string; modulo: string; verbo: string; activo: boolean }

/** Igual que app.verbo_cubre. */
export function verboCubre(tenido: string, pedido: Verbo): boolean {
  switch (pedido) {
    case 'V': return true
    case 'R': return ['R', 'G', 'C'].includes(tenido)
    case 'G': return ['G', 'C'].includes(tenido)
    case 'A': return tenido === 'A'
    case 'C': return tenido === 'C'
  }
}

/** Igual que app.capa_perfil. */
export function capaPerfil(perfil: string): number {
  const capas: Record<string, number> = {
    admin_cuenta: 0, direccion: 1, dueno_sgc: 1, administracion: 1, auditor: 1,
    pm: 2, rrhh: 2, cliente: 2, supervisor: 3, calidad: 3, tl: 4, agente: 5,
  }
  return capas[perfil] ?? 99
}

/**
 * Igual que app.puede, con las asignaciones vigentes del usuario y la matriz de su organización.
 * servicio nulo = dato de toda la organización.
 */
export function puede(
  asignaciones: Asignacion[], permisos: Permiso[],
  org: string, servicio: string | null, modulo: Modulo, verbo: Verbo,
): boolean {
  return asignaciones.some((a) =>
    a.organizacion_id === org &&
    (a.servicio_id === null || (servicio !== null && a.servicio_id === servicio) || (servicio === null && verbo === 'V')) &&
    permisos.some((p) => p.activo && p.perfil === a.perfil && p.modulo === modulo && verboCubre(p.verbo, verbo)),
  )
}

/** Igual que app.perfiles_lo_propio: estos perfiles solo ven lo suyo en los módulos de personas. */
export const PERFILES_LO_PROPIO = ['agente', 'cliente']

/** ¿Puede ver el módulo más allá de lo propio? (algún perfil que no sea de «lo propio»). */
export function veMasQueLoPropio(
  asignaciones: Asignacion[], permisos: Permiso[], org: string, servicio: string | null, modulo: Modulo,
): boolean {
  return puede(asignaciones.filter((a) => !PERFILES_LO_PROPIO.includes(a.perfil)), permisos, org, servicio, modulo, 'V')
}

const NO_ASIGNAN = ['agente', 'cliente', 'auditor', 'administracion']

/** Perfiles que el usuario puede asignar en ese alcance (igual que app.puede_asignar). */
export function perfilesAsignables(
  asignaciones: Asignacion[], permisos: Permiso[],
  org: string, servicio: string | null, equipo: string | null = null,
): Perfil[] {
  if (puede(asignaciones, permisos, org, null, 'organizacion', 'C')) return [...PERFILES]
  return PERFILES.filter((perfil) =>
    asignaciones.some((a) =>
      a.organizacion_id === org &&
      !NO_ASIGNAN.includes(a.perfil) &&
      capaPerfil(a.perfil) <= capaPerfil(perfil) &&
      (a.servicio_id === null || a.servicio_id === servicio) &&
      (a.equipo_id === null || a.equipo_id === equipo),
    ),
  )
}
