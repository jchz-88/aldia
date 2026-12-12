import { describe, expect, it } from 'vitest'
import {
  aTsv, checklistAccion, diasDelMes, gravedadExigeAccion, grupoPendiente, marcaVencimiento, pasosAccion,
  pasosEvento, puedeVerificar, queSigue, type AccionResumen, type TareaResumen,
} from './reglas'

const base: AccionResumen = {
  estado: 'abierta', responsable_id: 'resp', metodo_analisis: null, causa_raiz: null, fecha_plan: null,
  metodo_verificacion: null, fecha_verificacion: null, ronda: 1,
}
const tarea = (x: Partial<TareaResumen> = {}): TareaResumen =>
  ({ estado: 'pendiente', responsable_id: 'agente', fecha_limite: '2026-12-20', ronda: 1, activo: true, ...x })

describe('pasos de una acción', () => {
  it('el responsable la lleva adelante; quien no gestiona ni es responsable no ve pasos', () => {
    expect(pasosAccion(base, [], { yo: 'resp', gestiona: false, aprueba: false })).toEqual(['iniciar_analisis'])
    expect(pasosAccion(base, [], { yo: 'otro', gestiona: false, aprueba: false })).toEqual([])
    expect(pasosAccion(base, [], { yo: 'pm', gestiona: true, aprueba: false })).toEqual(['iniciar_analisis', 'cancelar'])
  })

  it('verifica Calidad, nunca el responsable de la acción ni de una tarea (D-032)', () => {
    const a = { ...base, estado: 'en_verificacion' }
    const calidad = { yo: 'cal', gestiona: false, aprueba: true }
    expect(pasosAccion(a, [tarea()], calidad)).toEqual(['verificar'])
    expect(puedeVerificar(a, [tarea({ responsable_id: 'cal' })], calidad)).toBe(false)
    expect(puedeVerificar({ responsable_id: 'cal' }, [], calidad)).toBe(false)
    expect(puedeVerificar(a, [tarea({ responsable_id: 'cal', activo: false })], calidad)).toBe(true)
  })

  it('cerrada o cancelada no tiene pasos', () => {
    const c = { yo: 'pm', gestiona: true, aprueba: true }
    expect(pasosAccion({ ...base, estado: 'cerrada' }, [], c)).toEqual([])
    expect(pasosAccion({ ...base, estado: 'cancelada' }, [], c)).toEqual([])
  })
})

describe('checklist de la acción', () => {
  it('en análisis pide método, causa, tareas de la ronda, fechas y verificación', () => {
    const a = { ...base, estado: 'en_analisis', ronda: 2, metodo_analisis: 'cinco_porques', causa_raiz: 'X',
      fecha_plan: '2026-12-30', metodo_verificacion: 'Revisar tickets', fecha_verificacion: '2027-01-15' }
    expect(checklistAccion(a, [tarea({ ronda: 1, estado: 'hecha' })]).find((i) => i.clave === 'tareas')?.ok).toBe(false)
    expect(checklistAccion(a, [tarea({ ronda: 1 }), tarea({ ronda: 2 })]).every((i) => i.ok)).toBe(true)
    expect(checklistAccion(a, [tarea({ ronda: 2, fecha_limite: null })]).find((i) => i.clave === 'tareas_responsable')?.ok).toBe(false)
  })

  it('en ejecución pide todas las tareas hechas', () => {
    const a = { ...base, estado: 'en_ejecucion' }
    expect(checklistAccion(a, [tarea({ estado: 'hecha' }), tarea()])[0]).toMatchObject({ ok: false, detalle: '1' })
    expect(checklistAccion(a, [tarea({ estado: 'hecha' }), tarea({ activo: false })])[0].ok).toBe(true)
  })
})

describe('qué sigue', () => {
  it('usa la fecha del plan o la de verificación según el estado', () => {
    expect(queSigue({ ...base, estado: 'en_ejecucion', fecha_plan: '2026-12-30' })).toEqual({ clave: 'en_ejecucion', fecha: '2026-12-30' })
    expect(queSigue({ ...base, estado: 'en_verificacion', fecha_verificacion: '2027-01-15' }).fecha).toBe('2027-01-15')
    expect(queSigue({ ...base, estado: 'cerrada' }).fecha).toBeNull()
  })
})

describe('eventos', () => {
  it('alta y crítica exigen acción (D-033)', () => {
    expect(gravedadExigeAccion('alta')).toBe(true)
    expect(gravedadExigeAccion('critica')).toBe(true)
    expect(gravedadExigeAccion('media')).toBe(false)
    expect(pasosEvento({ estado: 'clasificado', requiere_accion: true }, true)).not.toContain('cerrar_sin_accion')
    expect(pasosEvento({ estado: 'clasificado', requiere_accion: false }, true)).toContain('cerrar_sin_accion')
    expect(pasosEvento({ estado: 'registrado', requiere_accion: null }, false)).toEqual([])
  })
})

describe('vencimientos y bandejas', () => {
  it('marca vencido, vence pronto y en curso', () => {
    expect(marcaVencimiento('2026-12-09', '2026-12-10')).toBe('vencido')
    expect(marcaVencimiento('2026-12-12', '2026-12-10')).toBe('pronto')
    expect(marcaVencimiento('2026-12-30', '2026-12-10')).toBe('en_curso')
    expect(marcaVencimiento(null, '2026-12-10')).toBe('en_curso')
    expect(marcaVencimiento('2026-12-09', '2026-12-10', false)).toBeNull()
  })

  it('agrupa mis pendientes en vencidos, esta semana y próximos', () => {
    // 10/12/2026 es jueves: la semana termina el domingo 13.
    expect(grupoPendiente('2026-12-09', '2026-12-10')).toBe('vencidos')
    expect(grupoPendiente('2026-12-13', '2026-12-10')).toBe('semana')
    expect(grupoPendiente('2026-12-14', '2026-12-10')).toBe('proximos')
    expect(grupoPendiente(null, '2026-12-10')).toBe('proximos')
    expect(grupoPendiente('2026-12-13', '2026-12-13')).toBe('semana')
  })

  it('copia a Excel con tabulaciones y sin saltos dentro de una celda', () => {
    expect(aTsv(['Código', 'Título'], [['ACC-0001', 'Uno\tdos\ntres'], ['ACC-0002', null]]))
      .toBe('Código\tTítulo\nACC-0001\tUno dos tres\nACC-0002\t')
  })

  it('arma el mes de lunes a domingo', () => {
    const d = diasDelMes(2026, 11) // diciembre 2026 empieza martes
    expect(d[0]).toEqual({ fecha: '2026-11-30', delMes: false })
    expect(d[1]).toEqual({ fecha: '2026-12-01', delMes: true })
    expect(d.length % 7).toBe(0)
  })
})
