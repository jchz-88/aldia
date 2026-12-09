import { describe, expect, it } from 'vitest'
import { t } from './index'

describe('t', () => {
  it('devuelve el texto de una ruta existente', () => {
    expect(t('app.nombre')).toBe('AlDía')
  })
  it('devuelve la ruta si no existe', () => {
    expect(t('no.existe')).toBe('no.existe')
  })
  it('reemplaza los marcadores que recibe y deja los demás', () => {
    expect(t('comun.de', { a: 134, b: 144 })).toBe('134 de 144')
    expect(t('configuracion.plantillas_ayuda', { otro: 'x' })).toContain('{{perfil}}')
  })
})
