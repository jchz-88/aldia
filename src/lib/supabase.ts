import { createClient } from '@supabase/supabase-js'
import { t } from '@/i18n'
import type { Database } from '@/types/database'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** ¿Están las variables de entorno de Supabase? Si no, la pantalla de ingreso lo avisa. */
export const supabaseConfigurado = Boolean(url && anonKey)

/** Cliente único de Supabase. Solo usa la clave pública; los permisos los aplica RLS. */
export const supabase = createClient<Database>(url ?? 'http://127.0.0.1:54321', anonKey ?? 'sin-configurar')

/** Funciones del esquema `app` (RPC). */
export const rpc = supabase.schema('app')

/** Devuelve los datos o lanza el error de Supabase para que TanStack Query lo trate como error. */
export function sinError<T>(r: { data: T | null; error: unknown }): T {
  if (r.error) throw r.error
  return r.data as T
}

/**
 * Mensaje amable para un error de Supabase. Los errores de negocio de las funciones SQL
 * (P0001, P0002 y 42501 propios) ya vienen redactados para la persona.
 */
export function mensajeError(error: unknown): string {
  const e = error as { code?: string; message?: string } | null
  const propio = e?.message && !/^(new row|permission denied)/i.test(e.message)
  if (e?.code === '42501') return propio ? e.message! : t('comun.sin_permiso')
  if ((e?.code === 'P0001' || e?.code === 'P0002') && e.message) return e.message
  if (e?.code === '23505') return t('comun.ya_existe')
  return t('comun.error_generico')
}
