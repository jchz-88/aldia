import { describe, expect, it } from 'vitest'
import { faltantesParaEnviar, filaEditable, modoDefinicion, nivelHabilitado, puedeAgregar } from './reglas'

describe('modoDefinicion', () => {
  it('sigue el estado del servicio', () => {
    expect(modoDefinicion('borrador')).toBe('libre')
    expect(modoDefinicion('definicion_revision')).toBe('revision')
    expect(modoDefinicion('en_construccion')).toBe('adenda')
    expect(modoDefinicion('en_operacion')).toBe('adenda')
    expect(modoDefinicion('finalizado')).toBe('cerrado')
  })
})

describe('filaEditable', () => {
  it('en borrador se edita todo lo no congelado', () => {
    expect(filaEditable('libre', { congelado: false }, false)).toBe(true)
  })
  it('lo congelado nunca se edita', () => {
    expect(filaEditable('libre', { congelado: true }, true)).toBe(false)
    expect(filaEditable('adenda', { congelado: true }, true)).toBe(false)
  })
  it('con N1 aprobada solo se editan filas de una adenda', () => {
    expect(filaEditable('adenda', { congelado: false }, true)).toBe(true)
    expect(filaEditable('adenda', { congelado: false }, false)).toBe(false)
  })
  it('en revisión y finalizado no se edita', () => {
    expect(filaEditable('revision', { congelado: false }, true)).toBe(false)
    expect(filaEditable('cerrado', { congelado: false }, true)).toBe(false)
    expect(puedeAgregar('revision')).toBe(false)
    expect(puedeAgregar('adenda')).toBe(true)
  })
})

describe('faltantesParaEnviar', () => {
  it('pide pliego o contrato y una obligación activos', () => {
    expect(faltantesParaEnviar([], [])).toEqual(['pliego', 'obligacion'])
    expect(faltantesParaEnviar([{ tipo_doc: 'anexo', activo: true }], [{ activo: true }])).toEqual(['pliego'])
    expect(faltantesParaEnviar([{ tipo_doc: 'contrato', activo: true }], [{ activo: false }])).toEqual(['obligacion'])
    expect(faltantesParaEnviar([{ tipo_doc: 'pliego', activo: true }], [{ activo: true }])).toEqual([])
  })
})

describe('nivelHabilitado', () => {
  it('el nivel 2 se abre al aprobar N1 y el 3 al aprobar N2', () => {
    expect(nivelHabilitado(2, 'borrador')).toEqual({ habilitado: false, motivo: 'n1' })
    expect(nivelHabilitado(2, 'en_construccion')).toEqual({ habilitado: true })
    expect(nivelHabilitado(3, 'en_construccion')).toEqual({ habilitado: false, motivo: 'n2' })
    expect(nivelHabilitado(3, 'listo_operar')).toEqual({ habilitado: true })
  })
})
