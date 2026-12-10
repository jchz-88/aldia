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

**Etapa 4 · Motor de acciones** (ver `docs/PLAN.md` §13, §5.6, §7.2, §8 pantallas 10 a 15, §9 y **§17.1 y §17.2**, incorporaciones del 10/12/2026). Etapa 3 cerrada y aprobada por JC el 09/12/2026 (bitácora `docs/bitacora/etapa-3.md`). Al cerrar cada etapa, actualizá esta sección.

## Lo que ya existe (Etapa 1)

- Núcleo con RLS: organizaciones, usuarios, membresías, servicios, equipos, asignaciones, matriz de permisos, invitaciones, normas (ISO 9001:2026 e ISO/IEC 20000-1:2018), catálogos, parámetros, feriados, avisos, adjuntos, `historial` y `config_cambios`. Reglas de permisos en `docs/kit/README.md` §2.1.
- Funciones de negocio en el esquema `app`, expuesto en la API: desde el frontend, `supabase.schema('app').rpc(...)` (`rpc` en `src/lib/supabase.ts`).
- Pantallas: ingreso con invitación, Inicio, Servicios, Usuarios y Configuración. Permisos en el cliente: `useOrganizacion().puede(modulo, verbo, servicio)`.
- Pruebas: `npm run db:test` (pgTAP), `npm test` (Vitest), `npm run db:reset` + `npm run test:e2e` (Playwright). Semilla de desarrollo ficticia en `supabase/seed/00_dev.sql`.
## Lo que ya existe (Etapa 2)

- Nivel 1 con RLS: `documentos_contractuales` (archivos en `adjuntos`, módulo `nivel1`), `obligaciones`, `ans`, `requisitos_dotacion`, `aprobaciones` e `indicadores` (adelantada por D-012; se ve con `nivel2`, todavía sin edición).
- Reglas de edición (D-013, D-014) en `app.proteger_definicion`: Borrador editable, revisión bloqueada, lo aprobado en N1 queda con `congelado = true` y los cambios entran por adenda (con vigencia desde). Espejo en el cliente: `src/features/definicion/reglas.ts`.
- `app.servicio_transicion(servicio, accion, comentario)`: `enviar_revision`, `aprobar_n1` (congela y genera indicadores con `app.generar_indicador`) y `observar_n1`. N2, N3, suspender y finalizar se suman en la Etapa 3.
- Pantalla `/s/:id/definicion` y entrada «Definición» en el menú. Semilla con Administración y un pliego ficticio de Logística del Sur en Borrador.

## Lo que ya existe (Etapa 3)

- Nivel 2 con RLS: `turnos`, `puestos`, `competencias` (escala 1 a 4, D-020) y `puesto_competencias` (de la organización; las gestiona quien tiene G en `nivel2`, D-021), `catalogo_servicios`, `plan_transicion` (`app.tarea_transicion`) y edición de `indicadores`. `requisitos_dotacion` se mapea a puesto y turno aunque esté congelado (D-019). Candado: `app.proteger_nivel2` y `app.motivo_nivel2_bloqueado`.
- Nivel 3 con RLS: `miembros` (siempre con cuenta, D-018), `certificaciones_persona` (archivo en `adjuntos` con las reglas de la persona, `app.adjunto_permitido`), `eval_competencias` (solo agregar), vistas `v_certificaciones` y `v_dotacion` (el TL ve todo el servicio, D-022). «Lo propio» (agente, cliente): `app.perfiles_lo_propio`; en el cliente, `useOrganizacion().veTodo(modulo, servicio)`.
- `app.servicio_transicion` completo: N2 con checklist duro y observación (D-015, `app.checklist_n2`), N3 automática con dotación mínima `dotacion_minima_pct` (D-016, `app.checklist_n3`), suspender, reanudar y finalizar (Dirección).
- Revisión diaria con `pg_cron` (D-017): job `aldia-revision-diaria` → `app.revision_diaria()` avisa certificaciones por vencer o vencidas y dotación faltante en la campanita.
- Pantallas `/s/:id/construccion`, `/s/:id/equipo` y `/s/:id/persona/:uid`; componentes compartidos en `src/components/aldia/` (`Ficha`, `Niveles`, `Formulario`, `DialogoTransicion`). Menú con Construcción y Equipo; en celular, hasta cinco entradas abajo.
- Semilla: Soporte Clínica Norte Listo para operar con equipo, faltante y certificación vencida (`pm.clinica@`, `tl@`, `rrhh@austral.test`).

- La configuración del proyecto de demo se cambia desde el panel de Supabase, nunca con `supabase config push` (D-011). Las migraciones van a la demo con `supabase db push --remote`, con OK de JC.
