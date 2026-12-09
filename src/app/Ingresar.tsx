import { t } from '@/i18n'

export function Ingresar() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <section className="w-full max-w-sm rounded-2xl bg-superficie p-8 shadow-sm">
        <p className="text-2xl font-bold tracking-tight text-marca">{t('app.nombre')}</p>
        <p className="mt-1 text-sm text-texto-suave">{t('app.lema')}</p>
        <h1 className="mt-8 text-lg font-semibold">{t('ingresar.titulo')}</h1>
        <form className="mt-4 space-y-4" onSubmit={(e) => e.preventDefault()}>
          <label className="block text-sm">
            {t('ingresar.correo')}
            <input type="email" autoComplete="email" disabled
              className="mt-1 h-11 w-full rounded-lg border border-slate-300 px-3" />
          </label>
          <label className="block text-sm">
            {t('ingresar.contrasena')}
            <input type="password" autoComplete="current-password" disabled
              className="mt-1 h-11 w-full rounded-lg border border-slate-300 px-3" />
          </label>
          <button type="submit" disabled
            className="h-11 w-full rounded-lg bg-acento font-medium text-white opacity-60">
            {t('ingresar.boton')}
          </button>
        </form>
        <p className="mt-6 text-xs text-texto-suave">{t('ingresar.proximamente')}</p>
      </section>
    </main>
  )
}
