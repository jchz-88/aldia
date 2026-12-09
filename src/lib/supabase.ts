import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

/** Cliente único de Supabase. Solo usa la clave pública; los permisos los aplica RLS. */
export const supabase = url && anonKey ? createClient(url, anonKey) : null
