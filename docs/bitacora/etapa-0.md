# Bitácora · Etapa 0 · Entorno

## 09/12/2026

- Versiones en la PC de JC: Node 26.15 (LTS), npm 11.21, Git 2.55, Docker 29.10. Docker Desktop no estaba corriendo al verificar.
- Repositorio Git inicializado en `main` sobre `C:\Users\User1\Documents\PortalMDA` (el repositorio en GitHub se llama `aldia`).
- Proyecto Vite 8 + React 19 + TypeScript 7 con la plantilla oficial; React Router, TanStack Query, supabase-js, React Hook Form, Zod, vite-plugin-pwa, Vitest.
- Tailwind v4 y shadcn/ui (preset Nova, Radix). Tokens de color provisorios hasta elegir identidad.
- Supabase CLI 3.5 (`supabase init`): `config.jsonc` con `project_id = aldia`, `site_url` en el puerto de Vite y semillas en `supabase/seed/*.sql`.
- Prueba pgTAP `000_rls_en_todas`: falla si alguna tabla de `public` o `app` no tiene RLS.
- CI en GitHub Actions: lint, Vitest, build y pgTAP.
- Pantalla `/ingresar` provisoria (deshabilitada hasta la Etapa 1) y `_redirects` para que las rutas del SPA funcionen en Cloudflare Pages.
- **Aviso conocido:** `npm audit` marca 4 vulnerabilidades moderadas en `minimatch` vía `workbox-build` (dependencia de build de vite-plugin-pwa). No llegan al navegador. No se fuerza el downgrade a vite-plugin-pwa 1.x; revisar cuando salga un parche.
- Propuestas de identidad visual (A Almanaque, B Pulso, C Sello) en `docs/kit/identidad/propuestas.html`, publicadas como artifact privado para que JC elija (DP-01).
- Repositorio subido a GitHub (`jchz-88/aldia`, privado).
- Supabase local levantado con Docker; pgTAP `000_rls_en_todas` en verde. `.env.local` generado con la URL y la clave pública locales.
- Proyecto `aldia-demo` recreado en São Paulo (ref `jaaqkrkpvkxfnbxyercd`). Ver D-005.
- **Error de despliegue resuelto:** Cloudflare creó un Worker (no Pages) y `wrangler deploy` falló con «Infinite loop detected» en `public/_redirects` (`/* /index.html 200`). Se borró `_redirects` y se agregó `wrangler.jsonc` con `assets.not_found_handling = "single-page-application"`, que resuelve las rutas del SPA. Se agregó `.node-version` (26) porque el build usaba Node 24. Wrangler queda como dependencia de desarrollo para no instalarlo en cada deploy.
- JC eligió la identidad **Pulso** (D-006). Tokens en `src/index.css`, logotipo en `src/components/aldia/Logo.tsx`, guía en `docs/kit/sistema-visual.md`. Se reemplazó Geist por Figtree. Pantalla `/ingresar` rediseñada con la identidad.
- Demo desplegada en `https://aldia.tablero-nova.workers.dev`: rutas internas redirigen a `/ingresar`, favicon y manifiesto del PWA cargan. Falta confirmar que las variables `VITE_*` de demo estén cargadas como variables de build en Cloudflare (se necesitan desde la Etapa 1).

## Cierre

**Prueba de cierre aprobada por JC el 09/12/2026:** `main` desplegado en la URL de demo con pantalla de ingreso; identidad «Pulso» elegida.

Pendientes que pasan a etapas siguientes:
- Dominio propio y `demo.<dominio>` (DP-02). Opcional: cambiar el subdominio de la cuenta de Cloudflare.
- Vulnerabilidades moderadas de `workbox-build` (solo build): revisar cuando haya parche.
- Íconos PNG del PWA para instalar en celular (Etapa 8).
- Prueba de aislamiento entre organizaciones: arranca en la Etapa 1 con las primeras tablas.
