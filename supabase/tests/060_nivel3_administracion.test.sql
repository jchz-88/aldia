-- Etapa 3 · Nivel 3: miembros (D-018), alcance por equipo y «lo propio», dotación real
-- contra exigida (v_dotacion), certificaciones con estado y evaluaciones de solo agregar.
-- Datos ficticios.
begin;
select plan(29);

create function pg_temp.como(usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
                    json_build_object('sub', usuario, 'role', 'authenticated')::text, true);
$$;

-- ---------------------------------------------------------------------------
-- Preparación (como postgres, con la marca de transición para armar el escenario)
-- ---------------------------------------------------------------------------

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f0', 'operador@prueba.test'),
  ('00000000-0000-0000-0000-0000000000e1', 'admin@prueba.test'),
  ('00000000-0000-0000-0000-0000000000e4', 'pm@prueba.test'),
  ('00000000-0000-0000-0000-0000000000e5', 'supervisor@prueba.test'),
  ('00000000-0000-0000-0000-0000000000e6', 'tl@prueba.test'),
  ('00000000-0000-0000-0000-0000000000e7', 'agente1@prueba.test'),
  ('00000000-0000-0000-0000-0000000000e8', 'agente2@prueba.test'),
  ('00000000-0000-0000-0000-0000000000e9', 'rrhh@prueba.test'),
  ('00000000-0000-0000-0000-0000000000ea', 'externo@prueba.test');
insert into public.operadores_plataforma (usuario_id) values ('00000000-0000-0000-0000-0000000000f0');

select pg_temp.como('00000000-0000-0000-0000-0000000000f0');
select set_config('test.org',
  app.crear_organizacion('Organización de prueba N3', null, '00000000-0000-0000-0000-0000000000e1')::text, true);
select pg_temp.como(null);

insert into public.membresias (usuario_id, organizacion_id)
select u, current_setting('test.org')::uuid
  from unnest(array['00000000-0000-0000-0000-0000000000e4', '00000000-0000-0000-0000-0000000000e5',
                    '00000000-0000-0000-0000-0000000000e6', '00000000-0000-0000-0000-0000000000e7',
                    '00000000-0000-0000-0000-0000000000e8', '00000000-0000-0000-0000-0000000000e9']::uuid[]) u;

select set_config('app.en_transicion', 'on', true);
insert into public.servicios (organizacion_id, nombre, cliente_nombre, estado)
values (current_setting('test.org')::uuid, 'Mesa ficticia N3', 'Cliente ficticio', 'en_construccion');
select set_config('test.srv', (select id::text from public.servicios where nombre = 'Mesa ficticia N3'), true);

insert into public.turnos (organizacion_id, servicio_id, nombre, dias, hora_desde, hora_hasta)
values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'Mañana', '{1,2,3,4,5}', '08:00', '14:00'),
       (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'Tarde', '{1,2,3,4,5}', '14:00', '20:00');
insert into public.equipos (organizacion_id, servicio_id, nombre, turno_id)
select organizacion_id, servicio_id, 'Equipo ' || lower(nombre), id from public.turnos
 where servicio_id = current_setting('test.srv')::uuid;
insert into public.puestos (organizacion_id, nombre)
values (current_setting('test.org')::uuid, 'Agente de mesa'), (current_setting('test.org')::uuid, 'Supervisor');
insert into public.competencias (organizacion_id, nombre)
values (current_setting('test.org')::uuid, 'Atención al usuario');

insert into public.documentos_contractuales (organizacion_id, servicio_id, tipo_doc, titulo)
values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'pliego', 'Pliego ficticio N3');
insert into public.obligaciones (organizacion_id, servicio_id, documento_id, tipo_obligacion, descripcion)
select organizacion_id, servicio_id, id, 'dotacion', 'Dotación mínima' from public.documentos_contractuales
 where servicio_id = current_setting('test.srv')::uuid;
insert into public.requisitos_dotacion (organizacion_id, servicio_id, obligacion_id, puesto_nombre, cantidad, puesto_id, turno_id)
select o.organizacion_id, o.servicio_id, o.id, x.puesto, x.cantidad,
       (select id from public.puestos p where p.nombre = x.puesto and p.organizacion_id = o.organizacion_id),
       (select id from public.turnos t where t.nombre = x.turno and t.servicio_id = o.servicio_id)
  from public.obligaciones o,
       (values ('Agente de mesa', 2, 'Mañana'), ('Agente de mesa', 1, 'Tarde'), ('Supervisor', 1, null)) as x(puesto, cantidad, turno)
 where o.servicio_id = current_setting('test.srv')::uuid;
select set_config('app.en_transicion', '', true);

insert into public.asignaciones (usuario_id, perfil, organizacion_id, servicio_id, equipo_id)
values ('00000000-0000-0000-0000-0000000000e4', 'pm', current_setting('test.org')::uuid, current_setting('test.srv')::uuid, null),
       ('00000000-0000-0000-0000-0000000000e5', 'supervisor', current_setting('test.org')::uuid, current_setting('test.srv')::uuid, null),
       ('00000000-0000-0000-0000-0000000000e6', 'tl', current_setting('test.org')::uuid, current_setting('test.srv')::uuid,
        (select id from public.equipos where nombre = 'Equipo mañana' and servicio_id = current_setting('test.srv')::uuid)),
       ('00000000-0000-0000-0000-0000000000e7', 'agente', current_setting('test.org')::uuid, current_setting('test.srv')::uuid, null),
       ('00000000-0000-0000-0000-0000000000e8', 'agente', current_setting('test.org')::uuid, current_setting('test.srv')::uuid, null),
       ('00000000-0000-0000-0000-0000000000e9', 'rrhh', current_setting('test.org')::uuid, null, null);

select set_config('test.manana', (select id::text from public.equipos where nombre = 'Equipo mañana' and servicio_id = current_setting('test.srv')::uuid), true);
select set_config('test.tarde', (select id::text from public.equipos where nombre = 'Equipo tarde' and servicio_id = current_setting('test.srv')::uuid), true);
select set_config('test.agente', (select id::text from public.puestos where nombre = 'Agente de mesa'), true);
select set_config('test.superv', (select id::text from public.puestos where nombre = 'Supervisor'), true);

-- ---------------------------------------------------------------------------
-- Nivel bloqueado hasta aprobar N2
-- ---------------------------------------------------------------------------

set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000e4');  -- PM
select throws_ok(
  $$ insert into public.miembros (organizacion_id, servicio_id, equipo_id, usuario_id, puesto_id)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, current_setting('test.manana')::uuid,
             '00000000-0000-0000-0000-0000000000e7', current_setting('test.agente')::uuid) $$,
  'P0001', 'Falta aprobar la construcción del servicio', 'Sin N2 aprobada no se arma el equipo');

reset role;
select set_config('app.en_transicion', 'on', true);
update public.servicios set estado = 'listo_operar' where id = current_setting('test.srv')::uuid;
select set_config('app.en_transicion', '', true);
set local role authenticated;

-- ---------------------------------------------------------------------------
-- Miembros
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-0000000000e4');
select lives_ok(
  $$ insert into public.miembros (organizacion_id, servicio_id, equipo_id, usuario_id, puesto_id, alias_herramienta)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, current_setting('test.manana')::uuid,
             '00000000-0000-0000-0000-0000000000e7', current_setting('test.agente')::uuid, 'agente1') $$,
  'El PM suma un agente al equipo de la mañana');
select throws_ok(
  $$ insert into public.miembros (organizacion_id, servicio_id, usuario_id)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, '00000000-0000-0000-0000-0000000000ea') $$,
  'P0001', 'La persona no es parte de la organización: invitala primero', 'Solo entran personas de la organización');
select throws_ok(
  $$ insert into public.miembros (organizacion_id, servicio_id, equipo_id, usuario_id)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, current_setting('test.tarde')::uuid,
             '00000000-0000-0000-0000-0000000000e7') $$,
  '23505', null, 'Una persona está una sola vez en el servicio');
select throws_ok(
  $$ insert into public.miembros (organizacion_id, servicio_id, equipo_id, usuario_id, puesto_id, alias_herramienta)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, current_setting('test.manana')::uuid,
             '00000000-0000-0000-0000-0000000000e5', current_setting('test.superv')::uuid, 'AGENTE1') $$,
  '23505', null, 'El alias en la herramienta de tickets no se repite en el servicio');
select lives_ok(
  $$ insert into public.miembros (organizacion_id, servicio_id, equipo_id, usuario_id, puesto_id, alias_herramienta)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, current_setting('test.manana')::uuid,
             '00000000-0000-0000-0000-0000000000e5', current_setting('test.superv')::uuid, 'supervisor') $$,
  'El PM suma al supervisor');
select throws_ok(
  $$ update public.miembros set usuario_id = '00000000-0000-0000-0000-0000000000e8'
      where usuario_id = '00000000-0000-0000-0000-0000000000e7' $$,
  'P0001', null, 'Un miembro no cambia de persona');

select pg_temp.como('00000000-0000-0000-0000-0000000000e5');  -- Supervisor: G en su servicio
select lives_ok(
  $$ insert into public.miembros (organizacion_id, servicio_id, equipo_id, usuario_id, puesto_id, coordinador_id)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, current_setting('test.tarde')::uuid,
             '00000000-0000-0000-0000-0000000000e8', current_setting('test.agente')::uuid, '00000000-0000-0000-0000-0000000000e5') $$,
  'El supervisor suma un agente a la tarde y queda como su coordinador');

select pg_temp.como('00000000-0000-0000-0000-0000000000e6');  -- TL de la mañana
select throws_ok(
  $$ insert into public.miembros (organizacion_id, servicio_id, usuario_id)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, '00000000-0000-0000-0000-0000000000e9') $$,
  '42501', null, 'El TL no arma el equipo');
select is((select count(*)::int from public.miembros), 2, 'El TL ve solo a los miembros de su equipo');

select pg_temp.como('00000000-0000-0000-0000-0000000000e8');  -- agente de la tarde
select is((select count(*)::int from public.miembros), 1, 'El agente se ve solo a sí mismo');
select is((select count(*)::int from public.v_dotacion), 0, 'El agente no ve la dotación del servicio');

-- ---------------------------------------------------------------------------
-- Dotación real contra exigida
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-0000000000e4');
select is(
  (select array_agg(puesto_nombre || ' ' || coalesce(turno_nombre, 'todo') || ' ' || real || '/' || exigida
                    order by puesto_nombre, turno_nombre nulls last)
     from public.v_dotacion),
  array['Agente de mesa Mañana 1/2', 'Agente de mesa Tarde 1/1', 'Supervisor todo 1/1'],
  'La dotación real se compara con la exigida por puesto y turno');
select is((select sum(faltante)::int from public.v_dotacion), 1, 'Falta un agente en la mañana');

update public.miembros set fecha_ingreso = current_date + 10 where usuario_id = '00000000-0000-0000-0000-0000000000e8';
select is((select real from public.v_dotacion where turno_nombre = 'Tarde'), 0,
  'Quien todavía no ingresó no cuenta en la dotación');

select pg_temp.como('00000000-0000-0000-0000-0000000000e6');
select is((select count(*)::int from public.v_dotacion), 3, 'El TL ve la dotación de todo el servicio');

-- ---------------------------------------------------------------------------
-- Certificaciones
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-0000000000e7');  -- agente de la mañana
select lives_ok(
  $$ insert into public.certificaciones_persona (organizacion_id, usuario_id, nombre, emisor, vence)
     values (current_setting('test.org')::uuid, '00000000-0000-0000-0000-0000000000e7', 'Gestión de servicios ficticia',
             'Instituto ficticio', current_date + 100) $$,
  'La persona carga su propia certificación');

select pg_temp.como('00000000-0000-0000-0000-0000000000e4');
insert into public.certificaciones_persona (organizacion_id, usuario_id, nombre, vence) values
  (current_setting('test.org')::uuid, '00000000-0000-0000-0000-0000000000e7', 'Seguridad ficticia', current_date - 1),
  (current_setting('test.org')::uuid, '00000000-0000-0000-0000-0000000000e7', 'Redes ficticia', current_date + 10),
  (current_setting('test.org')::uuid, '00000000-0000-0000-0000-0000000000e7', 'Idioma ficticio', null);
select is(
  (select array_agg(estado order by vence nulls last) from public.v_certificaciones),
  array['vencida', 'por_vencer', 'vigente', 'sin_vencimiento'],
  'Cada certificación muestra su estado según el vencimiento (aviso a 30 días)');

select pg_temp.como('00000000-0000-0000-0000-0000000000e1');  -- Admin cuenta ajusta el aviso
insert into public.parametros (organizacion_id, clave, valor_num)
values (current_setting('test.org')::uuid, 'dias_aviso_certificacion', 5);
select pg_temp.como('00000000-0000-0000-0000-0000000000e4');
select is((select estado from public.v_certificaciones where nombre = 'Redes ficticia'), 'vigente',
  'El aviso usa los días del parámetro de la organización');

select pg_temp.como('00000000-0000-0000-0000-0000000000e8');
select is((select count(*)::int from public.certificaciones_persona), 0,
  'Un agente no ve las certificaciones de otro');

select pg_temp.como('00000000-0000-0000-0000-0000000000e6');
select is((select count(*)::int from public.certificaciones_persona), 4,
  'El TL ve las certificaciones de su equipo');
select throws_ok(
  $$ insert into public.certificaciones_persona (organizacion_id, usuario_id, nombre)
     values (current_setting('test.org')::uuid, '00000000-0000-0000-0000-0000000000e7', 'Cargada por el TL') $$,
  '42501', null, 'El TL no carga certificaciones de otros');

select pg_temp.como('00000000-0000-0000-0000-0000000000e9');  -- RRHH de toda la organización
select lives_ok(
  $$ insert into public.certificaciones_persona (organizacion_id, usuario_id, nombre, vence)
     values (current_setting('test.org')::uuid, '00000000-0000-0000-0000-0000000000e8', 'Atención ficticia', '2027-12-31') $$,
  'RRHH carga certificaciones de cualquier persona');

-- ---------------------------------------------------------------------------
-- Evaluaciones de competencias (solo agregar)
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-0000000000e5');
select lives_ok(
  $$ insert into public.eval_competencias (organizacion_id, usuario_id, competencia_id, nivel_actual, comentario)
     select current_setting('test.org')::uuid, '00000000-0000-0000-0000-0000000000e7', id, 2, 'Buen trato, le falta manejo de reclamos'
       from public.competencias $$,
  'El supervisor evalúa una competencia');
select is((select evaluador_id from public.eval_competencias), '00000000-0000-0000-0000-0000000000e5'::uuid,
  'El evaluador es quien carga la evaluación');
select throws_ok(
  $$ insert into public.eval_competencias (organizacion_id, usuario_id, competencia_id, nivel_actual)
     select current_setting('test.org')::uuid, '00000000-0000-0000-0000-0000000000e5', id, 4 from public.competencias $$,
  'P0001', 'Nadie se evalúa a sí mismo', 'Nadie se evalúa a sí mismo');
select throws_ok(
  $$ update public.eval_competencias set nivel_actual = 4 $$,
  '42501', null, 'Una evaluación no se modifica');

select pg_temp.como('00000000-0000-0000-0000-0000000000e7');
select throws_ok(
  $$ insert into public.eval_competencias (organizacion_id, usuario_id, competencia_id, nivel_actual)
     select current_setting('test.org')::uuid, '00000000-0000-0000-0000-0000000000e8', id, 1 from public.competencias $$,
  '42501', null, 'Un agente no evalúa a otro');
select is((select count(*)::int from public.eval_competencias), 1, 'La persona ve su evaluación');

select * from finish();
rollback;
