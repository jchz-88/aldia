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
