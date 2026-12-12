-- Prueba obligatoria (PLAN §4.3): un usuario de la organización A no lee, crea ni modifica
-- nada de la organización B, en ninguna tabla. La lectura se revisa en TODAS las tablas de
-- public que tienen organizacion_id, así que cada tabla nueva entra sola en la prueba.
-- Datos ficticios.
begin;
select plan(54);

-- ---------------------------------------------------------------------------
-- Utilidades de la prueba
-- ---------------------------------------------------------------------------

create function pg_temp.como(usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
                    json_build_object('sub', usuario, 'role', 'authenticated')::text, true);
$$;

-- Filas de la organización «org» que ve el rol actual, sumando todas las tablas con organizacion_id.
create function pg_temp.filas_de_org(org uuid) returns int language plpgsql as $$
declare t text; n int; total int := 0;
begin
  for t in
    select c.table_name from information_schema.columns c
      join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name
     where c.table_schema = 'public' and c.column_name = 'organizacion_id' and tb.table_type = 'BASE TABLE'
  loop
    execute format('select count(*) from public.%I where organizacion_id = $1', t) into n using org;
    total := total + n;
  end loop;
  return total;
end $$;

-- Tablas con organizacion_id en las que el rol actual NO ve ninguna fila de «org».
create function pg_temp.tablas_sin_filas(org uuid) returns text[] language plpgsql as $$
declare t text; n int; vacias text[] := '{}';
begin
  for t in
    select c.table_name from information_schema.columns c
      join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name
     where c.table_schema = 'public' and c.column_name = 'organizacion_id' and tb.table_type = 'BASE TABLE'
     order by 1
  loop
    execute format('select count(*) from public.%I where organizacion_id = $1', t) into n using org;
    if n = 0 then vacias := vacias || t; end if;
  end loop;
  return vacias;
end $$;

create function pg_temp.filas_afectadas(sentencia text) returns int language plpgsql as $$
declare n int;
begin
  execute sentencia;
  get diagnostics n = row_count;
  return n;
end $$;


-- ---------------------------------------------------------------------------
-- Preparación (como postgres)
-- ---------------------------------------------------------------------------

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f0', 'operador@prueba.test'),
  ('00000000-0000-0000-0000-0000000000a1', 'admin.a@prueba.test'),
  ('00000000-0000-0000-0000-0000000000b1', 'admin.b@prueba.test'),
  ('00000000-0000-0000-0000-0000000000a2', 'doble.perfil@prueba.test'),
  ('00000000-0000-0000-0000-0000000000b2', 'agente.b@prueba.test');

insert into public.operadores_plataforma (usuario_id) values ('00000000-0000-0000-0000-0000000000f0');

select pg_temp.como('00000000-0000-0000-0000-0000000000f0');
select set_config('test.org_a',
  app.crear_organizacion('Organización A de prueba', null, '00000000-0000-0000-0000-0000000000a1')::text, true);
select set_config('test.org_b',
  app.crear_organizacion('Organización B de prueba', null, '00000000-0000-0000-0000-0000000000b1')::text, true);

insert into public.membresias (usuario_id, organizacion_id)
values ('00000000-0000-0000-0000-0000000000a2', current_setting('test.org_a')::uuid);
insert into public.membresias (usuario_id, organizacion_id)
values ('00000000-0000-0000-0000-0000000000b2', current_setting('test.org_b')::uuid);

-- Cada admin arma lo suyo con su propio rol (pasa por las políticas).
set local role authenticated;

select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
insert into public.servicios (organizacion_id, nombre, cliente_nombre)
values (current_setting('test.org_a')::uuid, 'Servicio A1', 'Cliente ficticio Uno'),
       (current_setting('test.org_a')::uuid, 'Servicio A2', 'Cliente ficticio Dos');
select set_config('test.srv_a1', (select id::text from public.servicios where nombre = 'Servicio A1'), true);
select set_config('test.srv_a2', (select id::text from public.servicios where nombre = 'Servicio A2'), true);
select app.asignar('00000000-0000-0000-0000-0000000000a2', 'pm',
                   current_setting('test.org_a')::uuid, current_setting('test.srv_a1')::uuid);
select app.asignar('00000000-0000-0000-0000-0000000000a2', 'agente',
                   current_setting('test.org_a')::uuid, current_setting('test.srv_a2')::uuid);

select pg_temp.como('00000000-0000-0000-0000-0000000000b1');
insert into public.servicios (organizacion_id, nombre, cliente_nombre)
values (current_setting('test.org_b')::uuid, 'Servicio B1', 'Cliente ficticio Tres');
select set_config('test.srv_b1', (select id::text from public.servicios where nombre = 'Servicio B1'), true);
select app.asignar('00000000-0000-0000-0000-0000000000b1', 'pm',
                   current_setting('test.org_b')::uuid, current_setting('test.srv_b1')::uuid);
insert into public.equipos (organizacion_id, servicio_id, nombre)
values (current_setting('test.org_b')::uuid, current_setting('test.srv_b1')::uuid, 'Equipo B1');
update public.organizaciones set cuit = '30-00000000-0' where id = current_setting('test.org_b')::uuid;
select app.invitar('nueva.b@prueba.test', 'agente', current_setting('test.org_b')::uuid,
                   current_setting('test.srv_b1')::uuid);
select app.asignar('00000000-0000-0000-0000-0000000000b1', 'dueno_sgc', current_setting('test.org_b')::uuid);
insert into public.servicio_normas (organizacion_id, servicio_id, norma_id)
select current_setting('test.org_b')::uuid, current_setting('test.srv_b1')::uuid, id
  from public.normas where codigo = 'ISO9001:2026';
insert into public.requisito_aplicabilidad (organizacion_id, servicio_id, requisito_id, aplica, justificacion)
select current_setting('test.org_b')::uuid, current_setting('test.srv_b1')::uuid, r.id, false,
       'El servicio no diseña: se presta según el pliego'
  from public.requisitos r join public.normas n on n.id = r.norma_id
 where n.codigo = 'ISO9001:2026' and r.clausula = '8.3';
insert into public.evidencias_requisito (organizacion_id, servicio_id, entidad, ref_id, requisito_id)
select current_setting('test.org_b')::uuid, current_setting('test.srv_b1')::uuid, 'servicios',
       current_setting('test.srv_b1')::uuid, r.id
  from public.requisitos r join public.normas n on n.id = r.norma_id
 where n.codigo = 'ISO9001:2026' and r.clausula = '8.2';
insert into public.catalogos (organizacion_id, catalogo, valor)
values (current_setting('test.org_b')::uuid, 'canal', 'WhatsApp');
insert into public.parametros (organizacion_id, clave, valor_num)
values (current_setting('test.org_b')::uuid, 'dia_corte', 25);
insert into public.feriados (organizacion_id, fecha, nombre)
values (current_setting('test.org_b')::uuid, '2027-01-01', 'Año nuevo');
insert into public.adjuntos (organizacion_id, modulo, entidad, ref_id, ruta_storage, nombre)
values (current_setting('test.org_b')::uuid, 'organizacion', 'organizaciones', current_setting('test.org_b')::uuid,
        current_setting('test.org_b') || '/organizaciones/' || current_setting('test.org_b') || '/logo.png', 'logo.png');
-- Nivel 1 de B: Administración carga la definición y Dirección aprueba N1 (indicadores).
select app.asignar('00000000-0000-0000-0000-0000000000b1', 'administracion', current_setting('test.org_b')::uuid);
select app.asignar('00000000-0000-0000-0000-0000000000b1', 'direccion', current_setting('test.org_b')::uuid);
insert into public.documentos_contractuales (organizacion_id, servicio_id, tipo_doc, titulo)
values (current_setting('test.org_b')::uuid, current_setting('test.srv_b1')::uuid, 'pliego', 'Pliego ficticio B');
insert into public.obligaciones (organizacion_id, servicio_id, documento_id, tipo_obligacion, descripcion)
select organizacion_id, servicio_id, id, 'ans', 'Resolver en plazo' from public.documentos_contractuales
 where servicio_id = current_setting('test.srv_b1')::uuid;
insert into public.ans (organizacion_id, servicio_id, obligacion_id, nombre, metrica, meta, sentido, unidad)
select organizacion_id, servicio_id, id, 'Resueltos en plazo', '% resueltos en plazo', 90, 'mayor_igual', '%'
  from public.obligaciones where servicio_id = current_setting('test.srv_b1')::uuid;
insert into public.requisitos_dotacion (organizacion_id, servicio_id, obligacion_id, puesto_nombre, cantidad)
select organizacion_id, servicio_id, id, 'Agente de mesa', 4
  from public.obligaciones where servicio_id = current_setting('test.srv_b1')::uuid;
select app.servicio_transicion(current_setting('test.srv_b1')::uuid, 'enviar_revision');
select app.servicio_transicion(current_setting('test.srv_b1')::uuid, 'aprobar_n1');
-- Nivel 2 de B: el PM arma la construcción.
insert into public.puestos (organizacion_id, nombre) values (current_setting('test.org_b')::uuid, 'Agente de mesa');
insert into public.competencias (organizacion_id, nombre) values (current_setting('test.org_b')::uuid, 'Atención al usuario');
insert into public.puesto_competencias (organizacion_id, puesto_id, competencia_id, nivel_requerido)
select current_setting('test.org_b')::uuid, p.id, c.id, 2
  from public.puestos p, public.competencias c where p.organizacion_id = current_setting('test.org_b')::uuid
   and c.organizacion_id = current_setting('test.org_b')::uuid;
insert into public.turnos (organizacion_id, servicio_id, nombre, dias, hora_desde, hora_hasta)
values (current_setting('test.org_b')::uuid, current_setting('test.srv_b1')::uuid, 'Mañana', '{1,2,3,4,5}', '08:00', '14:00');
insert into public.catalogo_servicios (organizacion_id, servicio_id, nombre, canal)
values (current_setting('test.org_b')::uuid, current_setting('test.srv_b1')::uuid, 'Alta de usuarios', 'Portal de autogestión');
insert into public.plan_transicion (organizacion_id, servicio_id, titulo)
values (current_setting('test.org_b')::uuid, current_setting('test.srv_b1')::uuid, 'Capacitar al equipo');
update public.requisitos_dotacion
   set puesto_id = (select id from public.puestos where organizacion_id = current_setting('test.org_b')::uuid),
       turno_id = (select id from public.turnos where servicio_id = current_setting('test.srv_b1')::uuid)
 where servicio_id = current_setting('test.srv_b1')::uuid;
-- Compuerta N2 de B y su nivel 3.
update public.indicadores set responsable_id = '00000000-0000-0000-0000-0000000000b1'
 where servicio_id = current_setting('test.srv_b1')::uuid;
select app.servicio_transicion(current_setting('test.srv_b1')::uuid, 'pedir_n2');
select app.servicio_transicion(current_setting('test.srv_b1')::uuid, 'aprobar_n2');
insert into public.miembros (organizacion_id, servicio_id, equipo_id, usuario_id, puesto_id, alias_herramienta)
select current_setting('test.org_b')::uuid, current_setting('test.srv_b1')::uuid,
       (select id from public.equipos where nombre = 'Equipo B1'), '00000000-0000-0000-0000-0000000000b2',
       (select id from public.puestos where organizacion_id = current_setting('test.org_b')::uuid), 'agenteb';
insert into public.certificaciones_persona (organizacion_id, usuario_id, nombre, vence)
values (current_setting('test.org_b')::uuid, '00000000-0000-0000-0000-0000000000b2', 'Certificación ficticia', '2027-06-30');
insert into public.eval_competencias (organizacion_id, usuario_id, competencia_id, nivel_actual)
select current_setting('test.org_b')::uuid, '00000000-0000-0000-0000-0000000000b2', id, 2
  from public.competencias where organizacion_id = current_setting('test.org_b')::uuid;

-- Motor de acciones de B: evento, acción y tarea.
insert into public.eventos (organizacion_id, servicio_id, tipo_evento, descripcion)
values (current_setting('test.org_b')::uuid, current_setting('test.srv_b1')::uuid, 'Queja del cliente', 'Evento ficticio de B');
select app.evento_transicion((select id from public.eventos where descripcion = 'Evento ficticio de B'), 'clasificar',
  '{"clasificacion": "No conformidad", "gravedad": "alta"}');
select set_config('test.acc_b', app.evento_transicion(
  (select id from public.eventos where descripcion = 'Evento ficticio de B'), 'crear_accion',
  '{"responsable_id": "00000000-0000-0000-0000-0000000000b1"}'), true);
insert into public.tareas (organizacion_id, servicio_id, accion_id, titulo, responsable_id, fecha_limite)
values (current_setting('test.org_b')::uuid, current_setting('test.srv_b1')::uuid, current_setting('test.acc_b')::uuid,
        'Tarea ficticia de B', '00000000-0000-0000-0000-0000000000b1', current_date + 7);

-- ---------------------------------------------------------------------------
-- Control positivo: B ve lo suyo en todas las tablas con organizacion_id
-- (contadores no tiene políticas a propósito: solo lo usan funciones).
-- ---------------------------------------------------------------------------

select is(pg_temp.tablas_sin_filas(current_setting('test.org_b')::uuid), array['contadores'],
  'B ve filas propias en cada tabla con organizacion_id (salvo contadores)');

select is((select codigo from public.servicios where nombre = 'Servicio B1'), 'SRV-0001',
  'El servicio recibe su código por organización');

-- ---------------------------------------------------------------------------
-- Lectura: A no ve nada de B
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-0000000000a1');

select is(pg_temp.filas_de_org(current_setting('test.org_b')::uuid), 0,
  'A no ve ninguna fila de B en ninguna tabla con organizacion_id');
select is((select count(*)::int from public.organizaciones where id = current_setting('test.org_b')::uuid), 0,
  'A no ve la organización B');
select is((select count(*)::int from public.usuarios where id = '00000000-0000-0000-0000-0000000000b1'), 0,
  'A no ve a las personas de B');
select is((select count(*)::int from public.historial where organizacion_id = current_setting('test.org_b')::uuid), 0,
  'A no ve el historial de B');
select ok(pg_temp.filas_de_org(current_setting('test.org_a')::uuid) > 0, 'A sí ve lo suyo');

-- ---------------------------------------------------------------------------
-- Escritura: A no crea ni modifica nada de B
-- ---------------------------------------------------------------------------

select throws_ok(
  $$ insert into public.servicios (organizacion_id, nombre, cliente_nombre)
     values (current_setting('test.org_b')::uuid, 'Intruso', 'Nadie') $$,
  '42501', null, 'A no crea servicios en B');
select throws_ok(
  $$ insert into public.equipos (organizacion_id, servicio_id, nombre)
     values (current_setting('test.org_b')::uuid, current_setting('test.srv_b1')::uuid, 'Intruso') $$,
  '42501', null, 'A no crea equipos en B');
select throws_ok(
  $$ insert into public.perfil_permisos (organizacion_id, perfil, modulo, verbo)
     values (current_setting('test.org_b')::uuid, 'agente', 'organizacion', 'C') $$,
  '42501', null, 'A no toca la matriz de permisos de B');
select throws_ok(
  $$ insert into public.membresias (usuario_id, organizacion_id)
     values ('00000000-0000-0000-0000-0000000000a1', current_setting('test.org_b')::uuid) $$,
  '42501', null, 'A no se agrega como miembro de B');
select throws_ok(
  $$ select app.asignar('00000000-0000-0000-0000-0000000000a1', 'admin_cuenta', current_setting('test.org_b')::uuid) $$,
  '42501', null, 'A no se asigna perfiles en B');
select throws_ok(
  $$ insert into public.historial (organizacion_id, modulo, entidad, ref_id, accion)
     values (current_setting('test.org_b')::uuid, 'organizacion', 'x', gen_random_uuid(), 'x') $$,
  '42501', null, 'Nadie escribe historial directo desde la API');

select throws_ok(
  $$ insert into public.servicio_normas (organizacion_id, servicio_id, norma_id)
     select current_setting('test.org_b')::uuid, current_setting('test.srv_b1')::uuid, id
       from public.normas where codigo = 'ISO20000-1:2018' $$,
  '42501', null, 'A no cambia las normas de un servicio de B');
select throws_ok(
  $$ insert into public.evidencias_requisito (organizacion_id, entidad, ref_id, requisito_id)
     select current_setting('test.org_b')::uuid, 'x', gen_random_uuid(), id from public.requisitos limit 1 $$,
  '42501', null, 'A no carga evidencias en B');
select throws_ok(
  $$ insert into public.catalogos (organizacion_id, catalogo, valor)
     values (current_setting('test.org_b')::uuid, 'canal', 'Intruso') $$,
  '42501', null, 'A no toca los catálogos de B');
select throws_ok(
  $$ insert into public.adjuntos (organizacion_id, modulo, entidad, ref_id, ruta_storage, nombre)
     values (current_setting('test.org_b')::uuid, 'organizacion', 'organizaciones', current_setting('test.org_b')::uuid,
             current_setting('test.org_b') || '/organizaciones/' || current_setting('test.org_b') || '/x.pdf', 'x.pdf') $$,
  '42501', null, 'A no sube adjuntos a B');
select throws_ok(
  $$ insert into public.notificaciones (organizacion_id, usuario_id, tipo, asunto, texto)
     values (current_setting('test.org_b')::uuid, '00000000-0000-0000-0000-0000000000b1', 'x', 'x', 'x') $$,
  '42501', null, 'Nadie crea notificaciones directo desde la API');
select is(pg_temp.filas_afectadas(
  $$ update public.feriados set nombre = 'Cambiado por A' where organizacion_id = current_setting('test.org_b')::uuid $$),
  0, 'A no modifica feriados de B');

select throws_ok(
  $$ select app.invitar('intruso@prueba.test', 'admin_cuenta', current_setting('test.org_b')::uuid) $$,
  '42501', null, 'A no invita gente a B');
select throws_ok(
  $$ insert into public.documentos_contractuales (organizacion_id, servicio_id, tipo_doc, titulo)
     values (current_setting('test.org_b')::uuid, current_setting('test.srv_b1')::uuid, 'adenda', 'Intrusa') $$,
  '42501', null, 'A no carga documentos contractuales en B');
select is(pg_temp.filas_afectadas(
  $$ update public.obligaciones set descripcion = 'Cambiada por A' where organizacion_id = current_setting('test.org_b')::uuid $$),
  0, 'A no modifica obligaciones de B');
select throws_ok(
  $$ select app.servicio_transicion(current_setting('test.srv_b1')::uuid, 'habilitar_n3') $$,
  '42501', null, 'A no pasa a operación un servicio de B');
select throws_ok(
  $$ select app.checklist_n3(current_setting('test.srv_b1')::uuid) $$,
  'P0002', null, 'A no ve el checklist de un servicio de B');
select throws_ok(
  $$ select app.servicio_transicion(current_setting('test.srv_b1')::uuid, 'aprobar_n1') $$,
  '42501', null, 'A no mueve el circuito de un servicio de B');

select throws_ok(
  $$ insert into public.miembros (organizacion_id, servicio_id, usuario_id)
     values (current_setting('test.org_b')::uuid, current_setting('test.srv_b1')::uuid, '00000000-0000-0000-0000-0000000000a1') $$,
  '42501', null, 'A no se suma como miembro de un equipo de B');
select is(pg_temp.filas_afectadas(
  $$ update public.certificaciones_persona set vence = '2030-01-01' where organizacion_id = current_setting('test.org_b')::uuid $$),
  0, 'A no modifica certificaciones de B');
select throws_ok(
  $$ insert into public.eval_competencias (organizacion_id, usuario_id, competencia_id, nivel_actual)
     values (current_setting('test.org_b')::uuid, '00000000-0000-0000-0000-0000000000b2', gen_random_uuid(), 4) $$,
  '42501', null, 'A no evalúa a personas de B');
select is((select count(*)::int from public.v_dotacion where organizacion_id = current_setting('test.org_b')::uuid), 0,
  'A no ve la dotación de B');
select throws_ok(
  $$ insert into public.puestos (organizacion_id, nombre) values (current_setting('test.org_b')::uuid, 'Intruso') $$,
  '42501', null, 'A no crea puestos en B');
select is(pg_temp.filas_afectadas(
  $$ update public.turnos set nombre = 'Cambiado por A' where organizacion_id = current_setting('test.org_b')::uuid $$),
  0, 'A no modifica turnos de B');
select is(pg_temp.filas_afectadas(
  $$ update public.requisitos_dotacion set puesto_id = null where organizacion_id = current_setting('test.org_b')::uuid $$),
  0, 'A no cambia el mapeo de dotación de B');
select throws_ok(
  $$ select app.tarea_transicion((select id from public.plan_transicion limit 1), 'hecha') $$,
  'P0002', null, 'A no mueve tareas del plan de transición de B (ni las encuentra)');

select throws_ok(
  $$ insert into public.eventos (organizacion_id, servicio_id, tipo_evento, descripcion)
     values (current_setting('test.org_b')::uuid, current_setting('test.srv_b1')::uuid, 'Queja del cliente', 'Intruso') $$,
  '42501', null, 'A no registra eventos en B');
select throws_ok(
  $$ select app.accion_transicion(current_setting('test.acc_b')::uuid, 'cancelar', '{"motivo": "Intruso"}') $$,
  'P0002', null, 'A no mueve acciones de B (ni las encuentra)');
select is(pg_temp.filas_afectadas(
  $$ update public.tareas set titulo = 'Cambiada por A' where organizacion_id = current_setting('test.org_b')::uuid $$),
  0, 'A no modifica tareas de B');
select is((select count(*)::int from app.mis_pendientes() where servicio_id = current_setting('test.srv_b1')::uuid), 0,
  'A no ve pendientes de B');
select is(pg_temp.filas_afectadas(
  $$ update public.servicios set nombre = 'Cambiado por A' where organizacion_id = current_setting('test.org_b')::uuid $$),
  0, 'A no modifica servicios de B');
select is(pg_temp.filas_afectadas(
  $$ update public.organizaciones set nombre = 'Cambiado por A' where id = current_setting('test.org_b')::uuid $$),
  0, 'A no modifica la organización B');
select is(pg_temp.filas_afectadas(
  $$ update public.perfil_permisos set activo = false where organizacion_id = current_setting('test.org_b')::uuid $$),
  0, 'A no da de baja permisos de B');
select is(pg_temp.filas_afectadas(
  $$ delete from public.servicios where organizacion_id = current_setting('test.org_a')::uuid $$),
  0, 'Nada se borra: ni siquiera A borra sus propios servicios');

-- ---------------------------------------------------------------------------
-- Reglas del núcleo
-- ---------------------------------------------------------------------------

select throws_ok(
  $$ select app.crear_organizacion('Otra', null, null) $$,
  '42501', null, 'Solo un operador de AlDía crea organizaciones');
select throws_ok(
  $$ update public.servicios set estado = 'en_operacion' where id = current_setting('test.srv_a1')::uuid $$,
  'P0001', null, 'El estado no cambia con un update directo');

reset role;
select throws_ok(
  $$ update public.historial set accion = 'x' $$,
  'P0001', null, 'El historial es de solo agregar, ni siquiera para postgres');
set local role authenticated;

-- ---------------------------------------------------------------------------
-- Prueba de cierre (2.ª parte): un usuario con dos perfiles en dos servicios
-- (PM en A1, agente en A2) ve y puede lo correcto en cada uno.
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-0000000000a2');

select is((select count(*)::int from public.servicios), 2, 'Ve sus dos servicios y nada más');
select ok(app.puede(current_setting('test.org_a')::uuid, current_setting('test.srv_a1')::uuid, 'nivel2', 'G'),
  'Como PM gestiona la construcción de A1');
select ok(not app.puede(current_setting('test.org_a')::uuid, current_setting('test.srv_a2')::uuid, 'nivel2', 'G'),
  'Como agente no gestiona la construcción de A2');
select ok(app.puede(current_setting('test.org_a')::uuid, current_setting('test.srv_a2')::uuid, 'acciones', 'R')
          and not app.puede(current_setting('test.org_a')::uuid, current_setting('test.srv_a2')::uuid, 'acciones', 'G'),
  'En A2 registra eventos pero no gestiona acciones');
select ok(not app.puede(current_setting('test.org_a')::uuid, null, 'organizacion', 'C'),
  'No configura la organización');

select lives_ok(
  $$ insert into public.equipos (organizacion_id, servicio_id, nombre)
     values (current_setting('test.org_a')::uuid, current_setting('test.srv_a1')::uuid, 'Equipo A1 mañana') $$,
  'Crea equipos en A1');
select throws_ok(
  $$ insert into public.equipos (organizacion_id, servicio_id, nombre)
     values (current_setting('test.org_a')::uuid, current_setting('test.srv_a2')::uuid, 'Equipo A2') $$,
  '42501', null, 'No crea equipos en A2');
select lives_ok(
  $$ select app.asignar('00000000-0000-0000-0000-0000000000a2', 'supervisor',
                        current_setting('test.org_a')::uuid, current_setting('test.srv_a1')::uuid) $$,
  'Como PM delega un supervisor en A1');
select throws_ok(
  $$ select app.asignar('00000000-0000-0000-0000-0000000000a2', 'supervisor',
                        current_setting('test.org_a')::uuid, current_setting('test.srv_a2')::uuid) $$,
  '42501', null, 'Como agente no delega nada en A2');
select is(pg_temp.filas_de_org(current_setting('test.org_b')::uuid), 0, 'Tampoco ve nada de B');

select * from finish();
rollback;
