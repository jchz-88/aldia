import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { Campo } from '@/components/aldia/Campo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useSesion } from '@/app/sesion'
import { t } from '@/i18n'
import { mensajeError, rpc, sinError, supabase, supabaseConfigurado } from '@/lib/supabase'
import { MarcoIngreso } from './MarcoIngreso'
import { contrasenaEsquema, correoEsquema, ingresoEsquema, registroEsquema } from './esquemas'

type Modo = 'contrasena' | 'enlace' | 'olvide' | 'registro'
type Invitacion = { organizacion: string; correo: string; perfil: string; vigente: boolean }

const aviso = 'rounded-lg bg-secondary p-3 text-sm text-secondary-foreground'
const botonPrincipal = 'h-11 w-full text-base font-semibold'
const enlace = 'text-sm font-medium text-petroleo-500 underline-offset-4 hover:underline'

export function Ingresar() {
  const { sesion, cargando } = useSesion()
  const [params] = useSearchParams()
  const token = params.get('invitacion')

  const invitacion = useQuery({
    queryKey: ['ingreso', 'invitacion', token],
    enabled: !!token,
    queryFn: async () => (sinError(await rpc.rpc('ver_invitacion', { token: token! })) as Invitacion[])[0] ?? null,
  })

  if (cargando || (token && invitacion.isPending)) return <MarcoIngreso><p>{t('comun.cargando')}</p></MarcoIngreso>
  if (sesion && !token) return <Navigate to="/" replace />

  const inv = invitacion.data ?? null

  return (
    <MarcoIngreso>
      {token && <TarjetaInvitacion inv={inv} />}
      {sesion && token
        ? inv?.vigente && <AceptarInvitacion token={token} inv={inv} correoSesion={sesion.user.email ?? ''} />
        : <Formularios inv={inv?.vigente ? inv : null} token={token} />}
    </MarcoIngreso>
  )
}

function TarjetaInvitacion({ inv }: { inv: Invitacion | null }) {
  if (!inv) return <p className={`${aviso} mb-6`} role="alert">{t('ingresar.invitacion.inexistente')}</p>
  if (!inv.vigente) return <p className={`${aviso} mb-6`} role="alert">{t('ingresar.invitacion.vencida')}</p>
  return (
    <div className="mb-6 rounded-xl bg-card p-4 shadow-sm">
      <p className="font-bold">{t('ingresar.invitacion.titulo', { organizacion: inv.organizacion })}</p>
      <p className="mt-1 text-sm text-muted-foreground">
        {t('ingresar.invitacion.detalle', { perfil: t(`perfiles.${inv.perfil}`), correo: inv.correo })}
      </p>
    </div>
  )
}

function AceptarInvitacion({ token, inv, correoSesion }: { token: string; inv: Invitacion; correoSesion: string }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const aceptar = useMutation({
    mutationFn: async () => sinError(await rpc.rpc('aceptar_invitacion', { token })),
    onSuccess: async () => {
      toast.success(t('ingresar.invitacion.aceptada', { organizacion: inv.organizacion }))
      await queryClient.invalidateQueries({ queryKey: ['organizacion'] })
      navigate('/', { replace: true })
    },
    onError: (e) => toast.error(mensajeError(e)),
  })

  if (correoSesion.toLowerCase() !== inv.correo) {
    return (
      <div className="space-y-4">
        <p className={aviso} role="alert">{t('ingresar.invitacion.otro_correo', { correo: inv.correo })}</p>
        <Button variant="secondary" className={botonPrincipal} onClick={() => supabase.auth.signOut()}>
          {t('nav.salir')}
        </Button>
      </div>
    )
  }
  return (
    <Button className={botonPrincipal} disabled={aceptar.isPending} onClick={() => aceptar.mutate()}>
      {t('ingresar.invitacion.aceptar')}
    </Button>
  )
}

function Formularios({ inv, token }: { inv: Invitacion | null; token: string | null }) {
  const [modo, setModo] = useState<Modo>(inv ? 'registro' : 'contrasena')
  const volverA = token ? `${location.origin}/ingresar?invitacion=${encodeURIComponent(token)}` : `${location.origin}/`

  if (!supabaseConfigurado) return <p className={aviso} role="alert">{t('ingresar.sin_configurar')}</p>

  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">
        {modo === 'olvide' ? t('ingresar.recuperar_titulo') : t('ingresar.titulo')}
      </h1>
      <div className="mt-6">
        {modo === 'contrasena' && <FormContrasena correoInicial={inv?.correo} />}
        {modo === 'enlace' && <FormEnlace correoInicial={inv?.correo} redirigirA={volverA} crearCuenta={!!inv} />}
        {modo === 'olvide' && <FormOlvide />}
        {modo === 'registro' && inv && <FormRegistro inv={inv} redirigirA={volverA} />}
      </div>
      <div className="mt-6 flex flex-col items-start gap-2">
        {inv && modo !== 'registro' && (
          <button type="button" className={enlace} onClick={() => setModo('registro')}>{t('ingresar.invitacion.crear_cuenta')}</button>
        )}
        {inv && modo === 'registro' && (
          <button type="button" className={enlace} onClick={() => setModo('contrasena')}>{t('ingresar.invitacion.ya_tengo')}</button>
        )}
        {modo === 'contrasena' && (
          <>
            <button type="button" className={enlace} onClick={() => setModo('enlace')}>{t('ingresar.con_enlace')}</button>
            <button type="button" className={enlace} onClick={() => setModo('olvide')}>{t('ingresar.olvide')}</button>
          </>
        )}
        {(modo === 'enlace' || modo === 'olvide') && (
          <button type="button" className={enlace} onClick={() => setModo('contrasena')}>
            {modo === 'olvide' ? t('ingresar.volver') : t('ingresar.con_contrasena')}
          </button>
        )}
      </div>
    </>
  )
}

function FormContrasena({ correoInicial }: { correoInicial?: string }) {
  const f = useForm({ resolver: zodResolver(ingresoEsquema), defaultValues: { correo: correoInicial ?? '', contrasena: '' } })
  const [error, setError] = useState<string | null>(null)
  return (
    <form className="space-y-4" noValidate onSubmit={f.handleSubmit(async ({ correo, contrasena }) => {
      setError(null)
      const { error } = await supabase.auth.signInWithPassword({ email: correo, password: contrasena })
      if (error) setError(t('ingresar.error_credenciales'))
    })}>
      <Campo id="correo" etiqueta={t('ingresar.correo')} error={f.formState.errors.correo?.message}>
        <Input id="correo" type="email" autoComplete="email" className="h-11 text-base" {...f.register('correo')} />
      </Campo>
      <Campo id="contrasena" etiqueta={t('ingresar.contrasena')} error={f.formState.errors.contrasena?.message}>
        <Input id="contrasena" type="password" autoComplete="current-password" className="h-11 text-base" {...f.register('contrasena')} />
      </Campo>
      {error && <p role="alert" className="text-sm font-medium text-error">{error}</p>}
      <Button type="submit" className={botonPrincipal} disabled={f.formState.isSubmitting}>{t('ingresar.boton')}</Button>
    </form>
  )
}

function FormEnlace({ correoInicial, redirigirA, crearCuenta }: { correoInicial?: string; redirigirA: string; crearCuenta: boolean }) {
  const f = useForm({ resolver: zodResolver(z.object({ correo: correoEsquema })), defaultValues: { correo: correoInicial ?? '' } })
  const [enviado, setEnviado] = useState<string | null>(null)
  if (enviado) return <p className={aviso} role="status">{t('ingresar.enlace_enviado', { correo: enviado })}</p>
  return (
    <form className="space-y-4" noValidate onSubmit={f.handleSubmit(async ({ correo }) => {
      const { error } = await supabase.auth.signInWithOtp({
        email: correo, options: { emailRedirectTo: redirigirA, shouldCreateUser: crearCuenta },
      })
      // No revelamos si el correo tiene cuenta: el mensaje es el mismo.
      if (error && error.status !== 422 && error.status !== 400) toast.error(t('comun.error_generico'))
      else setEnviado(correo)
    })}>
      <Campo id="correo" etiqueta={t('ingresar.correo')} error={f.formState.errors.correo?.message}>
        <Input id="correo" type="email" autoComplete="email" className="h-11 text-base" {...f.register('correo')} />
      </Campo>
      <Button type="submit" className={botonPrincipal} disabled={f.formState.isSubmitting}>{t('ingresar.enviar_enlace')}</Button>
    </form>
  )
}

function FormOlvide() {
  const f = useForm({ resolver: zodResolver(z.object({ correo: correoEsquema })), defaultValues: { correo: '' } })
  const [enviado, setEnviado] = useState<string | null>(null)
  if (enviado) return <p className={aviso} role="status">{t('ingresar.recuperar_enviado', { correo: enviado })}</p>
  return (
    <form className="space-y-4" noValidate onSubmit={f.handleSubmit(async ({ correo }) => {
      await supabase.auth.resetPasswordForEmail(correo, { redirectTo: `${location.origin}/restablecer` })
      setEnviado(correo)
    })}>
      <Campo id="correo" etiqueta={t('ingresar.correo')} error={f.formState.errors.correo?.message}>
        <Input id="correo" type="email" autoComplete="email" className="h-11 text-base" {...f.register('correo')} />
      </Campo>
      <Button type="submit" className={botonPrincipal} disabled={f.formState.isSubmitting}>{t('ingresar.recuperar_boton')}</Button>
    </form>
  )
}

function FormRegistro({ inv, redirigirA }: { inv: Invitacion; redirigirA: string }) {
  const f = useForm({ resolver: zodResolver(registroEsquema), defaultValues: { nombre: '', contrasena: '' } })
  const [confirmar, setConfirmar] = useState(false)
  if (confirmar) return <p className={aviso} role="status">{t('ingresar.invitacion.confirmar_correo')}</p>
  return (
    <form className="space-y-4" noValidate onSubmit={f.handleSubmit(async ({ nombre, contrasena }) => {
      const { data, error } = await supabase.auth.signUp({
        email: inv.correo, password: contrasena, options: { data: { nombre }, emailRedirectTo: redirigirA },
      })
      if (error) toast.error(error.code === 'user_already_exists' ? t('ingresar.invitacion.ya_tengo') : t('comun.error_generico'))
      else if (!data.session) setConfirmar(true)
    })}>
      <Campo id="correo" etiqueta={t('ingresar.correo')}>
        <Input id="correo" type="email" value={inv.correo} readOnly className="h-11 text-base" />
      </Campo>
      <Campo id="nombre" etiqueta={t('ingresar.invitacion.nombre')} error={f.formState.errors.nombre?.message}>
        <Input id="nombre" autoComplete="name" className="h-11 text-base" {...f.register('nombre')} />
      </Campo>
      <Campo id="contrasena" etiqueta={t('ingresar.invitacion.contrasena_nueva')} error={f.formState.errors.contrasena?.message}>
        <Input id="contrasena" type="password" autoComplete="new-password" className="h-11 text-base" {...f.register('contrasena')} />
      </Campo>
      <Button type="submit" className={botonPrincipal} disabled={f.formState.isSubmitting}>{t('ingresar.invitacion.crear_cuenta')}</Button>
    </form>
  )
}

export function Restablecer() {
  const { sesion, cargando } = useSesion()
  const navigate = useNavigate()
  const f = useForm({ resolver: zodResolver(contrasenaEsquema), defaultValues: { contrasena: '' } })

  if (cargando) return <MarcoIngreso><p>{t('comun.cargando')}</p></MarcoIngreso>
  return (
    <MarcoIngreso>
      <h1 className="text-2xl font-bold tracking-tight">{t('restablecer.titulo')}</h1>
      {!sesion ? <p className={`${aviso} mt-6`} role="alert">{t('restablecer.sin_sesion')}</p> : (
        <form className="mt-6 space-y-4" noValidate onSubmit={f.handleSubmit(async ({ contrasena }) => {
          const { error } = await supabase.auth.updateUser({ password: contrasena })
          if (error) toast.error(t('comun.error_generico'))
          else { toast.success(t('restablecer.listo')); navigate('/', { replace: true }) }
        })}>
          <Campo id="contrasena" etiqueta={t('ingresar.contrasena')} error={f.formState.errors.contrasena?.message}>
            <Input id="contrasena" type="password" autoComplete="new-password" className="h-11 text-base" {...f.register('contrasena')} />
          </Campo>
          <Button type="submit" className={botonPrincipal} disabled={f.formState.isSubmitting}>{t('restablecer.boton')}</Button>
        </form>
      )}
    </MarcoIngreso>
  )
}
