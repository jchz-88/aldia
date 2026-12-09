import esAR from './es-AR.json'

type Textos = typeof esAR

/**
 * Devuelve un texto de la interfaz por ruta con puntos, p. ej. t('ingresar.titulo').
 * Con `vars` reemplaza los marcadores {{clave}} que vengan en el objeto; los demás quedan.
 */
export function t(ruta: string, vars?: Record<string, string | number>): string {
  const valor = ruta.split('.').reduce<unknown>((nodo, clave) => {
    if (nodo && typeof nodo === 'object') return (nodo as Record<string, unknown>)[clave]
    return undefined
  }, esAR as Textos)
  if (typeof valor !== 'string') return ruta
  if (!vars) return valor
  return valor.replace(/\{\{(\w+)\}\}/g, (marca, clave: string) =>
    clave in vars ? String(vars[clave]) : marca,
  )
}
