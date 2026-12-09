import esAR from './es-AR.json'

type Textos = typeof esAR

/** Devuelve un texto de la interfaz por ruta con puntos, p. ej. t('ingresar.titulo'). */
export function t(ruta: string): string {
  const valor = ruta.split('.').reduce<unknown>((nodo, clave) => {
    if (nodo && typeof nodo === 'object') return (nodo as Record<string, unknown>)[clave]
    return undefined
  }, esAR as Textos)
  return typeof valor === 'string' ? valor : ruta
}
