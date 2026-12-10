-- Configuración (catálogos, parámetros, feriados), avisos y adjuntos. Datos ficticios.
begin;
select plan(22);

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

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000f0', 'operador@prueba.test', now()),
  ('00000000-0000-0000-0000-000000000001', 'admin@prueba.test', now()),
  ('00000000-0000-0000-0000-000000000002', 'agente@prueba.test', now()),
  ('00000000-0000-0000-0000-000000000003', 'pm@prueba.test', now());
insert into public.operadores_plataforma (usuario_id) values ('00000000-0000-0000-0000-0000000000f0');

set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000f0');
select set_config('test.org',
  app.crear_organizacion('Mesa Ficticia S.A.', null, '00000000-0000-0000-0000-000000000001')::text, true);

reset role;
insert into public.membresias (usuario_id, organizacion_id) values
  ('00000000-0000-0000-0000-000000000002', current_setting('test.org')::uuid),
  ('00000000-0000-0000-0000-000000000003', current_setting('test.org')::uuid);
set local role authenticated;

select pg_temp.como('00000000-0000-0000-0000-000000000001');
insert into public.servicios (organizacion_id, nombre, cliente_nombre)
values (current_setting('test.org')::uuid, 'Soporte Ficticio', 'Cliente ficticio');
select set_config('test.srv', (select id::text from public.servicios limit 1), true);
select app.asignar('00000000-0000-0000-0000-000000000002', 'agente',
                   current_setting('test.org')::uuid, current_setting('test.srv')::uuid);
select app.asignar('00000000-0000-0000-0000-000000000003', 'pm',
                   current_setting('test.org')::uuid, current_setting('test.srv')::uuid);

-- ---------------------------------------------------------------------------
-- Avisos
-- ---------------------------------------------------------------------------

select is((select count(*)::int from public.plantillas_aviso where organizacion_id = current_setting('test.org')::uuid),
  (select count(*)::int from public.plantillas_aviso where organizacion_id is null and activo),
  'La organización nueva recibe las plantillas de aviso por defecto');
select is((select asunto from public.notificaciones where tipo = 'asignacion_nueva'),
  'Tenés un perfil nuevo en Mesa Ficticia S.A.', 'El primer Admin recibe el aviso de su perfil');
select is((select texto from public.notificaciones where tipo = 'asignacion_nueva'),
  'Desde hoy sos Admin de la cuenta en toda la organización. Entrá a AlDía para ver lo que te toca.',
  'El aviso completa los marcadores de la plantilla');

select pg_temp.como('00000000-0000-0000-0000-000000000002');
select is((select count(*)::int from public.notificaciones), 1, 'El agente ve solo su aviso');
select ok((select texto like '%Agente en Soporte Ficticio%' from public.notificaciones),
  'El aviso del agente nombra su servicio');
select is(pg_temp.filas_afectadas(
  $$ update public.notificaciones set leida = true, leida_en = now() $$), 1, 'Marca su aviso como leído');
select throws_ok(
  $$ update public.notificaciones set texto = 'otro' $$,
  '42501', null, 'No puede cambiar el texto de un aviso');

select pg_temp.como('00000000-0000-0000-0000-000000000001');
select is(app.marcar_notificaciones_leidas(), 1, 'El Admin marca todos sus avisos como leídos');

-- ---------------------------------------------------------------------------
-- Parámetros: servicio → organización → global
-- ---------------------------------------------------------------------------

select is(app.parametro_num(current_setting('test.org')::uuid, null, 'max_rondas_accion'), 3::numeric,
  'Sin valor propio se usa el global');
insert into public.parametros (organizacion_id, clave, valor_num)
values (current_setting('test.org')::uuid, 'dia_corte', 25);
select is(app.parametro_num(current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'dia_corte'), 25::numeric,
  'El valor de la organización pisa al global');
select throws_ok(
  $$ insert into public.parametros (organizacion_id, servicio_id, clave, valor_num)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'dia_corte', 10) $$,
  '42501', null, 'El Admin cuenta no configura parámetros de un servicio');
select ok(exists (select 1 from public.config_cambios where tabla = 'parametros'),
  'El cambio de parámetro queda en el registro de cambios');

select pg_temp.como('00000000-0000-0000-0000-000000000003');
insert into public.parametros (organizacion_id, servicio_id, clave, valor_num)
values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'dia_corte', 10);
select is(app.parametro_num(current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'dia_corte'), 10::numeric,
  'El valor del servicio pisa al de la organización');
select is(app.parametro_num(current_setting('test.org')::uuid, null, 'dia_corte'), 25::numeric,
  'La organización conserva su valor');

-- ---------------------------------------------------------------------------
-- Catálogos y feriados
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-000000000002');
select throws_ok(
  $$ insert into public.catalogos (organizacion_id, catalogo, valor)
     values (current_setting('test.org')::uuid, 'canal', 'Chat') $$,
  '42501', null, 'Un agente no edita catálogos');

select pg_temp.como('00000000-0000-0000-0000-000000000001');
select is(app.es_dia_habil(current_setting('test.org')::uuid, '2027-01-02'), false, 'El sábado no es hábil');
select is(app.es_dia_habil(current_setting('test.org')::uuid, '2027-01-04'), true, 'Un lunes sin feriado es hábil');
insert into public.feriados (organizacion_id, fecha, nombre)
values (current_setting('test.org')::uuid, '2027-01-04', 'Feriado ficticio');
select is(app.es_dia_habil(current_setting('test.org')::uuid, '2027-01-04'), false, 'Un feriado no es hábil');

-- ---------------------------------------------------------------------------
-- Adjuntos
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-000000000002');
select lives_ok(
  $$ insert into public.adjuntos (organizacion_id, servicio_id, modulo, entidad, ref_id, ruta_storage, nombre)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'acciones', 'eventos',
             '00000000-0000-0000-0000-00000000e001',
             current_setting('test.org') || '/eventos/00000000-0000-0000-0000-00000000e001/captura.png', 'captura.png') $$,
  'El agente adjunta un archivo donde registra');
select throws_ok(
  $$ insert into public.adjuntos (organizacion_id, servicio_id, modulo, entidad, ref_id, ruta_storage, nombre)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'acciones', 'eventos',
             '00000000-0000-0000-0000-00000000e001', 'otra-org/eventos/x/captura.png', 'captura.png') $$,
  '23514', null, 'La ruta del archivo tiene que ser la de su organización y entidad');
select is(pg_temp.filas_afectadas(
  $$ update public.adjuntos set activo = false where nombre = 'captura.png' $$), 1,
  'Quien lo subió lo da de baja (baja lógica)');

reset role;
select is((select public from storage.buckets where id = 'adjuntos'), false, 'El bucket de adjuntos es privado');

select * from finish();
rollback;
