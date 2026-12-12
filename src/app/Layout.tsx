import { Building2, CalendarDays, FileSignature, Hammer, Home, LayoutGrid, ListChecks, ListTodo, LogOut, Network, Settings, TriangleAlert, UserRoundCheck, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, Navigate, NavLink, Outlet } from 'react-router'
import { Campanita } from '@/components/aldia/Campanita'
import { Cargando } from '@/components/aldia/Cargando'
import { EstadoVacio } from '@/components/aldia/EstadoVacio'
import { Logo } from '@/components/aldia/Logo'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useOrganizacion } from '@/app/organizacion'
import { useSesion } from '@/app/sesion'
import type { Modulo, Verbo } from '@/lib/permisos'
import { t } from '@/i18n'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'

/** `movil`: candidata al menú inferior del celular (las cinco primeras visibles); el resto, al menú de la persona. */
type ItemNav = { a: string; texto: string; corto?: string; icono: typeof Home; visible: boolean; movil?: boolean }

/** Esqueleto con sesión: barra lateral (menú inferior en celular), selector de servicio y campanita. */
export function Layout() {
  const { sesion, cargando: cargandoSesion, recuperando } = useSesion()
  const o = useOrganizacion()

  if (cargandoSesion) return null
  if (!sesion) return <Navigate to="/ingresar" replace />
  if (recuperando) return <Navigate to="/restablecer" replace />

  const loMio: ItemNav[] = [
    { a: '/', texto: t('nav.inicio'), icono: Home, visible: true, movil: true },
    { a: '/mis-pendientes', texto: t('nav.pendientes'), corto: t('nav.pendientes_corto'), icono: ListTodo, visible: !!o.org, movil: true },
    { a: '/calendario', texto: t('nav.calendario'), icono: CalendarDays, visible: !!o.org },
  ]
  const actual = o.servicioActual?.id
  const gestion: ItemNav[] = [
    { a: `/s/${actual}/eventos`, texto: t('nav.eventos'), icono: TriangleAlert, movil: true,
      visible: !!actual && o.puede('acciones', 'V', actual) },
    { a: `/s/${actual}/acciones`, texto: t('nav.acciones'), icono: ListChecks, movil: true,
      visible: !!actual && o.puede('acciones', 'V', actual) },
    { a: '/servicios', texto: t('nav.servicios'), icono: LayoutGrid, visible: !!o.org, movil: true },
    { a: `/s/${actual}/definicion`, texto: t('nav.definicion'), icono: FileSignature, movil: true,
      visible: !!actual && o.puede('nivel1', 'V', actual) },
    { a: `/s/${actual}/construccion`, texto: t('nav.construccion'), corto: t('nav.construccion_corto'), icono: Hammer, movil: true,
      visible: !!actual && o.puede('nivel2', 'V', actual) },
    { a: `/s/${actual}/equipo`, texto: t('nav.equipo'), icono: UserRoundCheck, movil: true,
      visible: !!actual && o.puede('nivel3', 'V', actual) },
    { a: '/org/usuarios', texto: t('nav.usuarios'), icono: Users, visible: o.puede('organizacion', 'V') },
    { a: '/org/configuracion', texto: t('nav.configuracion'), icono: Settings, visible: o.puede('organizacion', 'V') },
    { a: '/org/sgc', texto: t('nav.sgc'), icono: Network, visible: o.puede('organizacion', 'V') },
  ]
  const movil = [...loMio, ...gestion].filter((i) => i.visible && i.movil).slice(0, 5)
  const extra = [...loMio, ...gestion].filter((i) => i.visible && !movil.includes(i))

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[16rem_minmax(0,1fr)]">
      {/* Barra lateral (escritorio) */}
      <aside className="sticky top-0 hidden h-dvh flex-col bg-sidebar text-sidebar-foreground md:flex">
        <div className="px-5 pt-6 pb-4"><Logo claro tamano={30} /></div>
        <SelectorOrganizacion />
        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4" aria-label={t('nav.menu')}>
          <GrupoNav titulo={t('nav.lo_mio')} items={loMio} />
          {gestion.some((i) => i.visible) && <GrupoNav titulo={t('nav.gestion')} items={gestion} />}
        </nav>
        <div className="border-t border-sidebar-border p-3"><MenuUsuario claro /></div>
      </aside>

      <div className="flex min-h-dvh flex-col pb-20 md:pb-0">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur md:px-8">
          <Logo tamano={26} className="md:hidden" />
          <div className="flex min-w-0 flex-1 items-center gap-1">
            {o.org && o.servicios.length > 0 && <SelectorServicio />}
            <div className="ml-auto flex items-center gap-1">
              <Campanita />
              <div className="md:hidden"><MenuUsuario extra={extra} /></div>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8 md:py-8">
          {o.cargando ? <Cargando /> : !o.org && !o.esOperador ? (
            <EstadoVacio texto={t('sin_organizacion.titulo')} detalle={t('sin_organizacion.texto')} />
          ) : <Outlet />}
        </main>
      </div>

      {/* Menú inferior (celular) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid border-t bg-card md:hidden" aria-label={t('nav.menu')}
        style={{ gridTemplateColumns: `repeat(${movil.length}, minmax(0, 1fr))` }}>
        {movil.map((i) => (
          <NavLink key={i.a} to={i.a} end={i.a === '/'}
            className={({ isActive }) => cn('flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-[12px] font-semibold',
              isActive ? 'text-petroleo-700' : 'text-muted-foreground')}>
            <i.icono className="size-5" aria-hidden="true" /><span className="max-w-full truncate">{i.corto ?? i.texto}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

function GrupoNav({ titulo, items }: { titulo: string; items: ItemNav[] }) {
  return (
    <div>
      <p className="px-3 pb-2 text-[13px] font-semibold tracking-wide uppercase opacity-60">{titulo}</p>
      <ul className="space-y-1">
        {items.filter((i) => i.visible).map((i) => (
          <li key={i.a}>
            <NavLink to={i.a} end={i.a === '/'}
              className={({ isActive }) => cn('flex h-11 items-center gap-3 rounded-lg px-3 font-medium transition-colors',
                isActive ? 'bg-sidebar-accent text-white' : 'hover:bg-sidebar-accent/60 hover:text-white')}>
              <i.icono className="size-5" aria-hidden="true" />{i.texto}
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  )
}

function SelectorOrganizacion() {
  const o = useOrganizacion()
  if (o.organizaciones.length === 0) return null
  if (o.organizaciones.length === 1) {
    return (
      <p className="mx-3 flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2.5 text-sm font-semibold text-white">
        <Building2 className="size-4 shrink-0" aria-hidden="true" /><span className="truncate">{o.org?.nombre}</span>
      </p>
    )
  }
  return (
    <div className="px-3">
      <Select value={o.org?.id} onValueChange={o.elegirOrg}>
        <SelectTrigger aria-label={t('nav.organizacion')} className="h-11 w-full border-white/15 bg-white/10 font-semibold text-white">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {o.organizaciones.map((org) => <SelectItem key={org.id} value={org.id}>{org.nombre}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  )
}

function SelectorServicio() {
  const o = useOrganizacion()
  return (
    <Select value={o.servicioActual?.id ?? ''} onValueChange={(v) => o.elegirServicio(v || null)}>
      <SelectTrigger aria-label={t('nav.servicio_actual')} className="h-11 w-full min-w-0 max-w-72 bg-card">
        <SelectValue placeholder={t('nav.sin_servicio')} />
      </SelectTrigger>
      <SelectContent>
        {o.servicios.map((s) => <SelectItem key={s.id} value={s.id}>{s.codigo} · {s.nombre}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}

function MenuUsuario({ claro = false, extra = [] }: { claro?: boolean; extra?: ItemNav[] }) {
  const o = useOrganizacion()
  const nombre = o.usuario?.nombre || o.usuario?.correo || ''
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className={cn('h-11 gap-2 px-2', claro && 'w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent hover:text-white')}>
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-coral-500 text-sm font-bold text-coral-tinta" aria-hidden="true">
            {nombre.slice(0, 1).toUpperCase()}
          </span>
          {claro && <span className="truncate">{nombre}</span>}
          <span className="sr-only">{nombre}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="truncate">{o.usuario?.correo}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {extra.map((i) => (
          <DropdownMenuItem key={i.a} asChild><Link to={i.a}><i.icono /> {i.texto}</Link></DropdownMenuItem>
        ))}
        {extra.length > 0 && <DropdownMenuSeparator />}
        <DropdownMenuItem onSelect={() => supabase.auth.signOut()}>
          <LogOut /> {t('nav.salir')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Guardia por permiso: muestra un aviso amable si el perfil no alcanza. */
export function RequierePermiso({ modulo, verbo, children }: { modulo: Modulo; verbo: Verbo; children: ReactNode }) {
  const o = useOrganizacion()
  if (!o.puede(modulo, verbo)) return <EstadoVacio texto={t('sin_acceso.titulo')} detalle={t('sin_acceso.texto')} />
  return children
}
