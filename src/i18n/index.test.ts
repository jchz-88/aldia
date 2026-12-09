import { describe, expect, it } from 'vitest'
import { t } from './index'

describe('t', () => {
  it('devuelve el texto de una ruta existente', () => {
    expect(t('app.nombre')).toBe('AlDía')
  })
  it('devuelve la ruta si no existe', () => {
    expect(t('no.existe')).toBe('no.existe')
  })
})
