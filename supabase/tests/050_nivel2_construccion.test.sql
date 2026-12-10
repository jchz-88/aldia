-- Etapa 3 · Nivel 2: permisos de la construcción, nivel bloqueado hasta N1, puestos y
-- competencias de la organización, mapeo de la dotación congelada (D-019), edición de
-- indicadores y circuito de las tareas del plan de transición. Datos ficticios.
begin;
select plan(29);

create function pg_temp.como(usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
                    json_build_object('sub', usuario, 'role', 'authenticated')::text, true);
$$;

create function pg_temp.filas_afectadas(sentencia text) returns int language plpgsql as $$
declare n int;
begin
  execute sentencia;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------------------------------------------------------------------------
-- Preparación: organización, perfiles y un servicio con la definición cargada
-- ---------------------------------------------------------------------------

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f0', 'operador@prueba.test'),
  ('00000000-0000-0000-0000-0000000000d1', 'admin@prueba.test'),
  ('00000000-0000-0000-0000-0000000000d2', 'direccion@prueba.test'),
  ('00000000-0000-0000-0000-0000000000d3', 'administracion@prueba.test'),
  ('00000000-0000-0000-0000-0000000000d4', 'pm@prueba.test'),
  ('00000000-0000-0000-0000-0000000000d5', 'agente@prueba.test'),
  ('00000000-0000-0000-0000-0000000000d6', 'rrhh@prueba.test');
insert into public.operadores_plataforma (usuario_id) values ('00000000-0000-0000-0000-0000000000f0');

select pg_temp.como('00000000-0000-0000-0000-0000000000f0');
select set_config('test.org',
  app.crear_organizacion('Organización de prueba N2', null, '00000000-0000-0000-0000-0000000000d1')::text, true);
insert into public.membresias (usuario_id, organizacion_id)
select u, current_setting('test.org')::uuid
  from unnest(array['00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000d3',
                    '00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-0000000000d5',
                    '00000000-0000-0000-0000-0000000000d6']::uuid[]) u;

set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000d1');
insert into public.servicios (organizacion_id, nombre, cliente_nombre)
values (current_setting('test.org')::uuid, 'Mesa ficticia N2', 'Cliente ficticio');
select set_config('test.srv', (select id::text from public.servicios where nombre = 'Mesa ficticia N2'), true);
select app.asignar('00000000-0000-0000-0000-0000000000d2', 'direccion', current_setting('test.org')::uuid);
select app.asignar('00000000-0000-0000-0000-0000000000d3', 'administracion', current_setting('test.org')::uuid);
select app.asignar('00000000-0000-0000-0000-0000000000d4', 'pm', current_setting('test.org')::uuid, current_setting('test.srv')::uuid);
select app.asignar('00000000-0000-0000-0000-0000000000d5', 'agente', current_setting('test.org')::uuid, current_setting('test.srv')::uuid);
select app.asignar('00000000-0000-0000-0000-0000000000d6', 'rrhh', current_setting('test.org')::uuid);

select pg_temp.como('00000000-0000-0000-0000-0000000000d3');
insert into public.documentos_contractuales (organizacion_id, servicio_id, tipo_doc, titulo)
values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'pliego', 'Pliego ficticio N2');
insert into public.obligaciones (organizacion_id, servicio_id, documento_id, tipo_obligacion, descripcion)
select organizacion_id, servicio_id, id, 'ans', 'Resolver en plazo' from public.documentos_contractuales
 where servicio_id = current_setting('test.srv')::uuid;
insert into public.ans (organizacion_id, servicio_id, obligacion_id, nombre, metrica, meta, sentido, unidad)
select organizacion_id, servicio_id, id, 'Resueltos en plazo', '% resueltos en plazo', 90, 'mayor_igual', '%'
  from public.obligaciones where servicio_id = current_setting('test.srv')::uuid;
insert into public.requisitos_dotacion (organizacion_id, servicio_id, obligacion_id, puesto_nombre, cantidad, turno)
select organizacion_id, servicio_id, id, 'Agente de mesa', 3, 'Mañana'
  from public.obligaciones where servicio_id = current_setting('test.srv')::uuid;

-- ---------------------------------------------------------------------------
-- Nivel bloqueado hasta aprobar N1
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-0000000000d4');  -- PM
select throws_ok(
  $$ insert into public.turnos (organizacion_id, servicio_id, nombre, dias, hora_desde, hora_hasta)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'Mañana', '{1,2,3,4,5}', '08:00', '14:00') $$,
  'P0001', 'Falta aprobar la definición del servicio', 'Sin N1 aprobada el nivel 2 no se edita');
select is(app.motivo_nivel2_bloqueado(current_setting('test.srv')::uuid), 'Falta aprobar la definición del servicio',
  'La app recibe el motivo del candado');

select pg_temp.como('00000000-0000-0000-0000-0000000000d3');
select app.servicio_transicion(current_setting('test.srv')::uuid, 'enviar_revision');
select pg_temp.como('00000000-0000-0000-0000-0000000000d2');
select app.servicio_transicion(current_setting('test.srv')::uuid, 'aprobar_n1');

-- ---------------------------------------------------------------------------
-- Turnos y equipos
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-0000000000d4');
select is(app.motivo_nivel2_bloqueado(current_setting('test.srv')::uuid), null, 'Con N1 aprobada el nivel 2 se abre');
select lives_ok(
  $$ insert into public.turnos (organizacion_id, servicio_id, nombre, dias, hora_desde, hora_hasta)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'Mañana', '{1,2,3,4,5}', '08:00', '14:00'),
            (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'Noche', '{1,2,3,4,5,6,7}', '22:00', '06:00') $$,
  'El PM carga turnos (uno cruza la medianoche)');
select set_config('test.turno', (select id::text from public.turnos where nombre = 'Mañana'), true);
select throws_ok(
  $$ insert into public.turnos (organizacion_id, servicio_id, nombre, dias, hora_desde, hora_hasta)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'Raro', '{0,8}', '08:00', '14:00') $$,
  '23514', null, 'Los días van de 1 (lunes) a 7 (domingo)');
select ok((select count(*) from public.historial where entidad = 'turnos' and accion = 'alta') = 2,
  'El alta de los turnos queda en el historial');

insert into public.equipos (organizacion_id, servicio_id, nombre)
values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'Equipo mañana');
select is(pg_temp.filas_afectadas(
  $$ update public.equipos set turno_id = current_setting('test.turno')::uuid where nombre = 'Equipo mañana' $$),
  1, 'El PM asigna el turno al equipo');

select pg_temp.como('00000000-0000-0000-0000-0000000000d5');  -- agente
select throws_ok(
  $$ insert into public.turnos (organizacion_id, servicio_id, nombre, dias, hora_desde, hora_hasta)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'Tarde', '{1}', '14:00', '20:00') $$,
  '42501', null, 'El agente no carga turnos');
select is((select count(*)::int from public.turnos), 2, 'El agente ve los turnos de su servicio');

-- ---------------------------------------------------------------------------
-- Puestos y competencias (de la organización)
-- ---------------------------------------------------------------------------

select throws_ok(
  $$ insert into public.puestos (organizacion_id, nombre) values (current_setting('test.org')::uuid, 'Intruso') $$,
  '42501', null, 'El agente no crea puestos');

select pg_temp.como('00000000-0000-0000-0000-0000000000d4');
select lives_ok(
  $$ insert into public.puestos (organizacion_id, nombre, mision)
     values (current_setting('test.org')::uuid, 'Agente de mesa', 'Atender y resolver los pedidos de primer nivel') $$,
  'El PM de un servicio crea puestos de la organización');
select set_config('test.puesto', (select id::text from public.puestos where nombre = 'Agente de mesa'), true);
select throws_ok(
  $$ insert into public.puestos (organizacion_id, nombre) values (current_setting('test.org')::uuid, 'agente de MESA') $$,
  '23505', null, 'No hay dos puestos activos con el mismo nombre');

select pg_temp.como('00000000-0000-0000-0000-0000000000d6');  -- RRHH
select lives_ok(
  $$ insert into public.competencias (organizacion_id, nombre, categoria, niveles_descriptos)
     values (current_setting('test.org')::uuid, 'Atención al usuario', 'Blanda',
             '{"1": "Sigue el guion", "2": "Adapta el tono", "3": "Maneja reclamos", "4": "Enseña a otros"}') $$,
  'RRHH crea competencias');
select set_config('test.comp', (select id::text from public.competencias where nombre = 'Atención al usuario'), true);
select throws_ok(
  $$ insert into public.puesto_competencias (organizacion_id, puesto_id, competencia_id, nivel_requerido)
     values (current_setting('test.org')::uuid, current_setting('test.puesto')::uuid, current_setting('test.comp')::uuid, 5) $$,
  '23514', null, 'La escala de niveles va de 1 a 4');
select lives_ok(
  $$ insert into public.puesto_competencias (organizacion_id, puesto_id, competencia_id, nivel_requerido, critica)
     values (current_setting('test.org')::uuid, current_setting('test.puesto')::uuid, current_setting('test.comp')::uuid, 3, true) $$,
  'RRHH fija el nivel requerido para el puesto');

-- ---------------------------------------------------------------------------
-- Mapeo de la dotación exigida (D-019)
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-0000000000d3');  -- Administración: sin nivel 2
select throws_ok(
  $$ update public.requisitos_dotacion set puesto_id = current_setting('test.puesto')::uuid $$,
  '42501', 'No podés mapear la dotación de este servicio',
  'Administración no mapea la dotación (no gestiona el nivel 2)');

select pg_temp.como('00000000-0000-0000-0000-0000000000d4');
select is(pg_temp.filas_afectadas(
  $$ update public.requisitos_dotacion
        set puesto_id = current_setting('test.puesto')::uuid, turno_id = current_setting('test.turno')::uuid $$),
  1, 'El PM mapea la dotación congelada a puesto y turno');
select throws_ok(
  $$ update public.requisitos_dotacion set cantidad = 2 $$,
  '42501', null, 'El PM no cambia la cantidad exigida');
select is((select cantidad from public.requisitos_dotacion), 3, 'La dotación aprobada sigue igual');

-- ---------------------------------------------------------------------------
-- Indicadores
-- ---------------------------------------------------------------------------

select lives_ok(
  $$ update public.indicadores
        set formula = 'Resueltos en plazo / resueltos del mes', umbral_alerta = 92,
            responsable_id = '00000000-0000-0000-0000-0000000000d4' $$,
  'El PM completa fórmula, umbral y responsable del indicador generado');
select throws_ok(
  $$ update public.indicadores set meta = 80 $$,
  'P0001', 'Meta, sentido y unidad vienen del ANS del contrato: se cambian con una adenda',
  'La meta de un indicador del contrato no se toca');
select lives_ok(
  $$ insert into public.indicadores (organizacion_id, servicio_id, nombre, unidad, frecuencia, meta, sentido, fuente)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'Reaperturas', '%', 'mensual', 5,
             'menor_igual', 'importacion') $$,
  'El PM crea un indicador propio');
select throws_ok(
  $$ insert into public.indicadores (organizacion_id, servicio_id, ans_id, nombre)
     select organizacion_id, servicio_id, id, 'Duplicado' from public.ans $$,
  '42501', null, 'Por la API no se crean indicadores atados a un ANS');

select pg_temp.como('00000000-0000-0000-0000-0000000000d5');
select is((select count(*)::int from public.indicadores), 0, 'El agente no ve los indicadores');

-- ---------------------------------------------------------------------------
-- Plan de transición
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-0000000000d4');
select throws_ok(
  $$ insert into public.plan_transicion (organizacion_id, servicio_id, titulo, estado)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'Atajo', 'hecha') $$,
  'P0001', null, 'Una tarea nace pendiente');
insert into public.plan_transicion (organizacion_id, servicio_id, titulo, responsable_id, fecha_limite)
values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'Configurar la cola de teléfono',
        '00000000-0000-0000-0000-0000000000d5', '2027-01-15');
select set_config('test.tarea', (select id::text from public.plan_transicion where titulo like 'Configurar%'), true);
select throws_ok(
  $$ update public.plan_transicion set estado = 'hecha' where id = current_setting('test.tarea')::uuid $$,
  'P0001', null, 'El estado de la tarea no cambia con un update directo');

select pg_temp.como('00000000-0000-0000-0000-0000000000d5');  -- el agente es el responsable
select lives_ok(
  $$ select app.tarea_transicion(current_setting('test.tarea')::uuid, 'en_curso', 'Arranco hoy') $$,
  'El responsable pasa su tarea a En curso');
select pg_temp.como('00000000-0000-0000-0000-0000000000d4');
select is(
  (select estado_anterior || '→' || estado_nuevo from public.historial
    where entidad = 'plan_transicion' and accion = 'transicion'),
  'pendiente→en_curso', 'La transición queda en el historial');
select pg_temp.como('00000000-0000-0000-0000-0000000000d5');
select is(pg_temp.filas_afectadas(
  $$ update public.plan_transicion set titulo = 'Cambiado' where id = current_setting('test.tarea')::uuid $$),
  0, 'El responsable no edita la tarea, solo la mueve');

select * from finish();
rollback;
