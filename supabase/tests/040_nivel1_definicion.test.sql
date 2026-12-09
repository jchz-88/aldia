-- Etapa 2 · Nivel 1: permisos de la definición, circuito hasta la compuerta N1 (D-013),
-- indicadores generados (D-012) y cambios solo por adenda (D-014). Datos ficticios.
begin;
select plan(37);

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
-- Preparación
-- ---------------------------------------------------------------------------

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f0', 'operador@prueba.test'),
  ('00000000-0000-0000-0000-0000000000c1', 'admin@prueba.test'),
  ('00000000-0000-0000-0000-0000000000c2', 'direccion@prueba.test'),
  ('00000000-0000-0000-0000-0000000000c3', 'administracion@prueba.test'),
  ('00000000-0000-0000-0000-0000000000c4', 'pm@prueba.test'),
  ('00000000-0000-0000-0000-0000000000c5', 'agente@prueba.test');
update public.usuarios set nombre = 'Dora Dirección' where id = '00000000-0000-0000-0000-0000000000c2';
insert into public.operadores_plataforma (usuario_id) values ('00000000-0000-0000-0000-0000000000f0');

select pg_temp.como('00000000-0000-0000-0000-0000000000f0');
select set_config('test.org',
  app.crear_organizacion('Organización de prueba N1', null, '00000000-0000-0000-0000-0000000000c1')::text, true);
insert into public.membresias (usuario_id, organizacion_id)
select u, current_setting('test.org')::uuid
  from unnest(array['00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000c3',
                    '00000000-0000-0000-0000-0000000000c4', '00000000-0000-0000-0000-0000000000c5']::uuid[]) u;

set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000c1');
insert into public.servicios (organizacion_id, nombre, cliente_nombre)
values (current_setting('test.org')::uuid, 'Mesa ficticia', 'Cliente ficticio');
select set_config('test.srv', (select id::text from public.servicios where nombre = 'Mesa ficticia'), true);
select app.asignar('00000000-0000-0000-0000-0000000000c2', 'direccion', current_setting('test.org')::uuid);
select app.asignar('00000000-0000-0000-0000-0000000000c3', 'administracion', current_setting('test.org')::uuid);
select app.asignar('00000000-0000-0000-0000-0000000000c4', 'pm', current_setting('test.org')::uuid, current_setting('test.srv')::uuid);
select app.asignar('00000000-0000-0000-0000-0000000000c5', 'agente', current_setting('test.org')::uuid, current_setting('test.srv')::uuid);

-- ---------------------------------------------------------------------------
-- Permisos de carga
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-0000000000c4');  -- PM: ve, no carga
select throws_ok(
  $$ insert into public.documentos_contractuales (organizacion_id, servicio_id, tipo_doc, titulo)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'pliego', 'Pliego') $$,
  '42501', null, 'El PM no carga documentos contractuales (V en nivel 1)');

select pg_temp.como('00000000-0000-0000-0000-0000000000c3');  -- Administración: gestiona
select throws_ok(
  $$ select app.servicio_transicion(current_setting('test.srv')::uuid, 'enviar_revision') $$,
  'P0001', 'Cargá el pliego o el contrato antes de enviar', 'No se envía sin pliego ni contrato');

select lives_ok(
  $$ insert into public.documentos_contractuales (organizacion_id, servicio_id, tipo_doc, titulo, numero, vigencia_desde)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'pliego',
             'Pliego de bases ficticio', 'LP-01/2027', '2027-01-01') $$,
  'Administración carga el pliego');
select set_config('test.doc', (select id::text from public.documentos_contractuales where numero = 'LP-01/2027'), true);

select throws_ok(
  $$ select app.servicio_transicion(current_setting('test.srv')::uuid, 'enviar_revision') $$,
  'P0001', 'Cargá al menos una obligación antes de enviar', 'No se envía sin obligaciones');

insert into public.obligaciones (organizacion_id, servicio_id, documento_id, tipo_obligacion, descripcion, referencia)
values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, current_setting('test.doc')::uuid,
        'ans', 'Resolver los incidentes dentro del plazo', 'Anexo II, 3.1'),
       (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, current_setting('test.doc')::uuid,
        'dotacion', 'Mesa con seis agentes por turno', 'Anexo II, 4');
select set_config('test.obl_ans', (select id::text from public.obligaciones where tipo_obligacion = 'ans'), true);
select set_config('test.obl_dot', (select id::text from public.obligaciones where tipo_obligacion = 'dotacion'), true);
select is((select codigo from public.obligaciones where id = current_setting('test.obl_ans')::uuid), 'OBL-0001',
  'La obligación recibe su código');

insert into public.ans (organizacion_id, servicio_id, obligacion_id, nombre, metrica, prioridad, meta, sentido, unidad)
values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, current_setting('test.obl_ans')::uuid,
        'Resueltos en plazo P1', '% resueltos en plazo', 'P1 · Crítica', 95, 'mayor_igual', '%'),
       (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, current_setting('test.obl_ans')::uuid,
        'Satisfacción mensual', 'Satisfacción', null, 4, 'mayor_igual', 'puntos');
insert into public.requisitos_dotacion (organizacion_id, servicio_id, obligacion_id, puesto_nombre, cantidad, turno)
values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, current_setting('test.obl_dot')::uuid,
        'Agente de primer nivel', 6, 'Mañana');

select lives_ok(
  $$ update public.servicios set cliente_area = 'Sistemas' where id = current_setting('test.srv')::uuid $$,
  'Administración edita la ficha del servicio en borrador');

select pg_temp.como('00000000-0000-0000-0000-0000000000c5');  -- Agente: no ve el nivel 1
select is((select count(*)::int from public.obligaciones), 0, 'El agente no ve las obligaciones del contrato');
select is((select count(*)::int from public.documentos_contractuales), 0, 'El agente no ve los documentos contractuales');

select pg_temp.como('00000000-0000-0000-0000-0000000000c4');
select is((select count(*)::int from public.ans), 2, 'El PM ve los ANS');

-- ---------------------------------------------------------------------------
-- Envío a revisión
-- ---------------------------------------------------------------------------

select throws_ok(
  $$ select app.servicio_transicion(current_setting('test.srv')::uuid, 'enviar_revision') $$,
  '42501', null, 'El PM no envía la definición a revisión');

select pg_temp.como('00000000-0000-0000-0000-0000000000c3');
select is(app.servicio_transicion(current_setting('test.srv')::uuid, 'enviar_revision', 'Lista para revisar'),
  'definicion_revision', 'Administración envía la definición a revisión');
select is((select count(*)::int from public.aprobaciones where resultado = 'pendiente' and compuerta = 'N1'), 1,
  'Queda un pedido N1 pendiente');
select throws_ok(
  $$ update public.obligaciones set descripcion = 'Otra' where id = current_setting('test.obl_ans')::uuid $$,
  'P0001', 'La definición está en revisión: esperá la decisión de Dirección', 'En revisión no se edita la definición');
select is(pg_temp.filas_afectadas(
  $$ update public.servicios set cliente_area = 'Otra' where id = current_setting('test.srv')::uuid $$),
  0, 'En revisión Administración ya no edita la ficha');
select throws_ok(
  $$ select app.servicio_transicion(current_setting('test.srv')::uuid, 'aprobar_n1') $$,
  '42501', null, 'Administración no aprueba la compuerta N1');

select pg_temp.como('00000000-0000-0000-0000-0000000000c2');
select is((select count(*)::int from public.notificaciones where tipo = 'compuerta_solicitada'), 1,
  'Dirección recibe el aviso de aprobación pendiente');

-- ---------------------------------------------------------------------------
-- Observación (D-013)
-- ---------------------------------------------------------------------------

select throws_ok(
  $$ select app.servicio_transicion(current_setting('test.srv')::uuid, 'observar_n1', '  ') $$,
  'P0001', null, 'Observar exige comentario');
select is(app.servicio_transicion(current_setting('test.srv')::uuid, 'observar_n1', 'Falta la penalidad del ANS P1'),
  'borrador', 'Dirección observa y el servicio vuelve a Borrador');
select is((select resultado from public.aprobaciones where compuerta = 'N1' order by solicitado_en limit 1), 'observada',
  'La ronda queda registrada como observada');

select pg_temp.como('00000000-0000-0000-0000-0000000000c3');
select is((select count(*)::int from public.notificaciones where tipo = 'compuerta_observada'), 1,
  'Quien pidió la aprobación recibe la observación');
select lives_ok(
  $$ update public.ans set regla_penalidad = 'Descuento según el anexo de penalidades'
      where nombre = 'Resueltos en plazo P1' $$,
  'De vuelta en Borrador se corrige');
select is(app.servicio_transicion(current_setting('test.srv')::uuid, 'enviar_revision'), 'definicion_revision',
  'Y se vuelve a enviar');

-- ---------------------------------------------------------------------------
-- Aprobación N1: indicadores y congelamiento (D-012, D-014)
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-0000000000c2');
select is(app.servicio_transicion(current_setting('test.srv')::uuid, 'aprobar_n1'), 'en_construccion',
  'Dirección aprueba N1 y el servicio pasa a En construcción');
select is((select count(*)::int from public.indicadores where servicio_id = current_setting('test.srv')::uuid), 2,
  'Se genera un indicador por ANS');
select is((select fuente from public.indicadores where nombre = 'Satisfacción mensual'), 'manual',
  'La satisfacción se carga a mano');
select is((select count(*)::int from public.aprobaciones where compuerta = 'N1'), 2,
  'Quedan las dos rondas de N1');
select ok((select bool_and(congelado) from public.obligaciones where servicio_id = current_setting('test.srv')::uuid),
  'Las obligaciones aprobadas quedan congeladas');
select is((select detalle ->> 'indicadores_generados' from public.historial
            where entidad = 'servicios' and accion = 'aprobar_n1'), '2',
  'El historial registra la aprobación con los indicadores generados');

select pg_temp.como('00000000-0000-0000-0000-0000000000c3');
select throws_ok(
  $$ update public.ans set meta = 90 where nombre = 'Resueltos en plazo P1' $$,
  'P0001', 'Esto ya lo aprobó Dirección: los cambios entran con una adenda', 'Lo aprobado no se edita');
select throws_ok(
  $$ insert into public.obligaciones (organizacion_id, servicio_id, documento_id, tipo_obligacion, descripcion)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, current_setting('test.doc')::uuid,
             'canal', 'Atención por chat') $$,
  'P0001', 'La definición ya está aprobada: cargá una adenda para sumar cambios', 'Sin adenda no se suman obligaciones');
select throws_ok(
  $$ select app.servicio_transicion(current_setting('test.srv')::uuid, 'enviar_revision') $$,
  'P0001', null, 'No se reenvía a revisión un servicio aprobado');

-- ---------------------------------------------------------------------------
-- Adenda
-- ---------------------------------------------------------------------------

select throws_ok(
  $$ insert into public.documentos_contractuales (organizacion_id, servicio_id, tipo_doc, titulo)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'adenda', 'Adenda sin fecha') $$,
  'P0001', 'Lo que trae una adenda necesita fecha de vigencia desde', 'La adenda necesita vigencia');
insert into public.documentos_contractuales (organizacion_id, servicio_id, tipo_doc, titulo, numero, vigencia_desde)
values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'adenda', 'Adenda 1 ficticia', 'AD-1', '2027-06-01');
select lives_ok(
  $$ insert into public.obligaciones (organizacion_id, servicio_id, documento_id, tipo_obligacion, descripcion, vigencia_desde)
     select current_setting('test.org')::uuid, current_setting('test.srv')::uuid, id, 'ans',
            'Responder el chat en menos de dos minutos', '2027-06-01'
       from public.documentos_contractuales where numero = 'AD-1' $$,
  'La adenda suma una obligación con vigencia');
select lives_ok(
  $$ insert into public.ans (organizacion_id, servicio_id, obligacion_id, nombre, metrica, meta, sentido, unidad)
     select organizacion_id, servicio_id, id, 'Primera respuesta en chat', 'Tiempo de primera respuesta', 2, 'menor_igual', 'min'
       from public.obligaciones where descripcion like 'Responder el chat%' $$,
  'Y un ANS nuevo');

select pg_temp.como('00000000-0000-0000-0000-0000000000c4');
select is((select count(*)::int from public.indicadores where servicio_id = current_setting('test.srv')::uuid), 3,
  'El ANS de la adenda genera su indicador en el momento');
select is((select estado from public.servicios where id = current_setting('test.srv')::uuid), 'en_construccion',
  'La adenda no reabre la compuerta');

select throws_ok(
  $$ insert into public.aprobaciones (organizacion_id, servicio_id, compuerta)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'N1') $$,
  '42501', null, 'Las aprobaciones solo las escribe la función');

select * from finish();
rollback;
