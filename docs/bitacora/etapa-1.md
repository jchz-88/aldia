# Bitácora · Etapa 1 · Núcleo y seguridad

Alcance: `docs/PLAN.md` §4, §5.1–5.2, §6 y §13 (Etapa 1).
Prueba de cierre: dos organizaciones de prueba no se ven entre sí (pgTAP); un usuario con dos perfiles en dos servicios ve lo correcto en cada uno.

## 09/12/2026

- Rama `etapa/1-nucleo` creada desde `main` (`2df7c0e`).
- Lectura del plan y del kit. Bloques de trabajo propuestos a JC: (1) base y permisos, (2) organización y servicios, (3) normas, (4) historial, notificaciones y configuración, (5) pantallas, (6) pruebas de cierre.
- Decisiones abiertas planteadas a JC antes de escribir la primera migración: alta de organizaciones, invitaciones, tipo de los perfiles y métodos de ingreso.
- JC eligió las opciones recomendadas: operador de AlDía crea organizaciones (D-007), invitaciones con tabla propia (D-008), perfiles y módulos como texto con CHECK (D-009), correo + enlace mágico (D-010).
- Migración `20261209203831_nucleo_base`: esquema `app`; tablas `organizaciones`, `usuarios` (trigger desde `auth.users`), `operadores_plataforma`, `membresias`, `contadores`, `servicios`, `equipos`, `asignaciones`, `perfil_permisos` (plantilla §6 con `organizacion_id` nulo, copiada al crear cada organización), `historial` y `config_cambios` (solo agregar). Funciones `app.puede`, `app.es_miembro`, `app.servicios_visibles`, `app.equipos_visibles`, `app.crear_organizacion`, `app.asignar` (delegación en cascada) y `app.revocar_asignacion`.
- `equipos.turno_id` queda para la Etapa 3 (todavía no existe `turnos`).
- Servicios: los crean Admin cuenta o Dirección de toda la organización; código `SRV-0001` por organización. El estado solo cambia dentro de una función de transición (trigger `app.proteger_estado`).
- Prueba `010_aislamiento_organizaciones` (30 casos): A no lee ninguna tabla con `organizacion_id` de B (se recorren todas, así que cada tabla nueva entra sola), no crea ni modifica nada de B; control positivo de que B ve lo suyo; usuario con PM en A1 y agente en A2 ve y puede lo correcto en cada uno (parte 2 de la prueba de cierre). En verde en local junto con `000_rls_en_todas`.
- **Errores resueltos:** ambigüedad de `prefijo` entre variable y columna en `app.siguiente_codigo` (`#variable_conflict use_column`); trigger de historial genérico leía `new.servicio_id` en `servicios` (ahora lee el registro como jsonb).
