import { describe, expect, it } from 'vitest'
import { checklistOk, diasTexto, horario, modoNivel2, requisitoMapeado, siguientesTarea, tareaVencida } from './reglas'

describe('modoNivel2', () => {
  it('sigue el estado del servicio y la compuerta pendiente', () => {
    expect(modoNivel2('borrador', false)).toBe('bloqueado')
    expect(modoNivel2('definicion_revision', false)).toBe('bloqueado')
    expect(modoNivel2('en_construccion', false)).toBe('editable')
    expect(modoNivel2('en_construccion', true)).toBe('revision')
    expect(modoNivel2('en_operacion', false)).toBe('editable')
    expect(modoNivel2('finalizado', false)).toBe('cerrado')
  })
})

describe('diasTexto', () => {
  it('resume rangos, la semana completa y días sueltos', () => {
    expect(diasTexto([1, 2, 3, 4, 5])).toBe('Lun a Vie')
    expect(diasTexto([7, 6, 5, 4, 3, 2, 1])).toBe('Todos los días')
    expect(diasTexto([1, 3, 5])).toBe('Lun, Mié, Vie')
    expect(diasTexto([6, 7])).toBe('Sáb, Dom')
    expect(diasTexto([])).toBe('')
  })
})

describe('horario', () => {
  it('detecta el turno que cruza la medianoche', () => {
    expect(horario('08:00:00', '14:00:00')).toEqual({ texto: '08:00 a 14:00', cruzaMedianoche: false })
    expect(horario('22:00:00', '06:00:00').cruzaMedianoche).toBe(true)
  })
})

describe('requisitoMapeado', () => {
  it('pide puesto siempre y turno solo si el pliego nombra uno', () => {
    expect(requisitoMapeado({ puesto_id: null, turno_id: null, turno: null })).toBe(false)
    expect(requisitoMapeado({ puesto_id: 'p', turno_id: null, turno: null })).toBe(true)
    expect(requisitoMapeado({ puesto_id: 'p', turno_id: null, turno: 'Mañana' })).toBe(false)
    expect(requisitoMapeado({ puesto_id: 'p', turno_id: 't', turno: 'Mañana' })).toBe(true)
  })
})

describe('checklistOk', () => {
  it('exige ítems y todos cumplidos', () => {
    expect(checklistOk(undefined)).toBe(false)
    expect(checklistOk([])).toBe(false)
    expect(checklistOk([{ ok: true }, { ok: false }])).toBe(false)
    expect(checklistOk([{ ok: true }])).toBe(true)
  })
})

describe('tareas del plan', () => {
  it('ofrece los movimientos de cada estado', () => {
    expect(siguientesTarea('pendiente')).toEqual(['en_curso', 'hecha'])
    expect(siguientesTarea('hecha')).toEqual(['en_curso'])
  })
  it('una tarea hecha no vence', () => {
    expect(tareaVencida({ estado: 'pendiente', fecha_limite: '2026-12-01' }, '2026-12-09')).toBe(true)
    expect(tareaVencida({ estado: 'hecha', fecha_limite: '2026-12-01' }, '2026-12-09')).toBe(false)
    expect(tareaVencida({ estado: 'en_curso', fecha_limite: null }, '2026-12-09')).toBe(false)
  })
})
