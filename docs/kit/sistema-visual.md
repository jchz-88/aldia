# Sistema visual · Identidad «Pulso»

Elegida por JC el 09/12/2026 (DP-01). Propuestas originales: `docs/kit/identidad/propuestas.html`.

**Concepto:** el servicio como algo vivo. Una línea de pulso que termina en tilde: el servicio tiene pulso y está al día.

## Paleta

| Token Tailwind | Hex | Uso |
|---|---|---|
| `petroleo-700` | `#0d4a57` | Barra lateral, marca, títulos de marca |
| `petroleo-500` | `#17677a` | Ítem activo de la barra lateral, foco (`ring`) |
| `petroleo-50` | `#e6f2f3` | «Bruma»: fondos suaves, `secondary`, `accent` |
| `coral-500` | `#ff7a45` | Acción principal (`primary`), siempre con texto `coral-tinta` |
| `coral-tinta` | `#2a0f02` | Texto sobre coral |
| `background` | `#f4f5f7` | Fondo de la app |
| `card` | `#ffffff` | Tarjetas |

**Reglas**
- El coral **no lleva texto blanco** ni se usa para texto chico sobre blanco: no llega a AA. Va como superficie (botón) con texto oscuro.
- Un solo botón coral por pantalla: la acción principal. El resto, `secondary` u `outline`.
- La marca nunca usa los colores de estado.

## Colores de estado (chips)

| Estado | Texto | Fondo | Ejemplos |
|---|---|---|---|
| `ok` | `#11683a` | `#dcf5e5` | Cerrada, Cumple, Aprobada |
| `advertencia` | `#8a5a00` | `#fdf0d2` | En verificación, Por vencer |
| `error` | `#a4231c` | `#fde2e1` | Vencida, No cumple, Fallida |
| `info` | `#1d4fb8` | `#dfeafe` | En ejecución, En curso |
| `revision` | `#5b33b6` | `#ece6fd` | En revisión, Clasificado |

Uso: `bg-ok-fondo text-ok`, etc. El componente `ChipEstado` (Etapa 1) mapea cada estado del plan (§7) a uno de estos cinco.

## Tipografía

**Figtree** (variable, autoalojada con `@fontsource-variable/figtree`). Títulos 800, texto 400, etiquetas 600. Cuerpo 16 px; nada por debajo de 13 px.

## Logotipo

- Componentes: `Isotipo` y `Logo` en `src/components/aldia/Logo.tsx`. `claro` para fondos oscuros.
- «Al» en 800 y «Día» en 600, color `petroleo-700` (blanco sobre oscuro).
- Ícono de la PWA y favicon: `public/favicon.svg`. Los PNG para instalar en celular se generan en la Etapa 8.

## Forma

Radio base 12 px (`--radius: 0.75rem`). Tarjetas blancas sin borde fuerte, sombra mínima. Áreas táctiles de 44 px.
