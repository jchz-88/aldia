# Bitácora · Etapa 4 · Motor de acciones

Alcance: `docs/PLAN.md` §5.6 (motor de acciones y eventos), §7.2, §7.3 (evento y tarea), §8 (pantallas 10 a 15), §9 y §17.1–17.2.
Prueba de cierre: un evento recorre todo el circuito, incluida una reapertura, y cierra con PDF e historial completo.

## 10/12/2026

- Docs del 10/12 (§17, D-023 a D-029) commiteados en `main` (`737f5fb`). Rama `etapa/4-acciones` creada desde `main`.
- Decisiones planteadas a JC y elegidas (opciones recomendadas): correo con Resend y modo prueba (D-030), PDF en Edge Function al cerrar (D-031), verifica Calidad y nunca el responsable (D-032), gravedad en cuatro niveles con acción obligatoria en Alta y Crítica (D-033).
- Orden de construcción:
  1. Migración del motor: `eventos`, `acciones`, `tareas`, `app.evento_transicion`, `app.accion_transicion`, `app.tarea_accion_actualizar`; RLS, aislamiento y pgTAP.
  2. Migración de pendientes y avisos: `app.mis_pendientes()`, enlaces directos (`app.resolver_enlace`), `pantalla_inicio` por perfil, job `vencimientos` (absorbe `app.revision_diaria()`), modo prueba y cola de correo.
  3. Edge Functions `enviar-avisos` (Resend) y `generar-pdf` (pdf-lib).
  4. Pantallas 10 a 15 con mapa de etapas y «Qué sigue», bandejas con marcas y «Copiar a Excel», configuración dividida.
  5. Semilla, Vitest y Playwright de la prueba de cierre.
- **Bloqueo de entorno:** Docker Desktop no arranca porque Windows informa que el Subsistema de Windows para Linux (WSL) no está instalado (`wsl --status`). Sin Docker no hay Supabase local: las migraciones, pgTAP, los tipos generados y Playwright quedan sin correr hasta que JC reinstale WSL. Lo que sigue está escrito y sin probar contra la base.
- Migración `20261210233733_motor_acciones` (escrita, sin aplicar):
  - Tablas `eventos` (`EVT-0001`), `acciones` (`ACC-0001`) y `tareas`, con RLS. «Lo propio» (agente, cliente): `app.ve_acciones` y `app.ve_accion` (eventos que reportó, acciones de las que es responsable o tiene tareas).
  - `app.evento_transicion(evento, accion, datos)`: clasificar (gravedad en claves fijas; alta y crítica fijan `requiere_accion`, D-033), crear_accion (crea la acción con origen evento, avisa al responsable), cerrar_sin_accion y descartar (motivo obligatorio). Avisa a quien lo reportó cuando se resuelve.
  - `app.accion_transicion(accion, paso, datos)`: iniciar_analisis, pasar_a_ejecucion (`app.checklist_accion`: método, causa raíz, tareas de la ronda con responsable y fecha, fecha del plan, cómo y cuándo se verifica), pasar_a_verificacion (todas las tareas hechas; avisa a Calidad), verificar (A en acciones y nunca responsable de la acción ni de una tarea, D-032; eficaz = cerrada; no eficaz = en análisis con ronda + 1 y aviso al Dueño del SGC si pasa `max_rondas_accion`, parámetro de la Etapa 1) y cancelar (motivo). El evento de origen registra el cierre, la cancelación o la reapertura de su acción.
  - `app.tarea_accion_actualizar(tarea, estado, avance, comentario)`: la mueve su responsable, el de la acción o quien gestiona, con la acción en ejecución; hecha = 100 %. Cada tarea guarda la `ronda` en la que se planificó: una reapertura exige al menos una tarea nueva.
  - `app.proteger_accion` limita qué se edita en cada estado (análisis completo en abierta y en análisis; fechas y verificación también en ejecución; nada desde verificación). Vistas `v_acciones` (vencida, próximo vencimiento, avance del plan) y `v_tareas` (vencida).
  - Catálogos `tipo_evento` y `clasificacion_evento`, y diez plantillas de aviso del motor.
  - Calidad suma R en acciones (además de A) para poder registrar eventos, que en la Etapa 5 nacen de sus auditorías de interacción. JC lo aprobó el 12/12/2026 (D-034).
- Migración `20261210235900_pendientes_avisos` (escrita, sin aplicar): `app.mis_pendientes()` (tareas, acciones a cargo, verificaciones, eventos por clasificar, plan de transición, compuertas y certificaciones propias), `app.resolver_enlace(entidad, id)` para `/r/<entidad>/<id>`, `app.pantalla_inicio()` con parámetros `pantalla_inicio_<perfil>` (D-025), job diario `aldia-vencimientos` → `app.vencimientos()` (reemplaza a `aldia-revision-diaria` y suma tareas, acciones y verificaciones vencidas), cola de correo (`correo_estado` en `notificaciones`, `app.tomar_correos`, `app.marcar_correo`, job `aldia-correos` que llama a la Edge Function si la URL y el secreto están en Vault), parámetro `correo_prueba` (modo prueba) y `app.registrar_pdf_accion` (solo service_role).
- Edge Functions: `enviar-avisos` (Resend; sin clave queda «simulado»; modo prueba con línea del destinatario real; `verify_jwt` apagado y protegida con `x-aldia-secreto`) y `generar-pdf` (pdf-lib; valida con el token de la persona, arma el PDF desde la base, lo sube a `adjuntos` y deja el SHA-256 en `historial`). Variables locales en `supabase/functions/.env` (ignorado; plantilla `.env.example`).
- Frontend (escrito; falta regenerar tipos y probar): `src/features/acciones/` con Mis pendientes agrupado (Vencidos · Esta semana · Próximos, acción concreta por fila), Calendario, enlaces directos, alta rápida de evento, bandeja de eventos con panel de detalle, bandeja de acciones con KPI y ficha con mapa de etapas, «Qué sigue», análisis guiado (5 porqués, Ishikawa, libre), plan, verificación, PDF e historial. Componentes nuevos `MapaEtapas` y `Bandeja` (marcas de vencimiento, fila clickeable, «Copiar a Excel»). Menú: Mis pendientes, Calendario, Eventos, Acciones y Estructura del SGC; en celular, las cinco primeras entradas visibles. Inicio redirige a la pantalla del perfil una vez por sesión y muestra los próximos pendientes. Configuración dividida en `/org/configuracion` (técnica) y `/org/sgc` (catálogos, reglas y plazos, feriados), con parámetros de texto.
- Vitest: `acciones/reglas.test.ts` (11 casos). **42 Vitest en verde.**

### Con Docker andando (10/12/2026, noche)

- JC reinstaló WSL y Docker Desktop. Las dos migraciones aplicaron limpias en local; tipos regenerados y `tsc -b` en verde (los alta de evento y acción se tipan sin `sinError` porque TanStack infería `null`).
- **Errores resueltos en el entorno local:**
  - En Windows el colector de logs (`vector`) no llega al socket de Docker (`tcp://...:2375`), se reinicia sin parar y deja afuera al runtime de Edge Functions: `analytics.enabled = false` en `supabase/config.jsonc` (solo local; la demo se configura desde el panel, D-011).
  - `supabase functions serve` (y `supabase start` con el runtime) se cuelga en «Setting up Edge Functions runtime…»: Docker no monta carpetas de Windows (`docker run -v C:/...` no vuelve). **Pendiente de JC:** revisar en Docker Desktop → Settings → Resources → File sharing / WSL integration. Mientras tanto, las funciones se probaron con la imagen del runtime copiando el código al contenedor (`docker create` + `docker cp`), con el alias de red que espera Kong (`supabase_edge_runtime_aldia:8081`).
- **Fallas encontradas al probar y corregidas:**
  - `historial` del módulo `acciones` lo veía cualquiera con V: el agente leía comentarios de acciones ajenas. Ahora `app.ve_historial` lo ata a la visibilidad del evento, la acción o la tarea.
  - Los PDF (adjuntos del módulo `acciones`) seguían la misma regla: `app.adjunto_permitido` suma la rama de acciones.
  - El agente veía «Actúa: —»: no lee la tabla de personas. `v_acciones` y `v_tareas` traen `responsable_nombre` (y `verificador_nombre`).
  - El TL solo se veía a sí mismo para asignar tareas: `app.personas_servicio(servicio)` devuelve nombre de quienes tienen asignación en el servicio, para quien gestiona acciones o es responsable de una.
  - PDF: el encabezado pisaba el título, la línea de cada sección cruzaba la primera fila, las flechas «→» se perdían (WinAnsi) y tipo y origen salían como claves. Corregido.
  - Semilla con tipos de evento que no estaban en el catálogo y un Ishikawa con una clave distinta a la de la app. Corregido.
  - Pantalla: «Tenés 1 cosas», Mis pendientes abría en un grupo vacío, barra de scroll vertical en las pestañas de la ficha, botones de tarea apretados en celular. Corregido.
- **Correo probado:** la función simula sin `RESEND_API_KEY` (32 avisos de la semilla «simulados»), rechaza sin el secreto (401), el cron la llama con `pg_net` desde Vault y el modo prueba redirige a `correo_prueba`.
- **PDF probado:** Calidad cierra desde la ficha y el PDF se genera solo; el hash del archivo descargado coincide con el de `historial`.
- Semilla: `calidad@austral.test` (Carmen Calidad); en Clínica Norte un evento por clasificar, uno cerrado sin acción, ACC-0001 en ejecución con una tarea vencida de la agente, ACC-0002 en verificación y ACC-0003 abierta; secretos de Vault para el correo local.
- Revisión en el navegador: agente en celular (Mis pendientes, ficha, alta rápida de evento), TL y Calidad en escritorio (verificación con PDF).
- Pruebas: **pgTAP 302** (nuevo `090_motor_acciones`, 59 casos, con el circuito completo y la reapertura; `010_aislamiento` suma eventos, acciones, tareas y pendientes), **Vitest 42**, **Playwright 27** (nuevo `acciones.e2e.ts`, la prueba de cierre en 8 pasos). `ingresar` de las pruebas acepta Inicio o Mis pendientes según el perfil.

## Cierre

**Prueba de cierre aprobada por JC el 12/12/2026**, en local con la semilla de desarrollo: la agente registra un evento; el PM lo clasifica Alta (sin opción de cerrar sin acción) y crea la acción para el TL; el TL hace el análisis con 5 porqués, arma el plan con una tarea de la agente y lo pasa a ejecución; la agente marca la tarea hecha; Calidad la declara no eficaz y la acción vuelve a análisis en la ronda 2; con una tarea nueva cumplida, Calidad la declara eficaz, la acción se cierra, el PDF se genera solo y el historial muestra las dos rondas.

Definición de terminado: migraciones aplicadas en local; RLS en todas las tablas y aislamiento en verde (pgTAP 302); Vitest 42 y Playwright 27 en verde; pantallas probadas en escritorio y celular con agente, TL y Calidad; textos en `es-AR.json`; decisiones D-030 a D-034; bitácora y `CLAUDE.md` actualizados.

**Demo:** sin subir. Falta, con OK de JC: `supabase db push --remote` de las dos migraciones, desplegar `enviar-avisos` (`--no-verify-jwt`) y `generar-pdf`, y cargar desde el panel `RESEND_API_KEY`, el secreto de avisos y los dos secretos de Vault (`aldia_url_funciones`, `aldia_secreto_avisos`).

Pendientes que pasan a etapas siguientes:
- Entorno local: arreglar el montaje de carpetas de Windows en Docker Desktop para que `supabase functions serve` funcione (hoy las funciones se prueban con `docker cp`).
- Etapa 5: eventos que nacen de las auditorías de interacción (Calidad ya tiene R, D-034) y acciones que abre una medición fuera de meta.
- Lint: avisos de `react-hooks` en `FichaAccion.tsx` (estado inicial en efectos) y `only-export-components` en `Bandeja.tsx` y `Acciones.tsx`; no rompen, conviene limpiarlos.
