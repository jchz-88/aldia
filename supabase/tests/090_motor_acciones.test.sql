-- Etapa 4 · Motor de acciones. Recorre la prueba de cierre: un evento del agente pasa por
-- clasificación, acción, análisis, plan, ejecución, una verificación no eficaz (reapertura,
-- ronda 2) y el cierre eficaz, con historial completo. Suma reglas de permisos (D-032),
-- gravedad (D-033), Mis pendientes, enlaces directos y la cola de correo. Datos ficticios.
begin;
select plan(59);

create function pg_temp.como(usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
                    json_build_object('sub', usuario, 'role', 'authenticated')::text, true);
$$;

-- ---------------------------------------------------------------------------
-- Preparación
-- ---------------------------------------------------------------------------

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f0', 'operador@prueba.test'),
  ('00000000-0000-0000-0000-000000000091', 'admin@prueba.test'),
  ('00000000-0000-0000-0000-000000000092', 'pm@prueba.test'),
  ('00000000-0000-0000-0000-000000000093', 'tl@prueba.test'),
  ('00000000-0000-0000-0000-000000000094', 'agente@prueba.test'),
  ('00000000-0000-0000-0000-000000000095', 'calidad1@prueba.test'),
  ('00000000-0000-0000-0000-000000000096', 'calidad2@prueba.test'),
  ('00000000-0000-0000-0000-000000000097', 'dueno@prueba.test'),
  ('00000000-0000-0000-0000-000000000098', 'agente2@prueba.test');
update public.usuarios set nombre = 'Tomás TL' where id = '00000000-0000-0000-0000-000000000093';
update public.usuarios set nombre = 'Ana Agente' where id = '00000000-0000-0000-0000-000000000094';
insert into public.operadores_plataforma (usuario_id) values ('00000000-0000-0000-0000-0000000000f0');

select pg_temp.como('00000000-0000-0000-0000-0000000000f0');
select set_config('test.org',
  app.crear_organizacion('Organización de prueba motor', null, '00000000-0000-0000-0000-000000000091')::text, true);
insert into public.membresias (usuario_id, organizacion_id)
select u, current_setting('test.org')::uuid
  from unnest(array['00000000-0000-0000-0000-000000000092', '00000000-0000-0000-0000-000000000093',
                    '00000000-0000-0000-0000-000000000094', '00000000-0000-0000-0000-000000000095',
                    '00000000-0000-0000-0000-000000000096', '00000000-0000-0000-0000-000000000097',
                    '00000000-0000-0000-0000-000000000098']::uuid[]) u;

set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-000000000091');
insert into public.servicios (organizacion_id, nombre, cliente_nombre)
values (current_setting('test.org')::uuid, 'Mesa ficticia motor', 'Cliente ficticio');
select set_config('test.srv', (select id::text from public.servicios where nombre = 'Mesa ficticia motor'), true);
select app.asignar('00000000-0000-0000-0000-000000000092', 'pm', current_setting('test.org')::uuid, current_setting('test.srv')::uuid);
select app.asignar('00000000-0000-0000-0000-000000000093', 'tl', current_setting('test.org')::uuid, current_setting('test.srv')::uuid);
select app.asignar('00000000-0000-0000-0000-000000000094', 'agente', current_setting('test.org')::uuid, current_setting('test.srv')::uuid);
select app.asignar('00000000-0000-0000-0000-000000000098', 'agente', current_setting('test.org')::uuid, current_setting('test.srv')::uuid);
select app.asignar('00000000-0000-0000-0000-000000000095', 'calidad', current_setting('test.org')::uuid);
select app.asignar('00000000-0000-0000-0000-000000000096', 'calidad', current_setting('test.org')::uuid);
select app.asignar('00000000-0000-0000-0000-000000000097', 'dueno_sgc', current_setting('test.org')::uuid);

-- ---------------------------------------------------------------------------
-- 1. El agente registra un evento (alta rápida)
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-000000000094');
select lives_ok(
  $$ insert into public.eventos (organizacion_id, servicio_id, tipo_evento, descripcion, ticket)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'Queja del cliente',
             'Un usuario esperó dos días la respuesta de un pedido urgente', 'TK-1001') $$,
  'El agente registra un evento');
select set_config('test.evt', (select id::text from public.eventos where ticket = 'TK-1001'), true);
select is((select codigo || ' ' || estado from public.eventos where id = current_setting('test.evt')::uuid),
  'EVT-0001 registrado', 'El evento nace registrado y con código');
select is((select reportado_por from public.eventos where id = current_setting('test.evt')::uuid),
  '00000000-0000-0000-0000-000000000094'::uuid, 'Queda registrado quién lo reportó');
select throws_ok(
  $$ insert into public.eventos (organizacion_id, servicio_id, tipo_evento, descripcion, gravedad)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'Queja del cliente', 'Otro', 'baja') $$,
  'P0001', null, 'El agente no clasifica al registrar');
select throws_ok(
  $$ select app.evento_transicion(current_setting('test.evt')::uuid, 'clasificar',
       '{"clasificacion": "No conformidad", "gravedad": "alta"}') $$,
  '42501', null, 'El agente no clasifica eventos');

select pg_temp.como('00000000-0000-0000-0000-000000000092');
insert into public.eventos (organizacion_id, servicio_id, tipo_evento, descripcion, ticket)
values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'Error operativo',
        'La planilla de guardias no estaba publicada', 'TK-1002');
select set_config('test.evt2', (select id::text from public.eventos where ticket = 'TK-1002'), true);

select pg_temp.como('00000000-0000-0000-0000-000000000094');
select is((select count(*)::int from public.eventos), 1, 'El agente ve solo los eventos que reportó');

select pg_temp.como('00000000-0000-0000-0000-000000000092');
select is((select count(*)::int from public.notificaciones
            where tipo = 'evento_nuevo' and ref_id = current_setting('test.evt')::uuid
              and usuario_id = '00000000-0000-0000-0000-000000000092'), 1,
  'El PM recibe el aviso del evento nuevo');

-- ---------------------------------------------------------------------------
-- 2. El PM clasifica (gravedad alta exige acción, D-033) y crea la acción
-- ---------------------------------------------------------------------------

select throws_ok(
  $$ select app.evento_transicion(current_setting('test.evt')::uuid, 'clasificar',
       '{"clasificacion": "No conformidad", "gravedad": "gravisima"}') $$,
  'P0001', null, 'La gravedad tiene cuatro niveles fijos');
select is(app.evento_transicion(current_setting('test.evt')::uuid, 'clasificar',
            '{"clasificacion": "No conformidad", "gravedad": "alta", "requiere_accion": false}'),
  'clasificado', 'El PM clasifica el evento');
select ok((select requiere_accion from public.eventos where id = current_setting('test.evt')::uuid),
  'Gravedad alta: requiere acción aunque se diga que no');
select throws_ok(
  $$ select app.evento_transicion(current_setting('test.evt')::uuid, 'cerrar_sin_accion', '{"motivo": "No hace falta"}') $$,
  'P0001', null, 'Un evento de gravedad alta no se cierra sin acción');
select throws_ok(
  $$ update public.eventos set estado = 'con_accion' where id = current_setting('test.evt')::uuid $$,
  'P0001', null, 'El estado del evento no cambia con un update directo');
select set_config('test.acc', app.evento_transicion(current_setting('test.evt')::uuid, 'crear_accion',
  '{"titulo": "Respuestas urgentes fuera de plazo", "responsable_id": "00000000-0000-0000-0000-000000000093"}'), true);
select is((select estado || ' ' || accion_id::text from public.eventos where id = current_setting('test.evt')::uuid),
  'con_accion ' || current_setting('test.acc'), 'El evento queda con su acción');
select is((select codigo || ' ' || estado || ' ' || origen || ' ' || ronda from public.acciones
            where id = current_setting('test.acc')::uuid),
  'ACC-0001 abierta evento 1', 'La acción nace abierta, con código y origen en el evento');

select pg_temp.como('00000000-0000-0000-0000-000000000094');
select is((select count(*)::int from public.notificaciones where tipo = 'evento_resuelto'), 1,
  'El agente se entera de que su evento tiene acción');
select is((select count(*)::int from public.acciones), 1, 'El agente ve la acción de su evento');

-- Un evento de gravedad baja se puede cerrar sin acción, con motivo.
select pg_temp.como('00000000-0000-0000-0000-000000000092');
select app.evento_transicion(current_setting('test.evt2')::uuid, 'clasificar',
  '{"clasificacion": "Observación", "gravedad": "baja"}');
select throws_ok(
  $$ select app.evento_transicion(current_setting('test.evt2')::uuid, 'cerrar_sin_accion') $$,
  'P0001', null, 'Cerrar sin acción pide motivo');
select is(app.evento_transicion(current_setting('test.evt2')::uuid, 'cerrar_sin_accion',
            '{"motivo": "Se publicó en el momento"}'),
  'cerrado_sin_accion', 'Un evento de gravedad baja se cierra sin acción');

-- ---------------------------------------------------------------------------
-- 3. El responsable analiza y arma el plan
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-000000000093');
select is((select count(*)::int from public.notificaciones
            where tipo = 'accion_asignada' and usuario_id = '00000000-0000-0000-0000-000000000093'), 1,
  'El TL recibe el aviso de la acción asignada');
select ok((select count(*) from app.personas_servicio(current_setting('test.srv')::uuid)
            where id = '00000000-0000-0000-0000-000000000094') = 1,
  'El TL elige al agente del servicio como responsable de una tarea');
select is(app.accion_transicion(current_setting('test.acc')::uuid, 'iniciar_analisis'), 'en_analisis',
  'El responsable inicia el análisis');
select throws_ok(
  $$ select app.accion_transicion(current_setting('test.acc')::uuid, 'pasar_a_ejecucion') $$,
  'P0001', null, 'Sin análisis ni plan no pasa a ejecución');
select lives_ok(
  $$ update public.acciones
        set metodo_analisis = 'cinco_porques',
            analisis = '{"porques": ["No se priorizó", "No había regla de urgencia", "El pliego no la pedía"]}',
            causa_raiz = 'No existe una regla de priorización de pedidos urgentes',
            fecha_plan = current_date + 15, metodo_verificacion = 'Revisar 20 pedidos urgentes del mes',
            fecha_verificacion = current_date + 45
      where id = current_setting('test.acc')::uuid $$,
  'El responsable carga el análisis con cinco porqués');
select lives_ok(
  $$ insert into public.tareas (organizacion_id, servicio_id, accion_id, titulo, responsable_id, fecha_limite)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, current_setting('test.acc')::uuid,
             'Definir la regla de urgencia', '00000000-0000-0000-0000-000000000094', current_date + 7) $$,
  'El responsable carga una tarea del plan');
select throws_ok(
  $$ update public.tareas set avance = 50 where accion_id = current_setting('test.acc')::uuid $$,
  'P0001', null, 'El avance no se carga con un update directo');
select is(app.accion_transicion(current_setting('test.acc')::uuid, 'pasar_a_ejecucion'), 'en_ejecucion',
  'Con el checklist completo pasa a ejecución');
select throws_ok(
  $$ update public.acciones set causa_raiz = 'Otra' where id = current_setting('test.acc')::uuid $$,
  'P0001', null, 'En ejecución el análisis ya no se edita');

-- ---------------------------------------------------------------------------
-- 4. Ejecución: el agente hace su tarea (Mis pendientes)
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-000000000094');
select is((select count(*)::int from app.mis_pendientes() where tipo = 'tarea'), 1,
  'La tarea aparece en Mis pendientes del agente');
select is((select count(*)::int from app.personas_servicio(current_setting('test.srv')::uuid)), 0,
  'El agente no lista a las personas del servicio');
select is((select count(*)::int from public.notificaciones where tipo = 'tarea_asignada'), 1,
  'El agente recibe el aviso de la tarea');
select lives_ok(
  $$ select app.tarea_accion_actualizar((select id from public.tareas where titulo = 'Definir la regla de urgencia'),
                                        null, 40, 'Borrador listo') $$,
  'El agente carga avance');
select is((select estado || ' ' || avance from public.tareas where titulo = 'Definir la regla de urgencia'),
  'en_curso 40', 'Con avance la tarea pasa a en curso');

select pg_temp.como('00000000-0000-0000-0000-000000000093');
select throws_ok(
  $$ select app.accion_transicion(current_setting('test.acc')::uuid, 'pasar_a_verificacion') $$,
  'P0001', null, 'Con tareas pendientes no pasa a verificación');

select pg_temp.como('00000000-0000-0000-0000-000000000094');
select app.tarea_accion_actualizar((select id from public.tareas where titulo = 'Definir la regla de urgencia'), 'hecha');
select is((select count(*)::int from app.mis_pendientes() where tipo = 'tarea'), 0,
  'La tarea hecha sale de Mis pendientes');

select pg_temp.como('00000000-0000-0000-0000-000000000093');
select is(app.accion_transicion(current_setting('test.acc')::uuid, 'pasar_a_verificacion'), 'en_verificacion',
  'Con el plan completo pasa a verificación');

-- ---------------------------------------------------------------------------
-- 5. Verificación no eficaz: reapertura (D-032)
-- ---------------------------------------------------------------------------

select throws_ok(
  $$ select app.accion_transicion(current_setting('test.acc')::uuid, 'verificar', '{"eficaz": true, "comentario": "Ok"}') $$,
  '42501', null, 'El responsable no verifica su propia acción');

select pg_temp.como('00000000-0000-0000-0000-000000000095');
select is((select count(*)::int from public.notificaciones where tipo = 'accion_para_verificar'), 1,
  'Calidad recibe el aviso para verificar');
select ok(exists (select 1 from app.mis_pendientes() where tipo = 'verificacion'),
  'La verificación aparece en Mis pendientes de Calidad');
select throws_ok(
  $$ select app.accion_transicion(current_setting('test.acc')::uuid, 'verificar', '{"eficaz": false}') $$,
  'P0001', null, 'Verificar pide la evidencia revisada');
select is(app.accion_transicion(current_setting('test.acc')::uuid, 'verificar',
            '{"eficaz": false, "comentario": "Siguen entrando urgentes fuera de plazo"}'),
  'en_analisis', 'No eficaz: la acción vuelve a análisis');
select is((select ronda from public.acciones where id = current_setting('test.acc')::uuid), 2,
  'La reapertura suma una ronda');

select pg_temp.como('00000000-0000-0000-0000-000000000093');
select is((select count(*)::int from public.notificaciones where tipo = 'accion_reabierta'), 1,
  'El responsable se entera de la reapertura');
select throws_ok(
  $$ select app.accion_transicion(current_setting('test.acc')::uuid, 'pasar_a_ejecucion') $$,
  'P0001', null, 'En la ronda 2 hace falta al menos una tarea nueva');
-- La tarea nueva queda a cargo de calidad1: así calidad1 ya no puede verificar.
insert into public.tareas (organizacion_id, servicio_id, accion_id, titulo, responsable_id, fecha_limite)
values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, current_setting('test.acc')::uuid,
        'Auditar la cola de urgentes cada semana', '00000000-0000-0000-0000-000000000095', current_date + 10);
select is((select ronda from public.tareas where titulo = 'Auditar la cola de urgentes cada semana'), 2,
  'La tarea nueva queda en la ronda 2');
select is(app.accion_transicion(current_setting('test.acc')::uuid, 'pasar_a_ejecucion'), 'en_ejecucion',
  'Ronda 2 en ejecución');
select app.tarea_accion_actualizar((select id from public.tareas where titulo = 'Auditar la cola de urgentes cada semana'), 'hecha');
select app.accion_transicion(current_setting('test.acc')::uuid, 'pasar_a_verificacion');

-- ---------------------------------------------------------------------------
-- 6. Cierre eficaz
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-000000000095');
select throws_ok(
  $$ select app.accion_transicion(current_setting('test.acc')::uuid, 'verificar', '{"eficaz": true, "comentario": "Ok"}') $$,
  '42501', null, 'Quien tiene una tarea de la acción no la verifica');

select pg_temp.como('00000000-0000-0000-0000-000000000096');
select ok(app.puede_verificar(current_setting('test.acc')::uuid), 'Otra persona de Calidad sí puede verificar');
select is(app.accion_transicion(current_setting('test.acc')::uuid, 'verificar',
            '{"eficaz": true, "comentario": "20 de 20 urgentes del mes respondidos en plazo"}'),
  'cerrada', 'Eficaz: la acción se cierra');
select ok((select cerrada_en is not null and eficaz and verificador_id = '00000000-0000-0000-0000-000000000096'
             from public.acciones where id = current_setting('test.acc')::uuid),
  'Queda registrado quién verificó y cuándo cerró');

select pg_temp.como('00000000-0000-0000-0000-000000000093');
select throws_ok(
  $$ update public.acciones set titulo = 'Cambio tardío' where id = current_setting('test.acc')::uuid $$,
  'P0001', null, 'Una acción cerrada ya no se edita');
select is(
  (select array_agg(accion order by primero) from (
     select accion, min(id) as primero from public.historial
      where entidad = 'acciones' and ref_id = current_setting('test.acc')::uuid
        and accion in ('alta', 'iniciar_analisis', 'pasar_a_ejecucion', 'pasar_a_verificacion', 'reabrir', 'verificar')
      group by accion) h),
  array['alta', 'iniciar_analisis', 'pasar_a_ejecucion', 'pasar_a_verificacion', 'reabrir', 'verificar'],
  'El historial de la acción tiene todo el circuito');
select is((select count(*)::int from public.historial
            where entidad = 'acciones' and ref_id = current_setting('test.acc')::uuid
              and accion in ('pasar_a_ejecucion', 'pasar_a_verificacion')), 4,
  'Las dos rondas quedan en el historial');
select is((select array_agg(accion order by id) from public.historial
            where entidad = 'eventos' and ref_id = current_setting('test.evt')::uuid
              and accion in ('clasificar', 'crear_accion', 'accion_reabierta', 'accion_cerrada')),
  array['clasificar', 'crear_accion', 'accion_reabierta', 'accion_cerrada'],
  'El evento registra la reapertura y el cierre de su acción');

-- ---------------------------------------------------------------------------
-- 7. Enlaces directos, PDF y cola de correo
-- ---------------------------------------------------------------------------

select is(app.resolver_enlace('acciones', current_setting('test.acc')::uuid),
  '/s/' || current_setting('test.srv') || '/acciones/' || current_setting('test.acc'),
  'El enlace directo lleva a la ficha de la acción');
select throws_ok(
  $$ select app.registrar_pdf_accion(current_setting('test.acc')::uuid, 'x/y.pdf', 'y.pdf', 10, 'abc', null) $$,
  '42501', null, 'El PDF solo lo registra la función del servidor');
select throws_ok(
  $$ select * from app.tomar_correos(10) $$,
  '42501', null, 'La cola de correo solo la toma la función del servidor');

-- El PDF (lo registra la función del servidor) lo ve quien ve la acción, no todo el módulo.
reset role;
select app.registrar_pdf_accion(current_setting('test.acc')::uuid,
  current_setting('test.org') || '/acciones/' || current_setting('test.acc') || '/ACC-0001-cerrada.pdf',
  'ACC-0001-cerrada.pdf', 1234, 'hash-ficticio', '00000000-0000-0000-0000-000000000096');
set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-000000000094');
select is((select count(*)::int from public.adjuntos where entidad = 'acciones'), 1,
  'Quien reportó el evento ve el PDF de la acción');
select pg_temp.como('00000000-0000-0000-0000-000000000098');
select is((select count(*)::int from public.adjuntos where entidad = 'acciones'), 0,
  'Otro agente del servicio no ve el PDF de una acción ajena');
select is((select count(*)::int from public.historial where entidad = 'acciones' and accion = 'pdf'), 0,
  'Ni su historial');

select * from finish();
rollback;
