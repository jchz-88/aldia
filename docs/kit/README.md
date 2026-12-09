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

### 2.1 Permisos (Etapa 1)

- `app.puede(org, servicio, modulo, verbo)`: busca asignaciones vigentes del usuario (activas, dentro de `desde`/`hasta`, con membresía activa) y la matriz `perfil_permisos` de su organización.
- Verbos: cualquier verbo permite **V**; **C** incluye G y R; **G** incluye R; **A** solo se alcanza con A (separación de funciones).
- `servicio` nulo = dato de toda la organización: para **V** alcanza cualquier asignación en la organización; para otro verbo hace falta una asignación de toda la organización.
- El alcance por equipo no lo resuelve `app.puede`: las políticas de datos por equipo usan `app.equipos_visibles(servicio)`.
- Perfiles y módulos son listas cerradas en `app.perfiles()` y `app.modulos()` (D-009). Sumar uno = migración que reemplaza la función.
- Delegación en cascada en `app.asignar` según `app.capa_perfil`; agente, cliente, auditor y administración no asignan.
- Altas y bajas de membresías y asignaciones, y escrituras en `historial`, `config_cambios` y `contadores`, **solo por funciones**: no tienen política de escritura.
- Las funciones nuevas del esquema `app` nacen ejecutables por `public`: cada migración hace `revoke execute ... from public` y otorga a `authenticated` solo las que llama la app.
- Invitaciones: en la base solo el hash del token (`app.hash_token`). El enlace es `/ingresar?invitacion=<token>`: la pantalla llama a `app.ver_invitacion` (anon); la persona ingresa o se registra con ese correo y la app llama a `app.aceptar_invitacion`.
- Catálogos globales (normas, requisitos) se cargan por migración, no por seed, porque demo y producción los necesitan.
- Plantillas por organización (`perfil_permisos`, `catalogos`, `plantillas_aviso`): filas con `organizacion_id` nulo que `app.crear_organizacion` copia. Una migración que agregue filas a la plantilla también las copia a las organizaciones existentes.
- Avisos: siempre con `app.notificar(usuario, org, tipo, datos, destino, ref_id)` y una plantilla del tipo; nunca `insert` directo en `notificaciones`.
- Adjuntos: primero la fila en `adjuntos` con la ruta `<org>/<entidad>/<ref_id>/<archivo>`, después la subida al bucket `adjuntos`.
- Una función de transición marca `set_config('app.en_transicion', 'on', true)` antes de cambiar `estado`; el trigger `app.proteger_estado(<estado_inicial>)` rechaza cualquier otro cambio de estado.

## 3. Frontend

- TypeScript estricto. Alias `@/` → `src/`.
- Datos con TanStack Query; claves `[modulo, entidad, ...filtros]`. Nada de `fetch` suelto a Supabase fuera de hooks de `features/`.
- Formularios con React Hook Form + Zod; el esquema Zod se exporta para reusarlo en Edge Functions.
- Textos siempre por `t('ruta')` desde `es-AR.json`. Voseo, frases cortas, estados vacíos amables.
- Accesibilidad: contraste AA, foco visible, áreas táctiles de 44 px en celular.

## 4. Secretos y entornos

- `.env.local` (ignorado por Git) con `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. Plantilla en `.env.example`.
- La service role key nunca va al frontend ni al repositorio: solo en secretos de Supabase (Edge Functions) o de GitHub Actions.
- Cloudflare (Workers con assets estáticos): variables `VITE_*` de demo como **variables de build** del proyecto `aldia`.

## 5. Git

- `main` siempre desplegable. Una rama por etapa (`etapa/1-nucleo`) y pull request al cerrar.
- Mensajes de commit en español, en imperativo: «Agrega tabla de servicios con RLS».
- CI (`.github/workflows/ci.yml`): lint, Vitest, build, pgTAP y Playwright en cada push.

## 5.1 Pruebas

- **pgTAP** (`supabase/tests/`, `npm run db:test`): RLS, aislamiento entre organizaciones y funciones SQL.
- **Vitest** (`src/**/*.test.ts`, `npm test`): lógica del cliente (permisos, textos).
- **Playwright** (`tests/e2e/*.e2e.ts`, `npm run test:e2e`): circuito principal de cada etapa contra Supabase local con la semilla de desarrollo (`npm run db:reset` antes). Proyectos `escritorio` y `celular`. Las pruebas que crean cuentas usan correos únicos para poder repetirse. Supabase local limita los ingresos a 30 cada 5 minutos: si se corre muchas veces seguidas, esperar o reiniciar.

## 6. Sistema visual

Identidad «Pulso»: ver [sistema-visual.md](sistema-visual.md).
