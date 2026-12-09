import { cn } from '@/lib/utils'

type Props = { className?: string; tamano?: number; claro?: boolean }

/** Isotipo «Pulso»: línea de pulso que termina en tilde. `claro` lo adapta a fondos oscuros. */
export function Isotipo({ tamano = 32, claro = false, className }: Props) {
  return (
    <svg width={tamano} height={tamano} viewBox="0 0 48 48" aria-hidden="true" className={className}>
      <rect x="2" y="2" width="44" height="44" rx="13" fill={claro ? 'rgba(255,255,255,.14)' : '#0d4a57'} />
      <path d="M8 26h8l4-9 6 17 5-11h3l4 4 6-8" fill="none" stroke="#ff7a45" strokeWidth="4"
        strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** Logotipo completo: isotipo + «AlDía» (Al en 800, Día en 600). */
export function Logo({ tamano = 32, claro = false, className }: Props) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)} role="img" aria-label="AlDía">
      <Isotipo tamano={tamano} claro={claro} />
      <span className={cn('tracking-tight', claro ? 'text-white' : 'text-petroleo-700')}
        style={{ fontSize: tamano * 0.72, lineHeight: 1 }}>
        <span className="font-extrabold">Al</span><span className="font-semibold">Día</span>
      </span>
    </span>
  )
}
