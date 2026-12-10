# AlDía · Plan de construcción del MVP

**Versión:** 1.0 · 24/11/2026 · **Producto y PM:** JC · **Construcción:** Claude Code
**Estado:** MVP aprobado. Este plan manda en alcance, modelo, circuitos y orden de construcción.
**Documento de origen:** «Plataforma de Gestión de Service Desk + SGC · Análisis y factibilidad» (doc del proyecto) y `PLAN_SGC_Digital_MesaDeAyuda.md` (diseño funcional del SGC, del que se toman módulos, circuitos y reglas de negocio).

AlDía es una plataforma web y móvil (PWA) para que un proveedor de mesa de ayuda gobierne cada servicio que presta, desde el pliego hasta la evidencia ISO. Es multi-organización, multi-servicio y multi-norma desde el primer día.

---

## 0. Cómo usar este documento

1. **Un chat por etapa o módulo** en Claude Code, abierto sobre el repositorio `aldia`. Cada chat empieza leyendo `CLAUDE.md`, este plan (la sección de su etapa) y `docs/kit/`.
2. **Este plan manda en el alcance.** El kit (`docs/kit/`, se escribe en la etapa 0) manda en lo técnico: convenciones, patrones y estilo. Si se contradicen en algo técnico, vale el kit; en alcance o reglas de negocio, vale este plan.
3. **Del plan del SGC se toman las reglas de negocio** (motor único de acciones, historial de solo agregar, semáforo por requisito, circuitos). No se toma nada técnico de Power Apps ni ningún material de YPF.
4. **Cada etapa cierra con una prueba de cierre** (sección 13) que JC aprueba como PM/QA. No se avanza sin aprobarla.
5. **Errores y cambios:** cada chat registra lo que cambia en `docs/bitacora/<etapa>.md` (fecha, qué, por qué). Una decisión que afecta a otras etapas se anota además en `docs/decisiones.md` y, si cambia el alcance, se actualiza este plan.
6. **Forma de trabajo:** español rioplatense, opciones A/B/C antes de una decisión grande, migraciones SQL versionadas, nada se toca a mano en la base de producción.
7. **Incorporaciones posteriores:** la sección 17 suma lo acordado el 10/12/2026 a partir del análisis de los portales en Power Platform. Cada etapa lee también su parte de la sección 17.

---

## 1. Resumen

| Aspecto | Definición |
|---|---|
| Qué es | SaaS para gestionar servicios de mesa de ayuda: definición, construcción, administración, herramientas de gestión, documentación e informes, con el SGC transversal |
| Primer comprador | Proveedores de mesa de ayuda como Novatium (más de 20 clientes, cada uno con su herramienta de tickets) |
| Plataforma | Web responsive + PWA instalable en celular |
| Stack | TypeScript en todo: React + Vite (frontend), Supabase (PostgreSQL, Auth, Storage, Edge Functions, pg_cron), Cloudflare Pages (hosting) |
| Multi | Multi-organización, multi-servicio y multi-norma (ISO 9001:2026 cargada; ISO/IEC 20000-1 como segunda norma de prueba) |
| Niveles | 1 Definición · 2 Construcción · 3 Administración · 4 Herramientas de gestión (completo) · 5 Documentación e informes · Anexo SGC |
| Perfiles | 12 perfiles con alcance por organización, servicio y equipo (sección 6) |
| Etapas | 0 a 8, unas 12 semanas en total (orientativo, sección 13) |
| Costo de infraestructura | 0 USD/mes en desarrollo y demo; 25–35 USD/mes con el primer cliente |
| Pilares | Motor único de acciones · evidencia por construcción · todo parametrizable desde la app · aislamiento entre clientes en la base de datos |

### 1.1 Fuera del MVP

Auditorías internas del SGC completas (programa, checklist, hallazgos), revisión por la dirección, encuestas, proveedores, riesgos y contexto del SGC, integraciones por API con herramientas de tickets, cobro del SaaS, portal del cliente (se muestra como maqueta), módulo de conocimiento con chat (RAG) y edición Microsoft 365. Todo esto queda en `docs/backlog.md`.

---

## 2. Decisiones tomadas

| # | Decisión | Fecha |
|---|---|---|
| DT-01 | Nombre del producto: **AlDía** (falta verificar marca en el INPI y dominio) | 24/11/2026 |
| DT-02 | Primer comprador: proveedores de mesa de ayuda; el cliente contratante, después | 24/11/2026 |
| DT-03 | Nivel 4 completo en el MVP (calidad, desarrollo, comunicación, capacitación, equipo) | 24/11/2026 |
| DT-04 | Multi-norma desde el MVP | 24/11/2026 |
| DT-05 | Desarrollo propio de JC, fuera del horario laboral, sin material de YPF | 24/11/2026 |
| DT-06 | TypeScript en todo el proyecto | 24/11/2026 |
| DT-07 | Construcción con Claude Code en la PC de JC, un chat por etapa o módulo | 24/11/2026 |
| DT-08 | Importación de tickets genérica con mapeo de columnas y plantillas por herramienta | 24/11/2026 |
| DT-09 | Procesos livianos y perfil Dueño de proceso en la Etapa 7 (D-023) | 10/12/2026 |
| DT-10 | Configuración separada en Configuración de la organización y Estructura del SGC (D-024) | 10/12/2026 |
| DT-11 | Pantalla de inicio por perfil y enlaces directos desde avisos y correos, en la Etapa 4 (D-025) | 10/12/2026 |
| DT-12 | Avisos por campanita y correo en el MVP; Teams por webhook al backlog (D-026) | 10/12/2026 |
| DT-13 | Masivos en la Etapa 6; rutinas, licencias y cronograma al backlog; horas extras fuera (D-027) | 10/12/2026 |
| DT-14 | Estadísticas sin exponer a nadie: el agente ve solo los totales de su grupo (D-028) | 10/12/2026 |
| DT-15 | Mejoras de experiencia de uso por etapa (sección 17, D-029) | 10/12/2026 |

---

## 3. Arquitectura

### 3.1 Componentes

| Capa | Herramienta | Uso |
|---|---|---|
| Frontend | React + Vite + TypeScript | SPA con rutas por nivel. PWA con `vite-plugin-pwa` |
| Interfaz | Tailwind CSS + shadcn/ui (Radix) | Componentes accesibles, sistema visual propio de AlDía |
| Datos en el cliente | TanStack Query + `supabase-js` | Caché, reintentos, tiempo real para avisos |
| Formularios y validación | React Hook Form + Zod | Los esquemas Zod se comparten con las Edge Functions |
| Rutas | React Router | Guardias por perfil y permiso |
| Gráficos | Recharts | Tableros e indicadores |
| Base de datos | Supabase PostgreSQL | Tablas, vistas, funciones, RLS, `pg_cron` |
| Autenticación | Supabase Auth | Correo y contraseña, enlace mágico, Google y Microsoft |
| Archivos | Supabase Storage | Buckets privados por organización |
| Lógica de negocio | Funciones SQL (`plpgsql`) y Edge Functions (Deno, TypeScript) | Transiciones de estado, importaciones, PDF, correos |
| Tareas programadas | `pg_cron` + `pg_net` | Vencimientos, tablero, resumen semanal |
| Correo | Proveedor transaccional con capa gratuita (Resend u otro; se decide en la etapa 4) | Avisos y resumen semanal |
| PDF | Edge Function con plantilla HTML → PDF, o generación en el navegador | Evidencias, informes de ANS, certificados |
| Hosting | Cloudflare Pages | Despliegue automático desde GitHub |
| Repositorio | GitHub (privado) | Ramas por etapa, Actions para pruebas |
| Pruebas | Vitest (unidad), pgTAP (RLS y funciones SQL), Playwright (punta a punta) | La prueba de aislamiento entre organizaciones es obligatoria |
| Idioma | Textos en `src/i18n/es-AR.json` | Preparado para sumar pt-BR y es neutro |

### 3.2 Ambientes

| Ambiente | Dónde | Datos |
|---|---|---|
| Local | Supabase CLI con Docker en la PC de JC + `vite dev` | Semilla de desarrollo |
| Demo | Proyecto Supabase Free + Cloudflare Pages (`demo.<dominio>`) | Empresa ficticia del guion |
| Producción | Proyecto Supabase Pro (se crea con el primer cliente) | Datos reales |

El plan Free de Supabase pausa el proyecto tras 7 días sin uso: antes de cada demo, entrar o dejar una tarea que lo mantenga activo.

### 3.3 Estructura del repositorio

```
aldia/
├── CLAUDE.md                  # Contexto para cada chat: qué es, reglas, dónde está cada cosa
├── README.md
├── docs/
│   ├── PLAN.md                # Este plan
│   ├── kit/                   # Convenciones, patrones, sistema visual (etapa 0)
│   ├── decisiones.md          # Registro de decisiones
│   ├── bitacora/              # Un archivo por etapa: cambios y errores resueltos
│   ├── backlog.md
│   └── demo/guion.md          # Guion de la demo (etapa 8)
├── supabase/
│   ├── migrations/            # SQL versionado: tablas, RLS, funciones
│   ├── functions/             # Edge Functions (TypeScript)
│   ├── seed/                  # Semillas: normas, catálogos, empresa demo
│   └── tests/                 # pgTAP
├── src/
│   ├── app/                   # Rutas, layout, guardias
│   ├── components/ui/         # shadcn/ui
│   ├── components/aldia/      # Componentes propios: Sidebar, Hero, Chip de estado, Bandeja, Ficha
│   ├── features/<modulo>/     # Pantallas, hooks y esquemas por módulo
│   ├── lib/                   # Cliente Supabase, permisos, fechas, formatos
│   ├── i18n/
│   └── types/database.ts      # Tipos generados con `supabase gen types`
├── tests/e2e/                 # Playwright
└── .github/workflows/
```

---

## 4. Modelo multi-organización y seguridad

### 4.1 Jerarquía

```
Organización (el proveedor: p. ej. una empresa como Novatium)
 └── Servicio (un contrato con un cliente: «Mesa de ayuda Cliente X 2027»)
      ├── Equipos (turnos o grupos)
      └── Normas aplicables (ISO 9001:2026, ISO/IEC 20000-1…)
```

- Toda tabla de negocio lleva `organizacion_id` y, cuando corresponde, `servicio_id`.
- Las normas y sus requisitos son catálogos globales (sin `organizacion_id`), de solo lectura para los clientes.

### 4.2 Perfiles y alcance

- `asignaciones (usuario_id, perfil, organizacion_id, servicio_id null, equipo_id null, desde, hasta)`: un mismo usuario puede tener varios perfiles en distintos alcances.
- `servicio_id` nulo = alcance de toda la organización. `equipo_id` nulo = todo el servicio.
- Los permisos se definen en `perfil_permisos (perfil, modulo, verbo)` con los verbos **C** configura · **A** aprueba · **G** gestiona · **R** registra · **V** ve. La organización puede ajustarlos desde la app; la plantilla por defecto está en la sección 6.

### 4.3 RLS

- RLS activado en todas las tablas sin excepción. Ninguna tabla queda accesible solo por la app.
- Funciones auxiliares `security definer`, estables y con `search_path` fijo:
  - `app.es_miembro(org uuid)` · `app.puede(org uuid, servicio uuid, modulo text, verbo char)` · `app.servicios_visibles()` · `app.equipos_visibles(servicio uuid)`.
- Política tipo: `using (app.puede(organizacion_id, servicio_id, '<modulo>', 'V'))` para leer, y el verbo que corresponda para escribir.
- Las transiciones de estado no se hacen con `update` directo: pasan por funciones SQL (`app.accion_transicion(...)`) que validan permiso y estado, y escriben el historial en la misma transacción.
- **Prueba obligatoria (pgTAP):** un usuario de la organización A no lee, crea ni modifica nada de la organización B, en ninguna tabla. Corre en cada push.

### 4.4 Evidencia por construcción

- `historial` (solo agregar, con trigger que impide `update` y `delete`): entidad, ref_id, acción, estado anterior, estado nuevo, detalle JSON, usuario, fecha.
- Baja lógica en todo (`activo = false`); nada se borra.
- `evidencias_requisito (entidad, ref_id, requisito_id)`: cualquier registro se vincula a los requisitos de una o varias normas. Así se llena el tablero.

---

## 5. Modelo de datos del MVP

Columnas comunes en las tablas principales: `id uuid`, `organizacion_id`, `servicio_id` (si aplica), `codigo` (visible, `PREFIJO-0042` por organización), `estado`, `responsable_id`, `fecha_limite`, `activo`, `creado_por`, `creado_en`, `actualizado_en`. Nombres de tablas y columnas en español, `snake_case`, sin tildes.

### 5.1 Núcleo (etapa 1)

| Tabla | Para qué | Columnas clave |
|---|---|---|
| `organizaciones` | Clientes de AlDía | nombre, cuit, logo_url, plan, zona_horaria, activo |
| `usuarios` | Perfil de cada persona (1:1 con `auth.users`) | nombre, correo, telefono, avatar_url, activo |
| `membresias` | Usuario ↔ organización | usuario_id, organizacion_id, activo |
| `servicios` | Cada contrato o servicio prestado | nombre, cliente_nombre, cliente_area, estado (sección 7.1), pm_id, fecha_inicio, fecha_fin |
| `equipos` | Turnos o grupos de un servicio | servicio_id, nombre, turno_id, lider_id |
| `asignaciones` | Perfil + alcance | usuario_id, perfil, organizacion_id, servicio_id, equipo_id, desde, hasta |
| `perfil_permisos` | Matriz editable | organizacion_id, perfil, modulo, verbo |
| `catalogos` | Valores editables | organizacion_id, catalogo, valor, orden, color, icono, activo |
| `parametros` | Parámetros | organizacion_id, servicio_id, clave, valor_num, valor_texto |
| `feriados` | Días hábiles | organizacion_id, fecha, nombre |
| `historial` | Trazabilidad (solo agregar) | entidad, ref_id, accion, estado_anterior, estado_nuevo, detalle jsonb, usuario_id, fecha |
| `config_cambios` | Cambios de configuración | tabla, ref_id, campo, valor_anterior, valor_nuevo, usuario_id, fecha |
| `notificaciones` | Campanita y cola de envíos | usuario_id, tipo, texto, destino (ruta), ref_id, leida, canales, enviado_correo |
| `plantillas_aviso` | Textos de avisos | organizacion_id, tipo, asunto, cuerpo (marcadores), canales, dias_antes, activo |
| `adjuntos` | Archivos de cualquier entidad | entidad, ref_id, ruta_storage, nombre, tamano, subido_por |

### 5.2 Normas (etapa 1, semilla)

| Tabla | Para qué | Columnas clave |
|---|---|---|
| `normas` | Catálogo global | codigo (`ISO9001:2026`), nombre, version, activa |
| `requisitos` | Cláusulas | norma_id, clausula, titulo, resumen, evidencia_esperada, orden |
| `servicio_normas` | Normas que aplica un servicio | servicio_id, norma_id |
| `requisito_aplicabilidad` | Exclusiones por servicio | servicio_id, requisito_id, aplica, justificacion |
| `evidencias_requisito` | Vínculo registro ↔ requisito | entidad, ref_id, requisito_id |

### 5.3 Nivel 1 · Definición del servicio (etapa 2)

| Tabla | Para qué | Columnas clave |
|---|---|---|
| `documentos_contractuales` | Pliego, contrato, anexos, adendas | servicio_id, tipo_doc, titulo, numero, fecha, vigencia_desde, vigencia_hasta, ruta_storage, version_g |
| `obligaciones` | Lo que exige el contrato, como datos | servicio_id, documento_id, tipo_obligacion (ANS, Dotación, Certificación, Horario, Canal, Entregable, Penalidad, Otro), descripcion, vigencia_desde, vigencia_hasta, frecuencia, responsable_id |
| `ans` | Definición medible de cada ANS | obligacion_id, nombre, metrica (catálogo: % resueltos en plazo, tiempo de respuesta, satisfacción, abandono…), prioridad, meta, sentido, unidad, ventana (mensual…), regla_penalidad (texto, sin montos calculados) |
| `requisitos_dotacion` | Personas y perfiles exigidos | obligacion_id, puesto_nombre, cantidad, turno, certificacion_exigida |
| `aprobaciones` | Compuertas entre niveles | servicio_id, compuerta (N1, N2, N3), solicitado_por, aprobado_por, fecha, comentario, resultado |

### 5.4 Nivel 2 · Construcción del servicio (etapa 3)

| Tabla | Para qué | Columnas clave |
|---|---|---|
| `turnos` | Horarios | servicio_id, nombre, dias, hora_desde, hora_hasta |
| `puestos` | Perfiles de puesto | organizacion_id, nombre, mision, responsabilidades |
| `competencias` | Catálogo | organizacion_id, nombre, categoria, niveles_descriptos jsonb |
| `puesto_competencias` | Nivel requerido | puesto_id, competencia_id, nivel_requerido, critica |
| `catalogo_servicios` | Servicios ofrecidos dentro del contrato | servicio_id, nombre, canal, horario, descripcion |
| `indicadores` | Fichas de indicador (se generan desde los ANS) | servicio_id, ans_id, nombre, formula, unidad, frecuencia, meta, sentido, umbral_alerta, fuente (Importación, Manual), responsable_id |
| `plan_transicion` | Tareas de puesta en marcha | servicio_id, titulo, responsable_id, fecha_limite, estado |

### 5.5 Nivel 3 · Administración del servicio (etapa 3)

| Tabla | Para qué | Columnas clave |
|---|---|---|
| `miembros` | Persona en un equipo con un puesto | usuario_id, servicio_id, equipo_id, puesto_id, coordinador_id, fecha_ingreso, fecha_egreso, alias_herramienta (nombre o usuario en la herramienta de tickets) |
| `certificaciones_persona` | Certificaciones con vencimiento | usuario_id, nombre, emisor, fecha, vence, adjunto_id |
| `eval_competencias` | Evaluación (solo agregar) | usuario_id, competencia_id, nivel_actual, evaluador_id, fecha, comentario |
| Vista `v_dotacion` | Dotación real contra requerida | por servicio, turno y puesto |

### 5.6 Nivel 4 · Herramientas de gestión (etapas 4, 5 y 6)

**Motor de acciones y eventos (etapa 4)**

| Tabla | Para qué | Columnas clave |
|---|---|---|
| `eventos` | Registro único de eventos de calidad | servicio_id, tipo_evento, descripcion, fecha_ocurrencia, ticket, contencion, reportado_por, clasificacion, gravedad, requiere_accion, accion_id |
| `acciones` | Motor único de acciones | servicio_id, tipo_accion, origen (Evento, Auditoría de interacción, Medición, Devolución, Queja, Documento, Migración…), origen_id, descripcion, contencion, metodo_analisis, analisis jsonb (5 porqués, Ishikawa), causa_raiz, fecha_plan, metodo_verificacion, fecha_verificacion, eficaz, verificador_id, ronda |
| `tareas` | Plan de cada acción | accion_id, titulo, responsable_id, fecha_limite, avance, estado, fecha_hecha |

**Calidad operativa (etapa 5)**

| Tabla | Para qué | Columnas clave |
|---|---|---|
| `grillas` | Plantillas de evaluación de interacciones | organizacion_id, servicio_id, nombre, canal (Llamada, Chat, Correo, Ticket), version_g, activa |
| `grilla_items` | Ítems ponderados | grilla_id, seccion, pregunta, peso, critico, orden |
| `auditorias_interaccion` | Evaluación de una interacción | servicio_id, grilla_id, evaluado_id, evaluador_id, canal, ticket, fecha_interaccion, puntaje, periodo, estado |
| `auditoria_respuestas` | Resultado por ítem | auditoria_id, item_id, cumple, comentario |
| `feedbacks` | Feedback inmediato | servicio_id, colaborador_id, autor_id, tipo, descripcion, ticket, estado, respuesta |
| `importaciones` | Cada carga de tickets | servicio_id, plantilla_id, periodo, archivo_ruta, estado, filas_leidas, filas_ok, advertencias jsonb, solicitado_por |
| `plantillas_importacion` | Mapeo de columnas por herramienta | organizacion_id, nombre, herramienta (ServiceNow, Freshservice, Service Manager, Genérica…), mapeo jsonb, formato_fecha, separador |
| `alias_tecnicos` | Nombres que no cruzan | servicio_id, alias, usuario_id |
| `tickets_importados` | Filas normalizadas (solo las necesarias) | importacion_id, servicio_id, numero, prioridad, grupo, tecnico_id, abierto, resuelto, cerrado, cumple_respuesta, cumple_resolucion, categoria |
| `mediciones` | Valor por indicador y período | indicador_id, periodo, valor, meta, cumple, comentario, origen (Importación, Manual), cargado_por |
| `metricas_tecnico` | Métricas por técnico y período | servicio_id, usuario_id, periodo, gestionados, cumplidos, tasa, tiempo_medio |
| `devoluciones` | Devolución mensual al técnico | servicio_id, usuario_id, periodo, estado, fortalezas, debilidades, conformidad, ronda |
| `devolucion_mensajes` | Hilo (solo agregar) | devolucion_id, autor_id, texto, fecha |

**Personas, comunicación y capacitación (etapa 6)**

| Tabla | Para qué | Columnas clave |
|---|---|---|
| `encuentros` | 1:1 | servicio_id, colaborador_id, lider_id, fecha, notas, proximos_pasos |
| `acuerdos` | Compromisos con verificación | encuentro_id, colaborador_id, seguidor_id, descripcion, como_se_verifica, proxima_revision, estado |
| `checkins` | Check-in semanal | usuario_id, semana, animo (1–5), comentario |
| `reconocimientos` | Reconocimientos entre pares | servicio_id, de_id, para_id, motivo, fecha |
| `avisos` | Comunicados | organizacion_id, servicio_id, titulo, cuerpo, prioridad, destinatarios jsonb, publicacion, vence |
| `aviso_vistos` | Visto por usuario | aviso_id, usuario_id, fecha |
| `cursos` | Capacitación | organizacion_id, titulo, descripcion, version_g, duracion_min, vigencia_meses, estado |
| `curso_modulos` | Contenido | curso_id, orden, titulo, tipo (Texto, Video, Archivo, Enlace), contenido |
| `evaluaciones` | Preguntas del curso | curso_id, preguntas jsonb, nota_minima |
| `inscripciones` | Asignación y avance | curso_id, usuario_id, origen (Plan, Brecha, Acción, Ingreso), fecha_limite, avance, estado |
| `intentos` | Evaluaciones rendidas (solo agregar) | inscripcion_id, respuestas jsonb, nota, aprobado, fecha |
| `certificados` | Certificados emitidos | inscripcion_id, codigo, vence, ruta_pdf |

### 5.7 Nivel 5 · Documentación e informes (etapa 7)

| Tabla | Para qué | Columnas clave |
|---|---|---|
| `documentos` | Lista maestra de documentos controlados | servicio_id (nulo = toda la organización), tipo_documento, titulo, version_vigente, autor_id, aprobador_id, frecuencia_revision, proxima_revision, lectura_obligatoria, destinatarios jsonb, estado |
| `doc_versiones` | Cada versión (solo agregar) | documento_id, version_g, motivo, ruta_storage, estado_version, aprobado_por, fecha_aprobacion |
| `doc_permisos` | Quién lee, edita, aprueba | documento_id, perfil, verbo |
| `lecturas` | Acuse de lectura | documento_id, version_g, usuario_id, asignada, acuse |
| `informes` | Informes generados | servicio_id, tipo_informe (ANS mensual, Acciones, Cumplimiento ISO), periodo, ruta_pdf, generado_por, fecha |
| `registros` | Lista maestra de registros (retención) | organizacion_id, nombre, que_evidencia, ubicacion, retencion_meses |

### 5.8 Anexo SGC (etapa 7)

| Tabla | Para qué | Columnas clave |
|---|---|---|
| `tablero_resumen` | Datos precalculados | servicio_id, norma_id, periodo, clave, valor, detalle jsonb |
| Vista `v_estado_requisito` | Semáforo por requisito y servicio | verde, ámbar, rojo o gris con la regla de la sección 11 del plan del SGC |

---

## 6. Perfiles y permisos (plantilla por defecto)

| Módulo | Admin cuenta | Dirección | Administración | PM | RRHH | Supervisor | TL | Calidad | Dueño SGC | Auditor | Agente | Cliente* |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Organización y usuarios | C | V | — | V | G (personas) | — | — | — | — | — | — | — |
| Nivel 1 · Definición | V | A | G | V | V | V | — | V | V | V | — | V |
| Nivel 2 · Construcción | V | A | — | G | G (puestos) | V | V | V | V | V | — | — |
| Nivel 3 · Administración | V | V | — | G | G | G (su servicio) | V (su equipo) | V | V | V | V (lo propio) | — |
| Eventos y acciones | V | V | — | G | — | G | G | A | V | V | R | — |
| Calidad operativa | V | V | — | V | — | G | G (su equipo) | C/G | V | V | V (lo propio) | — |
| Importación y mediciones | V | V | — | G | — | G | V | G | V | V | — | V (resumen) |
| Personas (1:1, acuerdos) | — | V | — | V | V | G | G | V | — | — | V (lo propio) | — |
| Comunicación (avisos) | V | G | — | G | G | G | R | G | V | — | V | — |
| Capacitación | V | V | — | V | G | G | V | G | V | — | V (lo propio) | — |
| Nivel 5 · Documentos | V | V | V | G | V | V | V | A | C | V | V (lee y acusa) | V (informes) |
| Anexo SGC · Tablero | V | V | — | V | — | V | V | V | C | V | — | — |
| Configuración del servicio | — | V | — | C | — | — | — | — | C (normas) | — | — | — |

*Cliente: perfil previsto en el modelo; en el MVP solo se muestra como maqueta.

Reglas:
- **Delegación en cascada:** cada perfil asigna solo perfiles de su capa o inferiores y dentro de su alcance (Dirección → PM; PM y RRHH → Supervisor, Calidad; Supervisor → TL y agentes).
- **Calidad como grupo:** una asignación de Calidad sobre un servicio comparte la bandeja; la acción queda a nombre de quien la cierra.
- **Auditor:** asignación con `hasta` obligatoria.

---

## 7. Circuitos y estados

Cada transición pasa por una función SQL y escribe `historial`. Chips con la paleta del kit.

### 7.1 Servicio (las compuertas)

`Borrador` → `Definición en revisión` → **Compuerta N1** (Dirección aprueba) → `En construcción` → **Compuerta N2** (PM declara la estructura completa; Dirección aprueba) → `Listo para operar` → **Compuerta N3** (equipo asignado y dotación mínima) → `En operación` → `Suspendido` · `Finalizado`.

- Al pasar N1, se generan automáticamente los `indicadores` desde los `ans` (editables en el nivel 2).
- Un nivel no habilitado se ve en gris con el motivo («🔒 Falta aprobar la definición»).
- Una adenda en un servicio `En operación` crea nuevas `obligaciones` con vigencia; no reabre las compuertas.

### 7.2 Acción (motor único, del plan del SGC 9.1)

`Abierta` → `En análisis` → `En ejecución` → `En verificación` → `Cerrada` | `Reabierta` (vuelve a análisis, `ronda` + 1) · `Cancelada` (motivo obligatorio). `Vencida` se calcula. Al cerrar: PDF de evidencia y actualización del origen. Con `ronda` > `MaxRondasAccion`, aviso al Dueño del SGC.

### 7.3 Otros

| Entidad | Estados |
|---|---|
| Evento | Registrado → Clasificado → Con acción · Cerrado sin acción (motivo) · Descartado |
| Tarea | Pendiente → En curso → Hecha (`Vencida` se calcula) |
| Auditoría de interacción | Borrador → Publicada → Con comentario del evaluado → Cerrada (un ítem crítico incumplido ofrece crear un evento) |
| Feedback | Registrado → Visto → Respondido → Cerrado |
| Importación | Solicitada → En proceso → Completada · Con advertencias · Fallida · Reemplazada |
| Devolución | Borrador → Publicada → Con comentario → Respondida → Reunión → Cerrada |
| Acuerdo | Abierto → En seguimiento → Cumplido · No cumplido |
| Inscripción | Asignada → En curso → Aprobada · Desaprobada · Vencida |
| Documento (por versión) | Borrador → En revisión → Observado → Aprobada → Vigente → Obsoleta |

---

## 8. Pantallas del MVP

Esqueleto común (del kit): barra lateral con «Lo mío» y «Gestión», selector de servicio arriba, hero con título, filtros, bandeja (tabla + panel de detalle) y ficha (encabezado con código y chip de estado, pestañas, botones según estado y permiso). Responsive: en celular la barra lateral pasa a menú inferior y la tabla a tarjetas.

| # | Ruta | Pantalla | Nivel | Etapa |
|---|---|---|---|---|
| 1 | `/ingresar` | Ingreso, recuperar contraseña, invitación | — | 1 |
| 2 | `/` | Inicio: mis servicios, mis pendientes, KPI | — | 1 |
| 3 | `/org/usuarios` | Usuarios, invitaciones y asignaciones | Org | 1 |
| 4 | `/org/configuracion` | Perfiles y permisos, catálogos, parámetros, feriados, plantillas de aviso, registro de cambios | Org | 1 |
| 5 | `/servicios` | Servicios de la organización con su estado y nivel | Org | 1 |
| 6 | `/s/:id/definicion` | Ficha del servicio: datos, documentos contractuales, obligaciones, ANS, dotación exigida, normas, aprobación N1 | 1 | 2 |
| 7 | `/s/:id/construccion` | Turnos, equipos, puestos y competencias, catálogo de servicios, indicadores, plan de transición, aprobación N2 | 2 | 3 |
| 8 | `/s/:id/equipo` | Miembros, dotación real contra requerida, certificaciones y vencimientos, aprobación N3 | 3 | 3 |
| 9 | `/s/:id/persona/:uid` | Ficha de la persona: competencias, cursos, auditorías, acuerdos | 3 | 3 |
| 10 | `/mis-pendientes` | Bandeja única de todo lo que me toca | 4 | 4 |
| 11 | `/s/:id/eventos/nuevo` | Alta rápida de evento (menos de un minuto) | 4 | 4 |
| 12 | `/s/:id/eventos` | Bandeja de clasificación | 4 | 4 |
| 13 | `/s/:id/acciones` | Bandeja de acciones con KPI | 4 | 4 |
| 14 | `/s/:id/acciones/:aid` | Ficha de acción: origen, análisis guiado, plan, verificación, historial | 4 | 4 |
| 15 | `/calendario` | Vencimientos del mes | 4 | 4 |
| 16 | `/s/:id/calidad/grillas` | Grillas de evaluación | 4 | 5 |
| 17 | `/s/:id/calidad/evaluar` | Evaluar una interacción | 4 | 5 |
| 18 | `/s/:id/calidad/panel` | Panel de auditorías: por persona, ítem y período | 4 | 5 |
| 19 | `/mis-evaluaciones` | Mis auditorías y feedbacks | 4 | 5 |
| 20 | `/s/:id/calidad/feedback` | Alta y bandeja de feedback | 4 | 5 |
| 21 | `/s/:id/importaciones` | Importar tickets: plantilla, archivo, período, nombres sin cruzar, historial | 4 | 5 |
| 22 | `/s/:id/indicadores` | Indicadores con semáforo y tendencia; ficha con carga manual | 4 | 5 |
| 23 | `/s/:id/devoluciones` | Panel de devoluciones del período | 4 | 5 |
| 24 | `/mi-devolucion` | Devolución del técnico: fortalezas, debilidades, conformidad | 4 | 5 |
| 25 | `/s/:id/estadisticas` | Estadísticas del equipo: cumplimiento, causas, volumen | 4 | 5 |
| 26 | `/desarrollo` | Check-in, mis 1:1, mis acuerdos, reconocimientos | 4 | 6 |
| 27 | `/s/:id/personas` | Panel de 1:1 y acuerdos del equipo | 4 | 6 |
| 28 | `/avisos` | Avisos con visto | 4 | 6 |
| 29 | `/academia` | Catálogo, mi aprendizaje, certificados | 4 | 6 |
| 30 | `/academia/curso/:cid` | Curso, módulos y evaluación | 4 | 6 |
| 31 | `/academia/gestion` | Cursos, asignaciones y seguimiento | 4 | 6 |
| 32 | `/s/:id/documentos` | Lista maestra y ficha de documento con versiones, aprobación y acuses | 5 | 7 |
| 33 | `/s/:id/informes` | Informes de ANS, acciones y cumplimiento en PDF | 5 | 7 |
| 34 | `/s/:id/sgc` | Tablero de cumplimiento por norma y requisito, con evidencias | Anexo | 7 |
| 35 | `/ayuda` | Guía por perfil y glosario de normas | — | 8 |
| 36 | `/cliente` (maqueta) | Vista del cliente contratante | — | 8 |

---

## 9. Funciones y tareas programadas

| Nombre | Tipo | Qué hace | Etapa |
|---|---|---|---|
| `app.servicio_transicion` | SQL | Compuertas N1–N3 y estados del servicio; genera indicadores desde los ANS | 2 |
| `app.accion_transicion` | SQL | Máquina de estados de la acción, tareas y verificación | 4 |
| `app.evento_transicion` | SQL | Clasificar, crear acción, cerrar | 4 |
| `app.notificar` | SQL | Crea notificaciones desde plantillas | 1 |
| `enviar-avisos` | Edge Function (webhook de `notificaciones`) | Envía correo según canales; modo prueba con correo único | 4 |
| `vencimientos` | `pg_cron` diario 7:00 | Tareas, documentos, certificaciones, mediciones pendientes, lecturas, cursos | 4 |
| `importar-tickets` | Edge Function | Lee CSV/XLSX, aplica la plantilla, normaliza, cruza técnicos, calcula cumplimiento, métricas y mediciones | 5 |
| `generar-devoluciones` | SQL | Crea borradores de devolución desde métricas y reglas | 5 |
| `generar-pdf` | Edge Function | Acción cerrada, informe de ANS, certificado, acta | 4 y 7 |
| `tablero` | `pg_cron` diario 2:00 | Semáforo por requisito y KPI por servicio y norma | 7 |
| `resumen-semanal` | `pg_cron` lunes 8:00 | Correo con pendientes por usuario | 8 |
| `respaldo` | `pg_cron` semanal + GitHub Action | Exportación lógica de la base | 8 |

---

## 10. Importación de tickets (multi-herramienta)

Novatium atiende más de 20 clientes con herramientas distintas (ServiceNow, Freshservice, Service Manager y una herramienta propia para clientes sin la suya). AlDía no se integra con cada una en el MVP: importa exportaciones con un **mapeo de columnas configurable**.

1. **Plantillas de importación** por herramienta: qué columna es número, prioridad, grupo, técnico, apertura, primera respuesta, resolución, cierre, categoría y, si viene, el cumplimiento de ANS ya calculado.
2. **Plantillas precargadas:** Genérica, ServiceNow y Freshservice (con los nombres de columna por defecto de sus exportaciones; se ajustan con un archivo real en la etapa 5). Service Manager y la herramienta interna se agregan cuando JC consiga un archivo de muestra.
3. **Asistente de mapeo:** se sube un archivo, se ven las columnas, se asigna cada una y se guarda como plantilla de la organización.
4. **Cruce de técnicos** por `miembros.alias_herramienta` y `alias_tecnicos`; los nombres que no cruzan quedan para asignar y reprocesar (como en Devoluciones V2).
5. **Cálculo:** si la exportación trae el cumplimiento, se usa; si no, se calcula con las fechas y los `ans` del servicio, en días hábiles con `feriados`.
6. **Salida:** `tickets_importados`, `metricas_tecnico`, `mediciones` de cada indicador del período y, si una medición queda fuera de meta, aviso con sugerencia de acción.
7. **Período:** mes calendario o día de corte por servicio (`parametros.dia_corte`).

Para la demo se generan exportaciones ficticias con formato ServiceNow y Freshservice. **Nunca se usan exportaciones reales de clientes de Novatium.**

---

## 11. Sistema visual (resumen; detalle en el kit)

- Estilo web moderna: fondo gris claro, barra lateral oscura, tarjetas blancas redondeadas, chips de estado con color semántico (verde OK, ámbar advertencia, rojo error, azul info, violeta en revisión).
- Identidad propia de AlDía, distinta del Portal CAU: paleta y logotipo nuevos (se proponen en la etapa 0 y JC elige).
- Tono cercano en los textos: voseo, frases cortas, estados vacíos amables («Todo al día por acá 🎉»).
- Cada número con su base («134 de 144»).
- Accesible: contraste AA, navegación con teclado, áreas táctiles de 44 px en celular.

---

## 12. Organización del trabajo

| Rol | Quién | Qué hace |
|---|---|---|
| Producto, PM, QA, UX | JC | Prioriza, aprueba cada prueba de cierre, prueba con los perfiles, decide textos y diseño |
| Construcción | Claude Code | Escribe migraciones, funciones, pantallas y pruebas; documenta en la bitácora |

**Un chat por etapa** (o por módulo cuando la etapa es grande): `E0 Entorno`, `E1 Núcleo`, `E2 Nivel 1`, `E3 Niveles 2 y 3`, `E4 Acciones`, `E5a Auditorías y feedback`, `E5b Importación y ANS`, `E5c Devoluciones`, `E6a Desarrollo y avisos`, `E6b Academia`, `E7 Documentos, informes y SGC`, `E8 Demo`. Los arreglos posteriores de un módulo vuelven a su chat.

**Ramas:** una rama por etapa (`etapa/1-nucleo`), pull request al cerrar, `main` siempre desplegable.

**Definición de terminado de cada etapa:**
- [ ] Migraciones aplicadas en local y en demo, sin errores
- [ ] RLS en todas las tablas nuevas y prueba de aislamiento en verde
- [ ] Pruebas de la etapa en verde (pgTAP, Vitest, Playwright del circuito principal)
- [ ] Pantallas probadas en escritorio y en celular con al menos tres perfiles
- [ ] Textos en `es-AR.json`, estados vacíos y errores amables
- [ ] Bitácora y `CLAUDE.md` actualizados
- [ ] Prueba de cierre aprobada por JC

---

## 13. Etapas y tiempos

Tiempos orientativos con JC dedicando tiempo amplio a revisar y probar; cada etapa termina cuando JC aprueba la prueba de cierre, no cuando vence el plazo.

| Etapa | Duración | Contenido | Prueba de cierre |
|---|---|---|---|
| **0 · Entorno** | 1 semana | Cuentas (las crea JC), Node y Docker en la PC, Supabase CLI, repositorio, proyecto Vite, Tailwind y shadcn/ui, despliegue en Cloudflare Pages, `CLAUDE.md`, kit (`docs/kit/`), propuesta de identidad visual | `main` desplegado en la URL de demo con una pantalla de ingreso; JC eligió paleta y logotipo |
| **1 · Núcleo y seguridad** | 1,5 semanas | Organizaciones, usuarios, invitaciones, servicios, equipos, asignaciones, permisos, RLS, historial, notificaciones (campanita), catálogos, parámetros, normas y requisitos (semilla ISO 9001:2026 e ISO/IEC 20000-1), Inicio, Usuarios, Configuración, Servicios | Dos organizaciones de prueba no se ven entre sí (pgTAP); un usuario con dos perfiles en dos servicios ve lo correcto en cada uno |
| **2 · Nivel 1** | 1 semana | Ficha del servicio, documentos contractuales, obligaciones, ANS, dotación exigida, normas y exclusiones, compuerta N1 | Un pliego ficticio cargado y aprobado abre el nivel 2 y genera los indicadores |
| **3 · Niveles 2 y 3** | 1,5 semanas | Turnos, equipos, puestos, competencias, catálogo de servicios, indicadores, plan de transición, miembros, certificaciones, dotación real contra requerida, ficha de persona, compuertas N2 y N3 | Un servicio pasa a «En operación» con su equipo; la dotación faltante y una certificación vencida se ven y avisan |
| **4 · Motor de acciones** | 1,5 semanas | Eventos, acciones, tareas, análisis guiado, verificación, Mis pendientes, calendario, avisos por correo, vencimientos, PDF de acción cerrada | Un evento recorre todo el circuito, incluida una reapertura, y cierra con PDF e historial completo |
| **5 · Calidad operativa** | 2 semanas | Grillas, auditorías de interacción, feedback, importación de tickets con plantillas, mediciones y semáforo de indicadores, métricas por técnico, devoluciones, estadísticas | Se importan dos exportaciones ficticias (ServiceNow y Freshservice), se calculan ANS y métricas, se publica una devolución, y una medición fuera de meta abre una acción |
| **6 · Personas, comunicación y academia** | 1,5 semanas | Check-in, 1:1, acuerdos, reconocimientos, avisos, cursos, evaluaciones, certificados | Un curso asignado por una brecha se aprueba y emite certificado; un acuerdo de un 1:1 se verifica |
| **7 · Documentos, informes y SGC** | 1,5 semanas | Documentos controlados con versiones, aprobación y acuses; informes PDF de ANS y acciones; tablero de cumplimiento por norma | Un procedimiento se aprueba y se acusa; el tablero muestra el estado de ISO 9001:2026 e ISO/IEC 20000-1 del servicio demo |
| **8 · Demo** | 1 semana | Empresa ficticia completa, guion de 10 minutos, maqueta del portal del cliente, ayuda por perfil, resumen semanal, respaldo, pulido UX y pruebas en celular | Ensayo completo del guion sin errores, en web y en celular |
| **Total** | **~12,5 semanas** | | |

### 13.1 Etapa 0 en detalle (lo que hace JC)

Crear o tener listas, con el correo que vaya a ser dueño del producto (no un correo de Novatium ni de YPF):
1. Cuenta de **GitHub** (repositorio privado `aldia`).
2. Cuenta de **Supabase** (organización «AlDía», proyecto Free `aldia-demo`).
3. Cuenta de **Cloudflare** (Pages, conectada al repositorio).
4. En la PC: **Node.js LTS**, **Git**, **Docker Desktop** (para Supabase local) y **Claude Code** con una carpeta de trabajo para el repositorio.
5. Opcional en esta etapa: dominio (`aldia.com.ar` u otro disponible) y verificación de la marca en el INPI.

Claude Code hace el resto: estructura del repositorio, configuración, primer despliegue, `CLAUDE.md`, kit y propuestas de identidad visual. Las claves de servicio nunca se escriben en el repositorio: van a `.env.local` (excluido de Git) y a las variables de Cloudflare.

---

## 14. Datos de la demo

- **Organización:** «Mesa Austral S.A.» (ficticia), proveedor de mesa de ayuda.
- **Servicios:** «Mesa de ayuda Logística del Sur 2027» (en operación, ServiceNow) y «Soporte Clínica Norte» (en construcción, Freshservice).
- **Personas:** unas 25, con todos los perfiles.
- **Datos:** 6 meses de tickets ficticios, mediciones con tendencias, auditorías, eventos y acciones en distintos estados, documentos vigentes y en revisión.
- Todo generado por script en `supabase/seed/demo/`; se puede regenerar en minutos.

---

## 15. Riesgos del proyecto

| Riesgo | Efecto | Respuesta |
|---|---|---|
| Alcance del nivel 4 completo | Demora la demo | Etapas 5 y 6 divididas en chats por módulo; lo no esencial pasa al backlog |
| Fuga de datos entre organizaciones | Riesgo legal y de confianza | RLS en todo, funciones de transición y prueba de aislamiento en cada push |
| Formatos de exportación distintos por cliente | Importaciones fallidas | Mapeo configurable y archivos de muestra reales por herramienta (anonimizados por JC) |
| Contexto que se pierde entre chats | Inconsistencias | `CLAUDE.md`, kit, bitácora por etapa y este plan como fuente de verdad |
| Plan Free de Supabase pausado | Demo caída | Entrar antes de cada demo; pasar a Pro con el primer cliente |
| Autoría del producto | Conflicto con un empleador o cliente piloto | Repositorio y cuentas personales desde el día uno; registro en la DNDA; acuerdo escrito con Novatium antes de la demo |

---

## 16. Definiciones pendientes

| # | Definición | Necesaria para | Propuesta por defecto |
|---|---|---|---|
| DP-01 | Paleta, logotipo y tipografía de AlDía | Etapa 0 | Tres propuestas; JC elige |
| DP-02 | Dominio y correo del producto | Etapa 0 (demo), etapa 8 (correos) | Subdominio de Cloudflare Pages hasta tener dominio |
| DP-03 | Proveedor de correo transaccional | Etapa 4 | El que tenga capa gratuita suficiente para la demo |
| DP-04 | Archivos de muestra (anonimizados) de ServiceNow, Freshservice, Service Manager y la herramienta interna | Etapa 5 | Plantillas genéricas con columnas por defecto hasta tenerlos |
| DP-05 | Reglas de fortalezas y debilidades de las devoluciones | Etapa 5 | Las del modelo de Devoluciones (F1–F4, D1–D5), redactadas de nuevo |
| DP-06 | Escalas: gravedad de eventos, niveles de competencia, ponderación de grillas | Etapas 3 a 5 | Las del plan del SGC (D-07) |
| DP-07 | Texto completo de los requisitos de ISO 9001:2026 e ISO/IEC 20000-1 | Etapa 1 | Solo número de cláusula, título y un resumen propio: el texto de la norma tiene derechos de autor y no se copia |
| DP-08 | Ajustes del sistema visual: colores de estado duros, marcas de borde, códigos en monoespaciada, modo oscuro por usuario y uso de emojis | Antes de la Etapa 5 | Se revisa con JC; hasta entonces sigue «Pulso» como está en el kit |

---

## 17. Incorporaciones del 10/12/2026

Surgen del análisis de los portales de Mesa de Ayuda y Soporte Técnico y del SGC Digital construidos en Power Platform. Se toman **ideas de uso y de producto**, no código, datos ni textos. Lo que figura acá manda sobre las secciones anteriores cuando las contradice.

### 17.1 Transversal (desde la Etapa 4)

- **Mapa de etapas en toda ficha con circuito** (acción, evento, documento, devolución, servicio): el circuito arriba, la etapa actual marcada («estás acá»), quién actúa ahora y un panel **«Qué sigue»** con el próximo paso y su vencimiento.
- **Bandejas:** toda la fila es clickeable; marcas de vencimiento en el borde izquierdo (vencido, vence pronto, en curso); «Copiar a Excel» en las tablas principales.
- **Mis pendientes** agrupado en **Vencidos · Esta semana · Próximos**, con pestañas iguales y la acción concreta de cada fila (Leer, Revisar, Aprobar, Verificar, Responder…). Cada etapa suma sus fuentes de pendientes.
- **Enlaces directos:** cada aviso y cada correo lleva a su ficha (`/r/<entidad>/<id>`), resolviendo el servicio y los permisos; si no hay permiso, mensaje claro, sin error.
- **Pantalla de inicio por perfil** (D-025): columna `pantalla_inicio` en la configuración de perfiles; si no hay, Inicio.
- **Modo prueba de avisos:** con `parametros.correo_prueba` cargado, todos los correos van a esa casilla con una línea que indica el destinatario real.
- **Configuración dividida** (D-024): **Configuración de la organización** (usuarios, perfiles y permisos, plantillas de aviso, parámetros técnicos, registro de cambios) y **Estructura del SGC** (procesos, normas y requisitos aplicables, reglas y plazos, feriados, catálogos). Se reordena en la Etapa 4 y se completa con procesos en la Etapa 7.
- **Importar desde Excel con vista previa:** patrón reutilizable (copiar encabezados, pegar filas, validación por fila con nivel en colores, importar las válidas). Primero para documentos (Etapa 7); se ofrece también para usuarios y miembros.

### 17.2 Etapa 4 · Motor de acciones

- Todo lo de 17.1 que aplica: mapa de etapas y «Qué sigue» en la ficha de acción y de evento, Mis pendientes agrupado, marcas, enlaces directos, inicio por perfil, modo prueba, configuración dividida.
- Pendientes de la Etapa 3: avisos de certificaciones y dotación por correo, y `app.revision_diaria()` integrado al job `vencimientos`.

### 17.3 Etapa 5 · Calidad operativa

- **Privacidad de estadísticas** (D-028): el agente ve sus datos y los totales de su grupo; nunca los incumplimientos individuales de otros. Coordinadores y supervisores ven por persona dentro de su alcance.
- **Importación:** rechaza un período con devoluciones publicadas; versiona corridas y reemplaza solo lo no publicado; supervisores, coordinadores e inactivos quedan solo como registro; aviso si llega el día de lectura y no hay archivo.
- **Devoluciones:** comentario del técnico por ticket incumplido, reabrir con motivo obligatorio, reunión con invitación de calendario (`.ics` por correo, sin depender de Teams), PDF en cada cierre, **Asignar curso** desde la devolución (se completa en la Etapa 6).
- **Grillas versionadas:** la vigente solo edita definiciones; los cambios van a una versión borrador que al publicar valida que los pesos sumen 100 y que no haya códigos repetidos, con motivo.
- **Evaluación:** todo arranca en «Cumple», comentario obligatorio en ítems críticos, nota en vivo, borrador, plazo de corrección configurable (`parametros.horas_correccion`), **Crear feedback** desde un crítico con los datos precargados.
- **Feedback:** control de reincidencia (mismo tipo de error en la ventana configurada), pausar y reanudar, seguimiento a 30 días que puede abrir un alta por reincidencia.
- **Panel de evaluaciones:** avance de la cuota del período con «esperado a hoy».
- **Opcional, si el tiempo da:** muestreo automático de interacciones a evaluar desde los tickets importados (cuota por agente, sorteo reproducible con semilla). Si no entra, va al backlog.

### 17.4 Etapa 6 · Personas, comunicación y academia

- **Masivos** (D-027): aviso urgente de caída de servicio con incidente, servicio afectado, inicio, guion para el operador, **actualizaciones numeradas** y **cierre con duración**. Franja «Masivo en curso» en el Inicio y en la campanita. Modo prueba que envía solo a destinatarios de prueba.
- **Lectura de avisos:** cumplimiento por aviso, por persona y por equipo contra una meta (`parametros.meta_lectura_pct`, por defecto 90).
- **Academia:**
  - banco de preguntas por módulo y por curso, preguntas al azar y opciones barajadas, con pesos;
  - intentos máximos por ciclo y bloqueo, con **intervención** del gestor para habilitar un nuevo ciclo;
  - nueva versión de un curso con copia del contenido y reenvío a quienes corresponda;
  - **Solicitar curso** desde el catálogo, con aprobación o rechazo con motivo;
  - **ritmo** de cada asignación: al día, atrasado, sin actividad, sin ingresar, vencido, completado;
  - asignación desde una brecha de competencia o desde una devolución.
- **Mi recorrido:** línea de tiempo de solo lectura en la ficha de la persona (cursos, auditorías, feedbacks cerrados, 1:1, acuerdos, reconocimientos, check-in).

### 17.5 Etapa 7 · Documentos y SGC

- **Procesos** (D-023): tabla `procesos` (organización, nombre, codigo_prefijo, categoría Estratégico/Operativo/Apoyo, dueno_id, descripción, activo). Documentos, indicadores y acciones pueden apuntar a un proceso. Nuevo perfil **Dueño de proceso** (suma a la lista cerrada de perfiles, D-009) con G sobre lo de su proceso.
- **Documentos:** pestañas Vigentes (incluye los que están en actualización, marcados), En curso, Externos, Dados de baja y Todos; por fila, las **barritas del circuito** y lecturas acusadas sobre asignadas; relaciones padre e hijos y requisitos que respalda; revisión periódica con aviso antes de vencer y semanal una vez vencido; recordatorio semanal de lecturas atrasadas; **importar la lista maestra desde Excel** (17.1).
- **Inicio:** cumplimiento por cláusula con barras y umbrales configurables (`parametros.umbral_cumplimiento_ok`, `umbral_cumplimiento_alerta`).
- **Estructura del SGC** completa (17.1) con la pestaña Procesos.

### 17.6 Al backlog

Rutinas y Mis tareas (tareas recurrentes por puesto con aceptación del instructivo), licencias que corren plazos, cronograma presencial y remoto, reportes del cliente con calibración (para el portal del cliente), asistente guiado tipo chat, avisos a Teams por webhook, guías en video por pantalla. Horas extras queda fuera del producto (cálculo de pago).

