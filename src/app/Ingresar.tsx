import { Logo } from '@/components/aldia/Logo'
import { Button } from '@/components/ui/button'
import { t } from '@/i18n'

export function Ingresar() {
  return (
    <main className="grid min-h-dvh md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="hidden flex-col justify-between bg-sidebar p-10 text-sidebar-foreground md:flex">
        <Logo claro tamano={36} />
        <p className="max-w-sm text-3xl leading-tight font-bold tracking-tight text-white">{t('app.lema')}</p>
        <p className="text-sm opacity-70">{t('ingresar.pie')}</p>
      </aside>
      <section className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <Logo className="md:hidden" tamano={32} />
          <h1 className="mt-8 text-2xl font-bold tracking-tight md:mt-0">{t('ingresar.titulo')}</h1>
          <form className="mt-6 space-y-4" onSubmit={(e) => e.preventDefault()}>
            <label className="block text-sm font-medium" htmlFor="correo">{t('ingresar.correo')}</label>
            <input id="correo" type="email" autoComplete="email" disabled
              className="-mt-2 h-11 w-full rounded-lg border border-input bg-card px-3 text-base" />
            <label className="block text-sm font-medium" htmlFor="contrasena">{t('ingresar.contrasena')}</label>
            <input id="contrasena" type="password" autoComplete="current-password" disabled
              className="-mt-2 h-11 w-full rounded-lg border border-input bg-card px-3 text-base" />
            <Button type="submit" disabled className="h-11 w-full text-base font-semibold">
              {t('ingresar.boton')}
            </Button>
          </form>
          <p className="mt-6 rounded-lg bg-secondary p-3 text-sm text-secondary-foreground">
            {t('ingresar.proximamente')}
          </p>
        </div>
      </section>
    </main>
  )
}
