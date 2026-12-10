# Bitácora · Etapa 3 · Niveles 2 y 3 · Construcción y administración del servicio

Alcance: `docs/PLAN.md` §5.4, §5.5, §7.1, §8 (pantallas 7, 8 y 9) y §13 (Etapa 3).
Prueba de cierre: un servicio pasa a «En operación» con su equipo; la dotación faltante y una certificación vencida se ven y avisan.

## 09/12/2026

- Etapa 2 mergeada en `main` (PR #2, `25f9d66`). Rama `etapa/3-niveles-2-3` creada desde `main`.
- Decisiones planteadas a JC y elegidas (opciones recomendadas): N2 con checklist duro y observación (D-015); N3 automática con dotación mínima por parámetro (D-016); aviso diario de certificaciones adelantado con `pg_cron` (D-017); miembros siempre con cuenta (D-018). Decisión técnica: mapeo de `requisitos_dotacion` a puesto y turno en el Nivel 2 (D-019).
- Orden de construcción:
  1. Migración Nivel 2: `turnos`, `puestos`, `competencias`, `puesto_competencias`, `catalogo_servicios`, `plan_transicion`, `equipos.turno_id`, escritura de `indicadores`, mapeo de dotación; RLS y aislamiento.
  2. Migración Nivel 3: `miembros`, `certificaciones_persona`, `eval_competencias` (solo agregar), vista `v_dotacion`; RLS por equipo y «lo propio».
  3. `app.servicio_transicion`: `pedir_n2`, `aprobar_n2`, `observar_n2`, `habilitar_n3`, `suspender`, `reanudar`, `finalizar`; `app.revisar_certificaciones` + `pg_cron`.
  4. Pantallas `/s/:id/construccion`, `/s/:id/equipo` y `/s/:id/persona/:uid`.
  5. Semilla, pgTAP, Vitest y Playwright de la prueba de cierre.
- Migración `20261210005138_nivel2_construccion`: tablas `turnos` (días 1–7, la hora hasta menor que la desde cruza la medianoche), `puestos`, `competencias` (escala 1 a 4, DP-06: Básico, Intermedio, Avanzado, Experto, con descripción por nivel), `puesto_competencias`, `catalogo_servicios` y `plan_transicion` (`TRA-0001`), con RLS; `equipos.turno_id`; `requisitos_dotacion.puesto_id` y `turno_id` (D-019).
  - Puestos y competencias son de la organización: los ve cualquier miembro y los gestiona quien tiene G en `nivel2` en toda la organización o en alguno de sus servicios (`app.puede_en_algun_servicio`), así el PM de un servicio no depende de RRHH para armar su estructura.
  - `app.proteger_nivel2` en turnos, catálogo, plan de transición e indicadores: permiso primero; el nivel se edita con N1 aprobada, sin N2 pendiente y sin finalizar. `app.motivo_nivel2_bloqueado(servicio)` le da a la app el motivo del candado. `equipos` (Etapa 1) no lleva la protección para no romper la semilla; se revisa con N2.
  - Indicadores: se crean a mano sin ANS y se editan con G en `nivel2`. Los nacidos de un ANS conservan meta, sentido y unidad del contrato (se cambian con adenda).
  - `app.proteger_definicion` reemplazada: si un update a `requisitos_dotacion` solo cambia `puesto_id` y `turno_id`, alcanza G en `nivel2` aunque la fila esté congelada; cualquier otro cambio sigue las reglas del nivel 1. Política `mapear` nueva.
  - `app.tarea_transicion(tarea, estado, comentario)`: Pendiente ↔ En curso ↔ Hecha, la mueve quien gestiona el nivel 2 o el responsable de la tarea (que la ve aunque no vea el nivel 2), y escribe `historial`.
  - Catálogo por defecto `canal` (plantilla y organizaciones existentes). La semilla ya no inserta los tres canales que ahora vienen por defecto; suma WhatsApp.
- **Error resuelto:** en PL/pgSQL `if tg_table_name = 'indicadores' and new.ans_id ...` falla en otras tablas porque no corta la evaluación: se anidaron los `if`.
- **Error resuelto:** las funciones usadas en políticas necesitan `grant execute` a `authenticated` (faltaba `app.puede_en_algun_servicio`).
- Pruebas: `010_aislamiento_organizaciones` ampliada a 44 casos (B arma su nivel 2; A no crea puestos, no edita turnos, no cambia el mapeo ni mueve tareas de B); nueva `050_nivel2_construccion` (29 casos: candado hasta N1, turnos, puestos y competencias, mapeo de dotación, indicadores y tareas). **157 pruebas pgTAP en verde en local.** Tipos regenerados.
