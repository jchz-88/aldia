import type { Session } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase } from '@/lib/supabase'

type EstadoSesion = { sesion: Session | null; cargando: boolean; recuperando: boolean }

const SesionContexto = createContext<EstadoSesion>({ sesion: null, cargando: true, recuperando: false })

/** Sesión de Supabase Auth. Al cambiar de usuario se limpia la caché de datos. */
export function SesionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [estado, setEstado] = useState<EstadoSesion>({ sesion: null, cargando: true, recuperando: false })

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) =>
      setEstado((e) => ({ ...e, sesion: data.session, cargando: false })),
    )
    const { data } = supabase.auth.onAuthStateChange((evento, sesion) => {
      setEstado((e) => {
        if (e.sesion?.user.id !== sesion?.user.id) queryClient.clear()
        return { sesion, cargando: false, recuperando: evento === 'PASSWORD_RECOVERY' || (e.recuperando && evento !== 'SIGNED_OUT') }
      })
    })
    return () => data.subscription.unsubscribe()
  }, [queryClient])

  return <SesionContexto.Provider value={estado}>{children}</SesionContexto.Provider>
}

export function useSesion() {
  return useContext(SesionContexto)
}
