import type { ReactNode } from 'react'
import { Logo } from '@/components/aldia/Logo'
import { t } from '@/i18n'

/** Marco de las pantallas sin sesión: panel de marca a la izquierda y contenido a la derecha. */
export function MarcoIngreso({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="hidden flex-col justify-between bg-sidebar p-10 text-sidebar-foreground md:flex">
        <Logo claro tamano={36} />
        <p className="max-w-sm text-3xl leading-tight font-bold tracking-tight text-white">{t('app.lema')}</p>
        <p className="text-sm opacity-70">{t('ingresar.pie')}</p>
      </aside>
      <section className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <Logo className="mb-8 md:hidden" tamano={32} />
          {children}
        </div>
      </section>
    </main>
  )
}
