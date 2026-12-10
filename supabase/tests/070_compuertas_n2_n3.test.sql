-- Etapa 3 · Compuertas N2 (checklist duro y observación, D-015) y N3 (automática con
-- dotación mínima, D-016), suspender, reanudar y finalizar, y revisión diaria de dotación y
-- certificaciones (D-017). Recorre la prueba de cierre de la etapa. Datos ficticios.
begin;
select plan(36);

create function pg_temp.como(usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
                    json_build_object('sub', usuario, 'role', 'authenticated')::text, true);
$$;

-- ---------------------------------------------------------------------------
-- Preparación: servicio con N1 aprobada
-- ---------------------------------------------------------------------------

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f0', 'operador@prueba.test'),
  ('00000000-0000-0000-0000-000000000071', 'admin@prueba.test'),
  ('00000000-0000-0000-0000-000000000072', 'direccion@prueba.test'),
  ('00000000-0000-0000-0000-000000000073', 'administracion@prueba.test'),
  ('00000000-0000-0000-0000-000000000074', 'pm@prueba.test'),
  ('00000000-0000-0000-0000-000000000075', 'supervisor@prueba.test'),
  ('00000000-0000-0000-0000-000000000076', 'agente1@prueba.test'),
  ('00000000-0000-0000-0000-000000000077', 'agente2@prueba.test');
update public.usuarios set nombre = 'Ana Agente' where id = '00000000-0000-0000-0000-000000000076';
update public.usuarios set nombre = 'Dora Dirección' where id = '00000000-0000-0000-0000-000000000072';
update public.usuarios set nombre = 'Pablo PM' where id = '00000000-0000-0000-0000-000000000074';
insert into public.operadores_plataforma (usuario_id) values ('00000000-0000-0000-0000-0000000000f0');

select pg_temp.como('00000000-0000-0000-0000-0000000000f0');
select set_config('test.org',
  app.crear_organizacion('Organización de prueba compuertas', null, '00000000-0000-0000-0000-000000000071')::text, true);
insert into public.membresias (usuario_id, organizacion_id)
select u, current_setting('test.org')::uuid
  from unnest(array['00000000-0000-0000-0000-000000000072', '00000000-0000-0000-0000-000000000073',
                    '00000000-0000-0000-0000-000000000074', '00000000-0000-0000-0000-000000000075',
                    '00000000-0000-0000-0000-000000000076', '00000000-0000-0000-0000-000000000077']::uuid[]) u;

set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-000000000071');
insert into public.servicios (organizacion_id, nombre, cliente_nombre)
values (current_setting('test.org')::uuid, 'Mesa ficticia compuertas', 'Cliente ficticio');
select set_config('test.srv', (select id::text from public.servicios where nombre = 'Mesa ficticia compuertas'), true);
select app.asignar('00000000-0000-0000-0000-000000000072', 'direccion', current_setting('test.org')::uuid);
select app.asignar('00000000-0000-0000-0000-000000000073', 'administracion', current_setting('test.org')::uuid);
select app.asignar('00000000-0000-0000-0000-000000000074', 'pm', current_setting('test.org')::uuid, current_setting('test.srv')::uuid);
select app.asignar('00000000-0000-0000-0000-000000000075', 'supervisor', current_setting('test.org')::uuid, current_setting('test.srv')::uuid);
select app.asignar('00000000-0000-0000-0000-000000000076', 'agente', current_setting('test.org')::uuid, current_setting('test.srv')::uuid);
select app.asignar('00000000-0000-0000-0000-000000000077', 'agente', current_setting('test.org')::uuid, current_setting('test.srv')::uuid);

select pg_temp.como('00000000-0000-0000-0000-000000000073');
insert into public.documentos_contractuales (organizacion_id, servicio_id, tipo_doc, titulo)
values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'pliego', 'Pliego ficticio');
insert into public.obligaciones (organizacion_id, servicio_id, documento_id, tipo_obligacion, descripcion)
select organizacion_id, servicio_id, id, 'ans', 'Resolver en plazo' from public.documentos_contractuales
 where servicio_id = current_setting('test.srv')::uuid;
insert into public.ans (organizacion_id, servicio_id, obligacion_id, nombre, metrica, meta, sentido, unidad)
select organizacion_id, servicio_id, id, 'Resueltos en plazo', '% resueltos en plazo', 90, 'mayor_igual', '%'
  from public.obligaciones where servicio_id = current_setting('test.srv')::uuid;
insert into public.requisitos_dotacion (organizacion_id, servicio_id, obligacion_id, puesto_nombre, cantidad, turno)
select o.organizacion_id, o.servicio_id, o.id, x.puesto, x.cantidad, x.turno
  from public.obligaciones o, (values ('Agente de mesa', 2, 'Mañana'), ('Supervisor', 1, null)) x(puesto, cantidad, turno)
 where o.servicio_id = current_setting('test.srv')::uuid;
select app.servicio_transicion(current_setting('test.srv')::uuid, 'enviar_revision');
select pg_temp.como('00000000-0000-0000-0000-000000000072');
select app.servicio_transicion(current_setting('test.srv')::uuid, 'aprobar_n1');

-- ---------------------------------------------------------------------------
-- Compuerta N2: checklist duro
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-000000000074');  -- PM
select throws_ok(
  $$ select app.servicio_transicion(current_setting('test.srv')::uuid, 'pedir_n2') $$,
  'P0001',
  'Todavía no se puede pedir N2: Cargá al menos un turno. Armá al menos un equipo. Falta indicar puesto o turno en 2 requisitos de la dotación exigida. Falta responsable en 1 indicador',
  'Sin estructura completa no se pide N2, y el mensaje dice todo lo que falta');
select is((select count(*)::int from jsonb_array_elements(app.checklist_n2(current_setting('test.srv')::uuid)) x
            where not (x ->> 'ok')::boolean), 4, 'El checklist de N2 muestra los cuatro faltantes');

select pg_temp.como('00000000-0000-0000-0000-000000000076');
select throws_ok(
  $$ select app.servicio_transicion(current_setting('test.srv')::uuid, 'pedir_n2') $$,
  '42501', null, 'Un agente no pide N2');

select pg_temp.como('00000000-0000-0000-0000-000000000074');
insert into public.turnos (organizacion_id, servicio_id, nombre, dias, hora_desde, hora_hasta)
values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'Mañana', '{1,2,3,4,5}', '08:00', '14:00');
insert into public.equipos (organizacion_id, servicio_id, nombre, turno_id)
select organizacion_id, servicio_id, 'Equipo mañana', id from public.turnos where servicio_id = current_setting('test.srv')::uuid;
insert into public.puestos (organizacion_id, nombre)
values (current_setting('test.org')::uuid, 'Agente de mesa'), (current_setting('test.org')::uuid, 'Supervisor');
update public.requisitos_dotacion r
   set puesto_id = (select p.id from public.puestos p where p.nombre = r.puesto_nombre),
       turno_id = (select t.id from public.turnos t where t.nombre = r.turno and t.servicio_id = r.servicio_id);
update public.indicadores set responsable_id = '00000000-0000-0000-0000-000000000074';
select set_config('test.equipo', (select id::text from public.equipos where nombre = 'Equipo mañana'), true);
select set_config('test.p_agente', (select id::text from public.puestos where nombre = 'Agente de mesa'), true);
select set_config('test.p_super', (select id::text from public.puestos where nombre = 'Supervisor'), true);

select ok((select bool_and((x ->> 'ok')::boolean) from jsonb_array_elements(app.checklist_n2(current_setting('test.srv')::uuid)) x),
  'Con turno, equipo, dotación mapeada y responsables el checklist da verde');
select is(app.servicio_transicion(current_setting('test.srv')::uuid, 'pedir_n2', 'Estructura lista'), 'en_construccion',
  'El PM pide N2 y el servicio sigue En construcción con la aprobación pendiente');
select throws_ok(
  $$ insert into public.turnos (organizacion_id, servicio_id, nombre, dias, hora_desde, hora_hasta)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'Tarde', '{1}', '14:00', '20:00') $$,
  'P0001', 'La construcción está en revisión: esperá la decisión de Dirección', 'Con N2 pendiente el nivel 2 no se toca');
select throws_ok(
  $$ update public.equipos set nombre = 'Otro nombre' $$,
  'P0001', 'La construcción está en revisión: esperá la decisión de Dirección', 'Con N2 pendiente los equipos tampoco');
select throws_ok(
  $$ select app.servicio_transicion(current_setting('test.srv')::uuid, 'pedir_n2') $$,
  'P0001', 'La construcción ya está en revisión', 'No se pide dos veces');
select throws_ok(
  $$ select app.servicio_transicion(current_setting('test.srv')::uuid, 'aprobar_n2') $$,
  '42501', null, 'El PM no aprueba su propia compuerta');

select pg_temp.como('00000000-0000-0000-0000-000000000072');  -- Dirección
select is((select count(*)::int from public.notificaciones where tipo = 'compuerta_solicitada'
            and texto like '%compuerta N2%'), 1, 'Dirección recibe el pedido de N2');
select throws_ok(
  $$ select app.servicio_transicion(current_setting('test.srv')::uuid, 'observar_n2', ' ') $$,
  'P0001', 'Contá qué hay que corregir: el comentario es obligatorio', 'Observar N2 pide comentario');
select is(app.servicio_transicion(current_setting('test.srv')::uuid, 'observar_n2', 'Falta el plan de transición'),
  'en_construccion', 'Dirección observa N2 y el servicio sigue En construcción');

select pg_temp.como('00000000-0000-0000-0000-000000000074');
select is((select count(*)::int from public.notificaciones where tipo = 'compuerta_observada'), 1,
  'El PM recibe la observación');
insert into public.plan_transicion (organizacion_id, servicio_id, titulo)
values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'Capacitar al equipo');
select app.servicio_transicion(current_setting('test.srv')::uuid, 'pedir_n2');
select pg_temp.como('00000000-0000-0000-0000-000000000072');
select is(app.servicio_transicion(current_setting('test.srv')::uuid, 'aprobar_n2'), 'listo_operar',
  'Dirección aprueba N2: Listo para operar');
select is(
  (select array_agg(accion order by fecha, id) from public.historial
    where entidad = 'servicios' and modulo = 'nivel2' and ref_id = current_setting('test.srv')::uuid),
  array['pedir_n2', 'observar_n2', 'pedir_n2', 'aprobar_n2'], 'Las dos rondas de N2 quedan en el historial');

-- ---------------------------------------------------------------------------
-- Compuerta N3: equipo y dotación mínima
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-000000000074');
select throws_ok(
  $$ select app.servicio_transicion(current_setting('test.srv')::uuid, 'habilitar_n3') $$,
  'P0001',
  'Todavía no puede pasar a operación: Equipos sin líder: Equipo mañana. Equipos sin miembros: Equipo mañana. Falta dotación. Agente de mesa (Mañana): 0 de 2; Supervisor: 0 de 1',
  'Sin líder, miembros ni dotación no pasa a operación');

update public.equipos set lider_id = '00000000-0000-0000-0000-000000000075';
insert into public.miembros (organizacion_id, servicio_id, equipo_id, usuario_id, puesto_id, coordinador_id) values
  (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, current_setting('test.equipo')::uuid,
   '00000000-0000-0000-0000-000000000075', current_setting('test.p_super')::uuid, null),
  (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, current_setting('test.equipo')::uuid,
   '00000000-0000-0000-0000-000000000076', current_setting('test.p_agente')::uuid, '00000000-0000-0000-0000-000000000075');

select throws_ok(
  $$ select app.servicio_transicion(current_setting('test.srv')::uuid, 'habilitar_n3') $$,
  'P0001', 'Todavía no puede pasar a operación: Falta dotación. Agente de mesa (Mañana): 1 de 2',
  'Con un agente menos de lo exigido no pasa a operación');

-- La dotación faltante avisa (revisión diaria).
reset role;
select is((app.revision_diaria() ->> 'dotacion')::int, 2, 'La revisión diaria avisa la dotación faltante al PM y al supervisor');
select is((app.revision_diaria() ->> 'dotacion')::int, 0, 'Y no repite el aviso hasta el recordatorio');
set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-000000000074');
select is((select texto from public.notificaciones where tipo = 'dotacion_faltante'),
  'A Mesa ficticia compuertas le faltan 1 personas para cubrir lo que pide el contrato: 1 Agente de mesa (Mañana).',
  'El aviso dice qué puesto y turno faltan');

-- El PM configura el servicio: baja el mínimo al 50 %.
insert into public.parametros (organizacion_id, servicio_id, clave, valor_num)
values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'dotacion_minima_pct', 50);
select ok((select (x ->> 'ok')::boolean from jsonb_array_elements(app.checklist_n3(current_setting('test.srv')::uuid)) x
            where x ->> 'clave' = 'dotacion'), 'Con el mínimo al 50 % la dotación alcanza');
update public.parametros set activo = false where clave = 'dotacion_minima_pct' and organizacion_id is not null;
insert into public.miembros (organizacion_id, servicio_id, equipo_id, usuario_id, puesto_id) values
  (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, current_setting('test.equipo')::uuid,
   '00000000-0000-0000-0000-000000000077', current_setting('test.p_agente')::uuid);

select pg_temp.como('00000000-0000-0000-0000-000000000075');
select throws_ok(
  $$ select app.servicio_transicion(current_setting('test.srv')::uuid, 'habilitar_n3') $$,
  '42501', null, 'El supervisor no pasa el servicio a operación');

select pg_temp.como('00000000-0000-0000-0000-000000000074');
select is(app.servicio_transicion(current_setting('test.srv')::uuid, 'habilitar_n3'), 'en_operacion',
  'Con el equipo completo el PM lo pasa a En operación');
select is((select resultado from public.aprobaciones where compuerta = 'N3'), 'aprobada', 'La compuerta N3 queda registrada');

select pg_temp.como('00000000-0000-0000-0000-000000000072');
select is((select asunto from public.notificaciones where tipo = 'servicio_estado'),
  'Mesa ficticia compuertas ahora está En operación', 'Dirección se entera de que el servicio está en operación');

-- ---------------------------------------------------------------------------
-- Certificaciones: aviso al vencer y antes de vencer
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-000000000074');
insert into public.certificaciones_persona (organizacion_id, usuario_id, nombre, vence) values
  (current_setting('test.org')::uuid, '00000000-0000-0000-0000-000000000076', 'Seguridad ficticia', current_date - 2),
  (current_setting('test.org')::uuid, '00000000-0000-0000-0000-000000000077', 'Redes ficticia', current_date + 5);

reset role;
select is(app.revisar_certificaciones(), 5,
  'Avisa la vencida a la persona, su coordinador y el PM, y la por vencer a la persona y el PM');
select is(app.revisar_certificaciones(), 0, 'Cada estado se avisa una sola vez');
set local role authenticated;

select pg_temp.como('00000000-0000-0000-0000-000000000076');
select is((select asunto from public.notificaciones where tipo = 'certificacion_vencida'),
  'Tu certificación está vencida', 'La persona recibe el aviso en la campanita');
select pg_temp.como('00000000-0000-0000-0000-000000000075');
select is((select asunto from public.notificaciones where tipo = 'certificacion_vencida'),
  'La certificación de Ana Agente está vencida', 'El coordinador también');

select pg_temp.como('00000000-0000-0000-0000-000000000074');
update public.certificaciones_persona set vence = current_date + 3 where nombre = 'Seguridad ficticia';
reset role;
select is(app.revisar_certificaciones(), 3, 'Una certificación actualizada que vuelve a estar por vencer avisa de nuevo');
set local role authenticated;

-- ---------------------------------------------------------------------------
-- Suspender, reanudar y finalizar
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-000000000074');
select throws_ok(
  $$ select app.servicio_transicion(current_setting('test.srv')::uuid, 'suspender', 'Pausa') $$,
  '42501', null, 'El PM no suspende el servicio');

select pg_temp.como('00000000-0000-0000-0000-000000000072');
select throws_ok(
  $$ select app.servicio_transicion(current_setting('test.srv')::uuid, 'suspender') $$,
  'P0001', 'Contá el motivo: el comentario es obligatorio', 'Suspender pide motivo');
select is(app.servicio_transicion(current_setting('test.srv')::uuid, 'suspender', 'El cliente pidió una pausa'),
  'suspendido', 'Dirección suspende el servicio');
select is(app.servicio_transicion(current_setting('test.srv')::uuid, 'reanudar'), 'en_operacion', 'Y lo reanuda');
select is(app.servicio_transicion(current_setting('test.srv')::uuid, 'finalizar', 'Terminó el contrato'),
  'finalizado', 'Dirección finaliza el servicio');

select pg_temp.como('00000000-0000-0000-0000-000000000074');
select throws_ok(
  $$ update public.miembros set alias_herramienta = 'nuevo' $$,
  'P0001', 'El servicio está finalizado', 'Un servicio finalizado no cambia su equipo');

select * from finish();
rollback;
