import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useSesion } from '@/app/sesion'
import { t } from '@/i18n'
import { formatoFechaHora } from '@/lib/fechas'
import { rpc, sinError, supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'

/** Campanita de avisos con actualización en tiempo real. */
export function Campanita({ claro = false }: { claro?: boolean }) {
  const { sesion } = useSesion()
  const uid = sesion?.user.id
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [abierta, setAbierta] = useState(false)
  const clave = ['comunicacion', 'notificaciones', uid]

  const avisos = useQuery({
    queryKey: clave,
    enabled: !!uid,
    queryFn: async () =>
      sinError(await supabase.from('notificaciones').select('id, asunto, texto, destino, leida, creado_en')
        .order('creado_en', { ascending: false }).limit(20)),
  })

  useEffect(() => {
    if (!uid) return
    const canal = supabase.channel(`avisos-${uid}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notificaciones', filter: `usuario_id=eq.${uid}` },
        () => queryClient.invalidateQueries({ queryKey: ['comunicacion', 'notificaciones', uid] }))
      .subscribe()
    return () => { supabase.removeChannel(canal) }
  }, [uid, queryClient])

  const marcarUna = useMutation({
    mutationFn: async (id: string) =>
      sinError(await supabase.from('notificaciones').update({ leida: true, leida_en: new Date().toISOString() }).eq('id', id)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: clave }),
  })
  const marcarTodas = useMutation({
    mutationFn: async () => sinError(await rpc.rpc('marcar_notificaciones_leidas')),
    onSettled: () => queryClient.invalidateQueries({ queryKey: clave }),
  })

  const lista = avisos.data ?? []
  const sinLeer = lista.filter((a) => !a.leida).length

  return (
    <Popover open={abierta} onOpenChange={setAbierta}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon-lg" aria-label={t('campanita.abrir', { n: sinLeer })}
          className={cn('relative size-11', claro && 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-white')}>
          <Bell className="size-5" />
          {sinLeer > 0 && (
            <span className="absolute top-1.5 right-1.5 grid min-w-5 place-items-center rounded-full bg-coral-500 px-1 text-[11px] font-bold text-coral-tinta">
              {sinLeer > 9 ? '9+' : sinLeer}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="font-bold">{t('campanita.titulo')}</p>
          {sinLeer > 0 && (
            <Button variant="ghost" size="sm" onClick={() => marcarTodas.mutate()}>{t('campanita.marcar_todo')}</Button>
          )}
        </div>
        {lista.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">{t('campanita.vacia')}</p>
        ) : (
          <ul className="max-h-96 overflow-y-auto">
            {lista.map((a) => (
              <li key={a.id}>
                <button type="button" className={cn('block w-full px-4 py-3 text-left hover:bg-muted', !a.leida && 'bg-petroleo-50')}
                  onClick={() => {
                    if (!a.leida) marcarUna.mutate(a.id)
                    setAbierta(false)
                    if (a.destino) navigate(a.destino)
                  }}>
                  <p className={cn('text-sm', !a.leida && 'font-bold')}>{a.asunto}</p>
                  <p className="mt-0.5 text-[13px] text-muted-foreground">{a.texto}</p>
                  <p className="mt-1 text-[13px] text-muted-foreground">{formatoFechaHora(a.creado_en)}</p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  )
}
