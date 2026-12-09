# Kit técnico de AlDía

En lo técnico manda este kit; en alcance, `docs/PLAN.md`. Versión inicial (Etapa 0): se amplía en cada etapa.

## 1. Estructura

Ver `PLAN.md` §3.3. Resumen:

- `src/app/` rutas, layout y guardias · `src/features/<modulo>/` pantallas, hooks y esquemas Zod del módulo · `src/components/ui/` shadcn/ui (no se editan a mano salvo tokens) · `src/components/aldia/` componentes propios · `src/lib/` cliente Supabase y utilidades · `src/i18n/es-AR.json` todos los textos.
- `supabase/migrations/` SQL versionado · `supabase/tests/` pgTAP · `supabase/seed/` semillas ficticias · `supabase/functions/` Edge Functions.

## 2. Base de datos

- Nombres en español, `snake_case`, sin tildes. Tablas en plural (`acciones`), columnas en singular.
- Columnas comunes: `id uuid default gen_random_uuid()`, `organizacion_id`, `servicio_id` (si aplica), `codigo`, `estado`, `activo boolean default true`, `creado_por`, `creado_en timestamptz default now()`, `actualizado_en`.
- **RLS en toda tabla nueva**, en la misma migración que la crea. La prueba `000_rls_en_todas` falla si falta.
- Las funciones auxiliares de permisos viven en el esquema `app`, son `security definer`, `stable` y con `set search_path = ''`.
- Transiciones de estado solo por funciones `app.<entidad>_transicion(...)` que validan permiso y estado y escriben `historial` en la misma transacción.
- Nada se borra: `activo = false`. `historial` y las tablas «solo agregar» tienen trigger que impide `update` y `delete`.
- Migraciones: `npx supabase migration new <nombre_en_snake_case>`. Nunca se edita una migración ya aplicada en demo; se agrega otra.
- Toda migración con tablas de negocio suma su caso a la prueba de aislamiento entre organizaciones.

## 3. Frontend

- TypeScript estricto. Alias `@/` → `src/`.
- Datos con TanStack Query; claves `[modulo, entidad, ...filtros]`. Nada de `fetch` suelto a Supabase fuera de hooks de `features/`.
- Formularios con React Hook Form + Zod; el esquema Zod se exporta para reusarlo en Edge Functions.
- Textos siempre por `t('ruta')` desde `es-AR.json`. Voseo, frases cortas, estados vacíos amables.
- Accesibilidad: contraste AA, foco visible, áreas táctiles de 44 px en celular.

## 4. Secretos y entornos

- `.env.local` (ignorado por Git) con `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. Plantilla en `.env.example`.
- La service role key nunca va al frontend ni al repositorio: solo en secretos de Supabase (Edge Functions) o de GitHub Actions.
- Cloudflare Pages: variables `VITE_*` de demo en el panel del proyecto.

## 5. Git

- `main` siempre desplegable. Una rama por etapa (`etapa/1-nucleo`) y pull request al cerrar.
- Mensajes de commit en español, en imperativo: «Agrega tabla de servicios con RLS».
- CI (`.github/workflows/ci.yml`): lint, Vitest, build y pgTAP en cada push.

## 6. Sistema visual

Pendiente de la elección de identidad (DP-01). Al elegirla se documentan aquí los tokens, la tipografía, el logotipo y la paleta de chips de estado.
