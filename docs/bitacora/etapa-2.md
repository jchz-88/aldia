# Bitácora · Etapa 2 · Nivel 1 · Definición del servicio

Alcance: `docs/PLAN.md` §5.3, §7.1, §8 (pantalla 6), §9 (`app.servicio_transicion`) y §13 (Etapa 2).
Prueba de cierre: un pliego ficticio cargado y aprobado abre el nivel 2 y genera los indicadores.

## 09/12/2026

- Etapa 1 mergeada en `main` (PR #1, `fa0fcc7`). Rama `etapa/2-nivel-1` creada desde `main`.
- Decisiones planteadas a JC y elegidas (opciones recomendadas): tabla `indicadores` adelantada a esta etapa (D-012); si Dirección no aprueba N1, la observa con comentario y el servicio vuelve a Borrador (D-013); aprobada N1, la definición queda congelada y los cambios entran por adenda (D-014).
- Migración `20261209224815_nivel1_definicion`: tablas `documentos_contractuales`, `obligaciones` (`OBL-0001`), `ans` (`ANS-0001`), `requisitos_dotacion`, `aprobaciones` e `indicadores` (`IND-0001`), con RLS. La definición la ve quien tiene V en `nivel1` y la carga quien tiene G (Administración en la plantilla); el agente no la ve. `aprobaciones` e `indicadores` solo se escriben desde funciones; los indicadores se ven con `nivel2`. Nueva política `editar_definicion` en `servicios`: quien gestiona el nivel 1 edita la ficha mientras está en Borrador.
  - Diferencia con el plan: `documentos_contractuales` no tiene `ruta_storage`; el archivo va a `adjuntos` (módulo `nivel1`, entidad `documentos_contractuales`), que ya resuelve Storage y permisos. `version_g` del plan quedó como `version`. Se agregaron `obligaciones.referencia` (cláusula o página del documento) y `aprobaciones.comentario_solicitud`.
  - Trigger `app.proteger_definicion` (D-013/D-014): permiso primero; en Borrador se edita; en revisión no; con N1 aprobada las filas tienen `congelado = true` y solo se agregan o editan filas de una adenda, que necesitan vigencia desde; un servicio finalizado no se edita.
  - `app.generar_indicador(ans)`: copia nombre, métrica (como fórmula), unidad, ventana (como frecuencia), meta, sentido y el responsable de la obligación. La satisfacción nace con fuente `manual`; el resto, `importacion`. Un ANS cargado por adenda en un servicio ya aprobado genera su indicador en el momento.
  - Catálogos por defecto `metrica_ans` y `prioridad` (plantilla y copia a las organizaciones existentes).
  - El congelamiento no deja una «edición» por fila en `historial`: lo registra la transición.
- Migración `20261209224945_servicio_transicion`: `app.servicio_transicion(servicio, accion, comentario)` con `enviar_revision` (exige pliego o contrato y al menos una obligación; crea la aprobación N1 pendiente), `aprobar_n1` (congela la definición, genera los indicadores y pasa a En construcción) y `observar_n1` (comentario obligatorio, vuelve a Borrador). Avisos `compuerta_solicitada` a quienes aprueban el nivel 1 (`app.aprobadores`), `compuerta_aprobada` y `compuerta_observada` a quien pidió. El trigger de historial de `servicios` ya no suma una «edición» cuando cambia el estado. N2, N3, suspender y finalizar quedan para la Etapa 3.
- Pruebas: `010_aislamiento_organizaciones` ampliada a 40 casos (B carga y aprueba su nivel 1; A no carga documentos, no edita obligaciones ni mueve el circuito de B); `030` cuenta las plantillas de aviso contra la plantilla global; nueva `040_nivel1_definicion` (37 casos: permisos de carga, envío, observación, reenvío, aprobación con indicadores, congelamiento y adenda). **124 pruebas pgTAP en verde en local.** Tipos regenerados (`npm run db:types`).
- Pantalla `/s/:id/definicion` (`src/features/definicion/`): niveles con candado y motivo, franja del circuito (enviar, aprobar u observar con comentario), pestañas Ficha, Documentos (con archivos en `adjuntos`), Obligaciones, ANS, Dotación exigida, Normas y exclusiones, y Aprobación N1 con los indicadores generados. `reglas.ts` replica en el cliente las reglas de edición (5 pruebas Vitest nuevas, 16 en total). En una adenda la vigencia desde se valida también en el formulario. Enlace desde Servicios y entrada «Definición» en el menú cuando hay servicio elegido.
- Semilla: `administracion@austral.test` (Carla Administración) y un pliego ficticio de Logística del Sur en Borrador (2 documentos, 5 obligaciones, 3 ANS, dotación).
- Probado en el navegador (local): Administración carga un ANS (validación y guardado), envía a revisión y deja de poder editar; Dirección aprueba N1 → En construcción, nivel 2 habilitado y 4 indicadores; Administración ve lo aprobado congelado y carga una adenda (sin vigencia se rechaza en el formulario). Vista de celular revisada.
- **Error resuelto:** en celular, con un servicio elegido, el selector del encabezado empujaba la campanita fuera de pantalla (`min-w-0` en `Layout.tsx`).
- Playwright `tests/e2e/definicion.e2e.ts` (7 casos): el PM ve la definición sin poder cargarla ni enviarla; un agente no tiene enlace a la definición de su servicio; y la prueba de cierre en serie: Administración adjunta un archivo al pliego (fila en `adjuntos`, subida a Storage y lectura por URL firmada: cubre las políticas de Storage pendientes desde la Etapa 1) y envía; Dirección observa; Administración corrige y reenvía; Dirección aprueba N1 (nivel 2 habilitado, 3 indicadores, dos rondas en el historial); lo aprobado queda congelado y una adenda exige vigencia. El circuito deja Logística aprobada: correr `npm run db:reset` antes.
- **Error resuelto:** en Chromium sin interfaz, el PDF abierto con la URL firmada se descarga en vez de navegar, y la ventana queda en blanco. La prueba verifica la respuesta de la firma y lee el archivo con esa URL.
- Suite completa en local: pgTAP 124, Vitest 16, Playwright 14 (escritorio y celular), lint sin errores y build en verde.

## Cierre

**Prueba de cierre aprobada por JC el 09/12/2026**, en local con la semilla de desarrollo: el pliego ficticio de Logística del Sur se envía a revisión, Dirección lo observa, se corrige y reenvía, y al aprobar N1 el servicio pasa a En construcción, se abre el nivel 2 y se generan los indicadores desde los ANS. Lo aprobado queda congelado y los cambios entran por adenda.

Definición de terminado: migraciones aplicadas en local; RLS en todas las tablas y aislamiento en verde (pgTAP 124); Vitest 16 y Playwright 14 en verde; pantalla probada en escritorio y celular con Administración, Dirección, PM y agente; textos en `es-AR.json`; bitácora y `CLAUDE.md` actualizados.

**Demo:** con OK de JC, `supabase db push --remote` aplicó las dos migraciones de la etapa en `aldia-demo` (sin semilla); `migration list --remote` coincide con local.

Pendientes que pasan a etapas siguientes:
- Etapa 3: edición de `indicadores` en el nivel 2 (políticas de escritura), compuertas N2 y N3, suspender y finalizar en `app.servicio_transicion`, y comparar `requisitos_dotacion` con la dotación real (`v_dotacion`).
- Las filas de una adenda siguen editables después de cargadas (no se congelan): evaluar un circuito de aprobación de adendas si hace falta.
- El archivo de un documento se adjunta solo mientras la fila es editable: después de aprobar N1 no se suman archivos al pliego.
