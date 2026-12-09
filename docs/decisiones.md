# Registro de decisiones

Decisiones técnicas o de producto que afectan a más de una etapa. Las de alcance también se reflejan en `PLAN.md` §2.

| # | Fecha | Decisión | Motivo |
|---|---|---|---|
| D-001 | 09/12/2026 | Supabase CLI como dependencia de desarrollo (`npx supabase`), no instalación global | Misma versión para JC, Claude Code y CI |
| D-002 | 09/12/2026 | Tailwind v4 con `@tailwindcss/vite` y shadcn/ui estilo `radix-nova` | Versión vigente; Radix como pide el plan |
| D-003 | 09/12/2026 | Linter: oxlint (el que trae la plantilla de Vite) | Rápido y sin configuración extra |
| D-004 | 09/12/2026 | Demo en Cloudflare **Workers con assets estáticos** (`wrangler.jsonc`, modo SPA) conectado a GitHub, despliegue automático desde `main`. Reemplaza a Cloudflare Pages del plan | Cloudflare unificó Workers y Pages y el flujo nuevo crea un Worker; es el camino recomendado y sigue en capa gratuita. Sin claves de Cloudflare en el repositorio |
| D-005 | 09/12/2026 | Proyecto Supabase `aldia-demo` en la región São Paulo (se recreó el creado por defecto en EE. UU.) | Menor latencia desde Argentina y misma región que tendrá producción |
| D-006 | 09/12/2026 | Identidad visual «Pulso»: petróleo + coral, tipografía Figtree (DP-01) | Elegida por JC; no choca con los colores de estado y cansa poco en uso diario |
| D-007 | 09/12/2026 | Las organizaciones las da de alta un **operador de AlDía** (rol de plataforma) con una función SQL, junto con su primer Admin cuenta. El autorregistro va al backlog | Venta B2B; evita control de abuso y onboarding en el MVP |
| D-008 | 09/12/2026 | Invitaciones con **tabla propia** `invitaciones` (correo, perfil, alcance, token, vencimiento). Al registrarse con el enlace, una función SQL crea membresía y asignación. El correo sale desde la Etapa 4; mientras, se copia el enlace | Sin service role en el frontend ni Edge Function en esta etapa; el alcance queda en la base |
| D-009 | 09/12/2026 | `perfil` y `modulo` como `text` con lista cerrada (CHECK), no enum ni tabla catálogo. La matriz por organización vive en `perfil_permisos` | Simple de migrar y legible en las políticas; el MVP no pide perfiles propios |
| D-010 | 09/12/2026 | Ingreso en la Etapa 1: correo y contraseña, recuperar contraseña y enlace mágico. Google y Microsoft pasan a la Etapa 8 | Requieren apps OAuth en consolas externas |
| D-011 | 09/12/2026 | La configuración del proyecto de demo (esquemas expuestos, URL de Auth) se ajusta desde el panel de Supabase, **no** con `supabase config push` | `config.jsonc` describe el entorno local: un push pisaría confirmación de correo, MFA y `site_url` de la demo |
| D-012 | 09/12/2026 | La tabla `indicadores` (columnas de `PLAN.md` §5.4) se crea en la **Etapa 2**: la compuerta N1 los genera desde los `ans` y en la ficha se ven en solo lectura. Su edición (fórmula, umbral, responsable) llega con el Nivel 2 en la Etapa 3 | La prueba de cierre de la Etapa 2 exige que N1 genere los indicadores |
| D-013 | 09/12/2026 | Si Dirección no aprueba N1, la **observa** con comentario obligatorio: queda en `aprobaciones` con resultado «Observada» y el servicio vuelve a `Borrador` para corregir y reenviar | El plan no definía el camino de rechazo; así se conserva la traza de cada ronda |
| D-014 | 09/12/2026 | Aprobada N1, la definición (obligaciones, ANS, dotación) queda en **solo lectura**. Los cambios entran con una **adenda**: documento contractual tipo Adenda que agrega obligaciones con vigencia y, si trae ANS, genera sus indicadores. No reabre compuertas | Conserva la foto de lo que aprobó Dirección y sigue `PLAN.md` §7.1 |
