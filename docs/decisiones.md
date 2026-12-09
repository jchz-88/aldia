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
