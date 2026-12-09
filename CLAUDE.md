# AlDía · Contexto para Claude Code

AlDía es un SaaS (web + PWA) para que proveedores de mesa de ayuda gobiernen cada servicio que prestan: definición desde el pliego, construcción, administración, herramientas de gestión de calidad, documentación e informes, con el SGC (ISO 9001:2026 y otras normas) transversal. Multi-organización, multi-servicio y multi-norma desde el día uno.

## Roles

- **JC:** producto, PM, QA y UX. Aprueba cada prueba de cierre. Hablale en español rioplatense, conciso.
- **Claude Code:** construye (migraciones, funciones, pantallas, pruebas) y documenta.

## Fuente de verdad

1. `docs/PLAN.md` — alcance, modelo de datos, perfiles, circuitos, pantallas y etapas. Leé la sección de tu etapa antes de empezar.
2. `docs/kit/` — convenciones técnicas, patrones y sistema visual (se escribe en la Etapa 0). En lo técnico manda el kit; en alcance, el plan.
3. `docs/decisiones.md` — decisiones que afectan a varias etapas.
4. `docs/bitacora/<etapa>.md` — cambios y errores resueltos de cada etapa.

## Stack

TypeScript en todo. React + Vite + Tailwind + shadcn/ui · TanStack Query · React Hook Form + Zod · Supabase (PostgreSQL con RLS, Auth, Storage, Edge Functions en Deno, pg_cron) · Cloudflare Pages · Vitest, pgTAP, Playwright.

## Reglas que no se negocian

- **RLS en todas las tablas.** Nada de negocio queda accesible solo por la app. Prueba de aislamiento entre organizaciones en verde en cada push.
- **Transiciones de estado por funciones SQL** que validan permiso y estado y escriben `historial` en la misma transacción. `historial` es de solo agregar.
- **Nada se borra:** baja lógica con `activo = false`.
- **Migraciones versionadas** en `supabase/migrations/`. Nunca se toca a mano la base de demo ni la de producción.
- **Secretos fuera del repositorio:** `.env.local` (en `.gitignore`) y variables de Cloudflare/Supabase. Nunca la service role key en el frontend.
- **Sin material de YPF ni de clientes de Novatium:** ni datos, ni nombres, ni marcas, ni exportaciones reales. Datos de demo siempre ficticios.
- **Textos de normas:** solo número de cláusula, título y un resumen propio; el texto de la norma no se copia.
- Nombres de tablas y columnas en español, `snake_case`, sin tildes. Textos de la interfaz en `src/i18n/es-AR.json`, con voseo y tono cercano.
- Antes de una decisión grande, opciones A/B/C para JC.

## Entorno de JC

Windows, carpeta del repositorio `C:\Users\User1\Documents\PortalMDA`. Node.js, Git y Docker Desktop instalados. Cuentas: GitHub `jchz-88`, Supabase (con login de GitHub), Cloudflare. Todo con correo personal.

## Entorno técnico (desde la Etapa 0)

- GitHub: `jchz-88/aldia` (privado), rama `main` siempre desplegable; una rama por etapa (`etapa/1-nucleo`) con pull request al cerrar.
- Supabase local: `npm run db:start` (Docker). Demo: proyecto `aldia-demo`, ref `jaaqkrkpvkxfnbxyercd`, región São Paulo, ya vinculado con `supabase link`.
- Demo web: Cloudflare Workers con assets estáticos (`wrangler.jsonc`), despliegue automático desde `main` → `https://aldia.tablero-nova.workers.dev` (el subdominio de la cuenta puede cambiar; luego `demo.<dominio>`).
- Identidad visual «Pulso» (petróleo + coral, Figtree): `docs/kit/sistema-visual.md`.

## Etapa actual

**Etapa 1 · Núcleo y seguridad** (ver `docs/PLAN.md` §13 y §5.1–5.2). Etapa 0 cerrada y aprobada por JC el 09/12/2026. Al cerrar cada etapa, actualizá esta sección.
