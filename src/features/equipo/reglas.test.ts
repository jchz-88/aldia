import { describe, expect, it } from 'vitest'
import { accionesServicio, brecha, modoNivel3, nivelActual, ordenCertificacion, pideMotivo, resumenDotacion, vigente } from './reglas'

describe('modoNivel3', () => {
  it('se abre con la compuerta N2 aprobada', () => {
    expect(modoNivel3('en_construccion')).toBe('bloqueado')
    expect(modoNivel3('listo_operar')).toBe('editable')
    expect(modoNivel3('suspendido')).toBe('editable')
    expect(modoNivel3('finalizado')).toBe('cerrado')
  })
})

describe('accionesServicio', () => {
  const pm = { pm: true, direccion: false }
  const dir = { pm: false, direccion: true }
  it('el PM pasa a operación; Dirección suspende, reanuda y finaliza', () => {
    expect(accionesServicio('listo_operar', pm)).toEqual(['habilitar_n3'])
    expect(accionesServicio('listo_operar', dir)).toEqual(['finalizar'])
    expect(accionesServicio('en_operacion', dir)).toEqual(['suspender', 'finalizar'])
    expect(accionesServicio('suspendido', dir)).toEqual(['reanudar', 'finalizar'])
    expect(accionesServicio('en_operacion', pm)).toEqual([])
    expect(accionesServicio('finalizado', { pm: true, direccion: true })).toEqual([])
  })
  it('suspender y finalizar piden motivo', () => {
    expect(pideMotivo('suspender')).toBe(true)
    expect(pideMotivo('finalizar')).toBe(true)
    expect(pideMotivo('reanudar')).toBe(false)
  })
})

describe('vigente', () => {
  it('cuenta a quien ingresó y no egresó', () => {
    const hoy = '2026-12-09'
    expect(vigente({ activo: true, fecha_ingreso: '2026-11-01', fecha_egreso: null }, hoy)).toBe(true)
    expect(vigente({ activo: true, fecha_ingreso: '2026-12-15', fecha_egreso: null }, hoy)).toBe(false)
    expect(vigente({ activo: false, fecha_ingreso: '2026-11-01', fecha_egreso: '2026-12-01' }, hoy)).toBe(false)
  })
})

describe('resumenDotacion', () => {
  it('suma exigida, real y faltante', () => {
    expect(resumenDotacion([{ exigida: 3, real: 2, faltante: 1 }, { exigida: 1, real: 1, faltante: 0 }, { exigida: null, real: 1, faltante: null }]))
      .toEqual({ exigida: 4, real: 4, faltante: 1 })
  })
})

describe('competencias', () => {
  const evals = [
    { competencia_id: 'c', nivel_actual: 2, fecha: '2026-10-01', creado_en: '2026-10-01T10:00' },
    { competencia_id: 'c', nivel_actual: 3, fecha: '2026-11-01', creado_en: '2026-11-01T10:00' },
    { competencia_id: 'd', nivel_actual: 4, fecha: '2026-12-01', creado_en: '2026-12-01T10:00' },
  ]
  it('vale la evaluación más reciente', () => {
    expect(nivelActual(evals, 'c')?.nivel_actual).toBe(3)
    expect(nivelActual(evals, 'x')).toBeNull()
  })
  it('calcula la brecha contra el nivel requerido', () => {
    expect(brecha(3, 3)).toBe('cumple')
    expect(brecha(3, 2)).toBe('brecha')
    expect(brecha(3, null)).toBe('sin_evaluar')
  })
})

describe('ordenCertificacion', () => {
  it('pone primero lo vencido', () => {
    const lista = ['vigente', 'sin_vencimiento', 'vencida', 'por_vencer'].sort((a, b) => ordenCertificacion(a) - ordenCertificacion(b))
    expect(lista).toEqual(['vencida', 'por_vencer', 'vigente', 'sin_vencimiento'])
  })
})
