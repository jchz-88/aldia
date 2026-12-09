import { describe, expect, it } from 'vitest'
import { perfilesAsignables, puede, verboCubre, type Asignacion, type Permiso } from './permisos'

const ORG = 'org-a'
const permisos: Permiso[] = [
  { perfil: 'admin_cuenta', modulo: 'organizacion', verbo: 'C', activo: true },
  { perfil: 'pm', modulo: 'nivel2', verbo: 'G', activo: true },
  { perfil: 'pm', modulo: 'organizacion', verbo: 'V', activo: true },
  { perfil: 'agente', modulo: 'acciones', verbo: 'R', activo: true },
  { perfil: 'agente', modulo: 'nivel2', verbo: 'G', activo: false },
]
const doble: Asignacion[] = [
  { perfil: 'pm', organizacion_id: ORG, servicio_id: 's1', equipo_id: null },
  { perfil: 'agente', organizacion_id: ORG, servicio_id: 's2', equipo_id: null },
]

describe('verboCubre', () => {
  it('cualquier verbo permite ver y aprobar solo se alcanza con A', () => {
    expect(verboCubre('R', 'V')).toBe(true)
    expect(verboCubre('C', 'G')).toBe(true)
    expect(verboCubre('C', 'A')).toBe(false)
    expect(verboCubre('G', 'C')).toBe(false)
  })
})

describe('puede', () => {
  it('usuario con dos perfiles en dos servicios', () => {
    expect(puede(doble, permisos, ORG, 's1', 'nivel2', 'G')).toBe(true)
    expect(puede(doble, permisos, ORG, 's2', 'nivel2', 'G')).toBe(false)
    expect(puede(doble, permisos, ORG, 's2', 'acciones', 'R')).toBe(true)
    expect(puede(doble, permisos, ORG, 's2', 'acciones', 'G')).toBe(false)
  })
  it('dato de toda la organización: ver con cualquier asignación, el resto solo con alcance total', () => {
    expect(puede(doble, permisos, ORG, null, 'organizacion', 'V')).toBe(true)
    expect(puede(doble, permisos, ORG, null, 'nivel2', 'G')).toBe(false)
  })
  it('no cruza organizaciones', () => {
    expect(puede(doble, permisos, 'org-b', 's1', 'nivel2', 'G')).toBe(false)
  })
})

describe('perfilesAsignables', () => {
  it('el Admin cuenta asigna cualquier perfil', () => {
    const admin: Asignacion[] = [{ perfil: 'admin_cuenta', organizacion_id: ORG, servicio_id: null, equipo_id: null }]
    expect(perfilesAsignables(admin, permisos, ORG, null)).toHaveLength(12)
  })
  it('el PM delega su capa o inferiores solo en su servicio', () => {
    const enS1 = perfilesAsignables(doble, permisos, ORG, 's1')
    expect(enS1).toContain('supervisor')
    expect(enS1).toContain('pm')
    expect(enS1).not.toContain('direccion')
    expect(perfilesAsignables(doble, permisos, ORG, 's2')).toEqual([])
    expect(perfilesAsignables(doble, permisos, ORG, null)).toEqual([])
  })
})
